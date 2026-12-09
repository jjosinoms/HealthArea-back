import type { Request, Response } from "express"
import * as bcrypt from "bcryptjs"
import mongoose from "mongoose"
import * as crypto from "crypto"
import User from "../models/User"
import { generateToken } from "../utils/jwt"
import { invalidateAuthCache } from "../middleware/auth"
import { waitForConnection } from "../config/database"
import { warmUpDatabase } from "../utils/keepAlive"
import ActiveSession from "../models/ActiveSession"
import TwoFactorCode from "../models/TwoFactorCode"
import Device, { generateDeviceId, extractDeviceName } from "../models/Device"
const emailService = require("../utils/emailService")

interface AuthRequest extends Request {
  user?: any
}

// Cache simples em memória para dados de usuário
const userCache = new Map<string, { user: any; timestamp: number }>()
const CACHE_DURATION = 3 * 60 * 1000 // Reduzido para 3 minutos para economizar memória

// Função para limpar cache expirado - executar mais frequentemente
const cleanExpiredCache = () => {
  const now = Date.now()
  let cleaned = 0
  for (const [key, value] of userCache.entries()) {
    if (now - value.timestamp > CACHE_DURATION) {
      userCache.delete(key)
      cleaned++
    }
  }
  if (cleaned > 0) {
    console.log(`🧹 Cache cleanup: ${cleaned} entries removed, ${userCache.size} remaining`)
  }
}

// Auto-cleanup a cada 2 minutos
setInterval(cleanExpiredCache, 2 * 60 * 1000)

// Função para invalidar cache de um usuário específico
export const invalidateUserCache = (userId: string) => {
  userCache.delete(String(userId));
  // Também remover cache por email
  for (const key of userCache.keys()) {
    if (key.startsWith('user:')) {
      const cached = userCache.get(key);
      if (cached && cached.user && String(cached.user._id) === String(userId)) {
        userCache.delete(key);
        console.log(`🗑️ Cache invalidated for user email cache: ${key}`);
      }
    }
  }
  console.log(`🗑️ Cache invalidated for user ${userId}`);
}

export const login = async (req: Request, res: Response) => {
  const requestId = (req as any).requestId || Math.random().toString(36).substr(2, 9);
  const startTime = Date.now();
  
  // Timeout global para toda a function (9s para dar margem ao Vercel)
  const globalTimeout = setTimeout(() => {
    console.error(`⏰ [LOGIN][${requestId}] Global timeout reached (9s) - Force responding`);
    if (!res.headersSent) {
      res.status(503).json({
        success: false,
        message: "Serviço temporariamente sobrecarregado. Tente novamente em alguns instantes.",
        code: "SERVICE_TIMEOUT",
        requestId
      });
    }
  }, 9000);
  
  try {
    console.log(`🚪 [LOGIN][${requestId}] Starting login process...`);
    
    const { email, password } = req.body

    if (!email || !password) {
      clearTimeout(globalTimeout);
      console.log(`❌ [LOGIN][${requestId}] Missing credentials`);
      return res.status(400).json({
        success: false,
        message: "Email e senha são obrigatórios"
      })
    }

    // Timeouts dinâmicos: produção mais tolerante
    const isProd = process.env.NODE_ENV === 'production';
    const WARMUP_TIMEOUT = isProd ? 5000 : 3000;
    const FALLBACK_TIMEOUT = isProd ? 4000 : 2000;
    const USER_QUERY_TIMEOUT = isProd ? 8000 : 3000;
    const BCRYPT_TIMEOUT = isProd ? 5000 : 2000;

    // Warm-up rápido da conexão (5s prod, 3s dev) + verificação tradicional (4s prod, 2s dev)
    console.log(`🔄 [LOGIN][${requestId}] Warming up database connection...`);
    const isWarmedUp = await warmUpDatabase(WARMUP_TIMEOUT);
    
    if (!isWarmedUp) {
      console.log(`⚠️ [LOGIN][${requestId}] Warm-up failed, trying traditional connection...`);
      const isDatabaseReady = await waitForConnection(FALLBACK_TIMEOUT);
      
      if (!isDatabaseReady) {
        clearTimeout(globalTimeout);
        console.error(`❌ [LOGIN][${requestId}] Database connection failed after all attempts`);
        return res.status(503).json({
          success: false,
          message: "Banco de dados temporariamente indisponível. Tente novamente em alguns instantes.",
          code: "DATABASE_UNAVAILABLE",
          requestId
        });
      }
    } else {
      console.log(`✅ [LOGIN][${requestId}] Database warm-up successful`);
    }

    console.log(`✅ [LOGIN][${requestId}] Database ready. Proceeding with authentication...`);
    console.log(`🔍 [LOGIN][${requestId}] Looking up user: ${email}`);
    
    // Verificar cache primeiro (evita query desnecessária)
    const cacheKey = `user:${email}`;
    const cachedUser = userCache.get(cacheKey);
    let user: any = null;
    
    if (cachedUser && (Date.now() - cachedUser.timestamp) < CACHE_DURATION) {
      console.log(`💾 [LOGIN][${requestId}] User found in cache`);
      user = cachedUser.user;
    } else {
      // Remover do cache se expirado
      if (cachedUser) {
        userCache.delete(cacheKey);
      }
      
      // Encontrar usuário no banco com timeout mais tolerante (8s prod, 3s dev)
      // NOVA LÓGICA: Não filtrar por isActive - permitir usuários inativos com assinatura expirada
      const userQueryStart = Date.now();
      try {
        user = await Promise.race([
          User.findOne({ email }).select("+password").lean(),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('User query timeout')), USER_QUERY_TIMEOUT)
          )
        ]);
        // Cache do usuário para próximas requisições
        if (user) {
          userCache.set(cacheKey, { user, timestamp: Date.now() });
          console.log(`💾 [LOGIN][${requestId}] User cached for future requests`);
        }
      } catch (error: any) {
        clearTimeout(globalTimeout);
        const userQueryTime = Date.now() - userQueryStart;
        console.error(`❌ [LOGIN][${requestId}] User query failed after ${userQueryTime}ms:`, error.message);
        if (error.message === 'User query timeout') {
          return res.status(503).json({
            success: false,
            message: "Banco de dados está lento. Tente novamente em alguns instantes.",
            code: "DATABASE_SLOW",
            requestId
          });
        }
        return res.status(503).json({
          success: false,
          message: "Erro interno do servidor. Tente novamente.",
          code: "DATABASE_ERROR",
          requestId
        });
      }
      const userQueryTime = Date.now() - userQueryStart;
      console.log(`⏱️ [LOGIN][${requestId}] User query took ${userQueryTime}ms`);
    }

    if (!user) {
      clearTimeout(globalTimeout);
      console.log(`❌ [LOGIN][${requestId}] User not found: ${email}`);
      return res.status(401).json({
        success: false,
        message: "Credenciais inválidas"
      })
    }

    // NOVA LÓGICA: Verificar isActive apenas se assinatura estiver ativa
    // Permitir login de usuários inativos se assinatura estiver inativa/expirada
    if (user.role !== 'admin') {
      const isExpired = user.subscriptionStatus === 'inactive' || 
                       (user.subscriptionExpiry && new Date(user.subscriptionExpiry) < new Date());
      
      if (!user.isActive && !isExpired) {
        // Se isActive=false mas assinatura está ativa, isso é um erro - bloquear
        clearTimeout(globalTimeout);
        console.log(`❌ [LOGIN][${requestId}] User inactive but subscription active: ${email}`);
        return res.status(403).json({
          success: false,
          message: "Conta inativa. Entre em contato com o suporte.",
          code: "ACCOUNT_INACTIVE"
        })
      }
      
      // Se isActive=false mas assinatura está expirada/inativa, permitir login (acesso limitado)
      if (!user.isActive && isExpired) {
        console.log(`⚠️ [LOGIN][${requestId}] User inactive but subscription expired - allowing login with limited access: ${email}`);
      }
    } else {
      // Para admins, verificar isActive normalmente
      if (!user.isActive) {
        clearTimeout(globalTimeout);
        console.log(`❌ [LOGIN][${requestId}] Admin user inactive: ${email}`);
        return res.status(401).json({
          success: false,
          message: "Credenciais inválidas"
        })
      }
    }

    console.log(`🔐 [LOGIN][${requestId}] Verifying password for user: ${user._id}`);
    
    // Verificar senha com timeout mais tolerante (5s prod, 2s dev)
    const passwordStart = Date.now();
    let isValidPassword = false;
    try {
      isValidPassword = await Promise.race([
        bcrypt.compare(password, user.password),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Password verification timeout')), BCRYPT_TIMEOUT)
        )
      ]) as boolean;
    } catch (error: any) {
      clearTimeout(globalTimeout);
      const passwordTime = Date.now() - passwordStart;
      console.error(`❌ [LOGIN][${requestId}] Password verification failed after ${passwordTime}ms:`, error.message);
      return res.status(503).json({
        success: false,
        message: "Processo de autenticação está lento. Tente novamente.",
        code: "AUTH_TIMEOUT",
        requestId
      });
    }
    const passwordTime = Date.now() - passwordStart;
    console.log(`⏱️ [LOGIN][${requestId}] Password verification took ${passwordTime}ms`);
    
    if (!isValidPassword) {
      console.log(`❌ [LOGIN][${requestId}] Invalid password for user: ${user._id}`);
      
      // Log security event
      const { logSecurityEvent } = await import("../services/securityMonitoring")
      logSecurityEvent('LOGIN_FAILURE', {
        email: email,
        userId: user._id.toString(),
        ipAddress: req.ip || req.headers['x-forwarded-for'] as string || 'unknown',
        userAgent: req.get('User-Agent'),
        details: { reason: 'Senha inválida', requestId }
      })
      
      return res.status(401).json({
        success: false,
        message: "Credenciais inválidas"
      })
    }

    console.log(`🔐 [LOGIN][${requestId}] Password valid, generating 2FA code for user: ${user._id}`);
    
    // Gerar código 2FA de 6 dígitos
    const twoFactorCode = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutos
    
    // Invalidar códigos anteriores não usados do mesmo usuário
    try {
      await TwoFactorCode.updateMany(
        { userId: user._id, isUsed: false },
        { isUsed: true }
      );
    } catch (err) {
      console.error('Erro ao invalidar códigos anteriores:', err);
    }
    
    // Salvar código 2FA no banco
    try {
      await TwoFactorCode.create({
        userId: user._id,
        email: user.email,
        code: twoFactorCode,
        expiresAt,
        attempts: 0,
        isUsed: false
      });
      console.log(`✅ [LOGIN][${requestId}] 2FA code saved for user: ${user._id}`);
    } catch (err) {
      console.error(`❌ [LOGIN][${requestId}] Error saving 2FA code:`, err);
      clearTimeout(globalTimeout);
      return res.status(500).json({
        success: false,
        message: "Erro ao gerar código de verificação. Tente novamente.",
        code: "2FA_GENERATION_ERROR",
        requestId
      });
    }
    
    // Enviar email com código 2FA (não-bloqueante para melhor performance)
    emailService.enviarEmail2FA({
      name: user.name,
      email: user.email,
      code: twoFactorCode
    })
      .then(() => {
        console.log(`✅ [LOGIN][${requestId}] 2FA email sent to: ${user.email}`);
      })
      .catch((err: any) => {
        console.error(`❌ [LOGIN][${requestId}] Error sending 2FA email:`, err);
        // Não bloquear o login se o email falhar, mas logar o erro
      });
    
    // Log 2FA code sent
    const { logSecurityEvent } = await import("../services/securityMonitoring")
    logSecurityEvent('2FA_CODE_SENT', {
      email: email,
      userId: user._id.toString(),
      ipAddress: req.ip || req.headers['x-forwarded-for'] as string || 'unknown',
      userAgent: req.get('User-Agent'),
      details: { requestId }
    })
    
    clearTimeout(globalTimeout);
    
    // Retornar resposta indicando que precisa de 2FA
    return res.status(200).json({
      success: true,
      message: "Código de verificação enviado para seu email",
      requires2FA: true,
      data: {
        userId: user._id.toString(),
        email: user.email
      }
    })
    
  } catch (error) {
    // Clear timeout on error
    clearTimeout(globalTimeout);
    
    console.error(`❌ [LOGIN][${requestId}] Unexpected error:`, error)
    console.error("❌ Stack trace:", error instanceof Error ? error.stack : 'No stack')
    console.error("❌ Error details:", {
      name: error instanceof Error ? error.name : typeof error,
      message: error instanceof Error ? error.message : String(error)
    })
    
    // Avoid duplicate responses
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: "Erro interno do servidor",
        code: "INTERNAL_ERROR",
        requestId,
        error: process.env.NODE_ENV === 'development' ? error instanceof Error ? error.message : String(error) : undefined
      })
    }
  }
  // Garantia para o TypeScript: todos os caminhos retornam
  return;
}

export const getMe = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id
    
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Usuário não encontrado na requisição"
      })
    }

    const userIdString = String(userId)
    
    // Limpar cache expirado periodicamente
    cleanExpiredCache()
    
    // Verificar cache primeiro
    const cached = userCache.get(userIdString)
    const now = Date.now()
    
    if (cached && (now - cached.timestamp) < CACHE_DURATION) {
      console.log(`💾 Serving user ${userIdString} from cache`)
      return res.status(200).json({
        success: true,
        data: { user: cached.user },
        cached: true // Indicador para debugging
      })
    }

    console.log(`🔍 Loading user ${userIdString} from database`)
    const user = await User.findById(userId).select("-password")
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Usuário não encontrado"
      })
    }

    // Armazenar no cache
    userCache.set(userIdString, {
      user: user.toJSON(),
      timestamp: now
    })

    console.log(`✅ User ${userIdString} loaded and cached`)
    return res.status(200).json({
      success: true,
      data: { user }
    })
  } catch (error) {
    console.error("❌ Erro ao buscar usuário:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor"
    })
  }
}

export const updatePassword = async (req: AuthRequest, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Senha atual e nova senha são obrigatórias"
      })
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "A nova senha deve ter pelo menos 6 caracteres"
      })
    }

    const user = await User.findById(req.user?._id).select("+password")
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Usuário não encontrado"
      })
    }

    const isValidPassword = await bcrypt.compare(currentPassword, user.password)
    
    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: "Senha atual incorreta"
      })
    }

    // Hash da senha manualmente (mais rápido que usar user.save())
    const rounds = Number.parseInt(process.env.BCRYPT_ROUNDS || "12")
    const hashedPassword = await bcrypt.hash(newPassword, rounds)
    
    // Usar findByIdAndUpdate para evitar validações desnecessárias e hooks lentos
    await User.findByIdAndUpdate(
      req.user?._id,
      { password: hashedPassword },
      { 
        runValidators: false, // Desabilita validadores para esta operação
        validateBeforeSave: false // Também desabilita validação antes de salvar
      }
    )

    // Invalidar cache após atualização de senha
    invalidateUserCache(String(user._id))
    invalidateAuthCache(String(user._id)) // Também invalidar cache de auth

    return res.status(200).json({
      success: true,
      message: "Senha atualizada com sucesso"
    })
  } catch (error) {
    console.error("❌ Erro ao atualizar senha:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor"
    })
  }
}

export const updateProfile = async (req: AuthRequest, res: Response) => {
  try {
    let { name, email, crp, professionalRegistration, specialization } = req.body
    
    // Helper function to decode HTML entities
    const decodeHtmlEntities = (text: string): string => {
      const htmlEntities: { [key: string]: string } = {
        '&#x2F;': '/', '&#47;': '/', '&sol;': '/', '%2F': '/', '&#x2f;': '/', '&#X2F;': '/', '&#X2f;': '/'
      };
      let decoded = text;
      for (const [entity, replacement] of Object.entries(htmlEntities)) {
        decoded = decoded.replace(new RegExp(entity, 'gi'), replacement);
      }
      decoded = decoded.replace(/&#x([0-9A-Fa-f]+);/g, (_: string, hex: string) => {
        return String.fromCharCode(parseInt(hex, 16));
      });
      decoded = decoded.replace(/&#(\d+);/g, (_: string, dec: string) => {
        return String.fromCharCode(parseInt(dec, 10));
      });
      return decoded;
    };
    
    // Get professional registration (use professionalRegistration or fallback to crp)
    let registration = professionalRegistration || crp;
    if (registration) {
      registration = decodeHtmlEntities(registration.trim());
      // For psychologists, try to format as XX/XXXXX if possible
      if (req.user?.role === "psychologist" || req.user?.profession === "psychologist") {
        const onlyNumbers = registration.replace(/\D/g, '');
        if (onlyNumbers.length === 7) {
          registration = onlyNumbers.slice(0,2) + '/' + onlyNumbers.slice(2);
        }
      }
    }
    
    if (!name || !email) {
      return res.status(400).json({
        success: false,
        message: "Nome e email são obrigatórios"
      })
    }

    const user = await User.findById(req.user?._id)
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Usuário não encontrado"
      })
    }

    // Verificar se o email já está sendo usado por outro usuário
    if (email !== user.email) {
      const existingUser = await User.findOne({ email: email.toLowerCase(), _id: { $ne: user._id } })
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: "Este email já está sendo usado por outro usuário"
        })
      }
    }

    // Atualizar campos básicos
    user.name = name.trim();
    user.email = email.toLowerCase().trim();

    // Atualizar dados profissionais para usuários não-admin
    if (user.role !== "admin") {
      if (registration) {
        user.professionalRegistration = registration;
        
        // For backward compatibility, also update crp for psychologists
        if (user.role === "psychologist" || user.profession === "psychologist") {
          user.crp = registration;
          console.log('📝 CRP atribuído ao user:', user.crp);
        }
      }
      
      if (specialization !== undefined) {
        user.specialization = specialization?.trim() || '';
      }
    }

    // Atualiza consentimento LGPD se enviado
    if (req.body.lgpdConsent) {
      user.lgpdConsent = {
        dataProcessingConsent: req.body.lgpdConsent.dataProcessingConsent === true,
        marketingConsent: req.body.lgpdConsent.marketingConsent === true,
        improvementConsent: req.body.lgpdConsent.improvementConsent === true,
        consentDate: req.body.lgpdConsent.consentDate ? new Date(req.body.lgpdConsent.consentDate) : new Date(),
        ipAddress: req.body.lgpdConsent.ipAddress || req.ip || req.headers['x-forwarded-for'] || 'unknown',
      };
    }

  await user.save()
  console.log('✅ User salvo com CRP:', user.crp);

    // Invalidar cache após atualização de perfil
    invalidateUserCache(String(user._id))
    invalidateAuthCache(String(user._id)) // Também invalidar cache de auth

    // Retornar usuário atualizado sem a senha
    const { password: _, ...userResponse } = user.toJSON()

    return res.status(200).json({
      success: true,
      message: "Perfil atualizado com sucesso",
      data: { user: userResponse }
    })
  } catch (error) {
    console.error("❌ Erro ao atualizar perfil:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor"
    })
  }
}

export const logout = async (req: Request, res: Response) => {
  // FASE 1: Limpar cookie de autenticação
  res.clearCookie('authToken', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    domain: process.env.NODE_ENV === 'production' ? '.healtharea.com.br' : undefined
  });

  return res.status(200).json({
    success: true,
    message: "Logout realizado com sucesso"
  })
}

export const register = async (req: Request, res: Response) => {
  try {
    const { name, email, password, role, profession, crp, professionalRegistration, phone, lgpdConsent } = req.body

    console.log("📝 Tentativa de registro:", { 
      name, 
      email, 
      role,
      profession,
      crp, 
      professionalRegistration,
      phone, 
      hasLgpdConsent: !!lgpdConsent,
      consentProcessing: lgpdConsent?.dataProcessingConsent 
    })

    // Determine profession and role
    const userRole = role || profession || "psychologist";
    const userProfession = profession || userRole;

    // Get professional registration (use professionalRegistration or fallback to crp for backward compatibility)
    let registration = professionalRegistration || crp;
    
    // Helper function to decode HTML entities
    const decodeHtmlEntities = (text: string): string => {
      const htmlEntities: { [key: string]: string } = {
        '&#x2F;': '/', '&#47;': '/', '&sol;': '/', '%2F': '/', '&#x2f;': '/', '&#X2F;': '/', '&#X2f;': '/'
      };
      let decoded = text;
      for (const [entity, replacement] of Object.entries(htmlEntities)) {
        decoded = decoded.replace(new RegExp(entity, 'gi'), replacement);
      }
      decoded = decoded.replace(/&#x([0-9A-Fa-f]+);/g, (_: string, hex: string) => {
        return String.fromCharCode(parseInt(hex, 16));
      });
      decoded = decoded.replace(/&#(\d+);/g, (_: string, dec: string) => {
        return String.fromCharCode(parseInt(dec, 10));
      });
      return decoded;
    };
    
    // Normalizar registro (trim, remover espaços extras e decodificar entidades HTML)
    if (registration) {
      registration = decodeHtmlEntities(registration.trim().replace(/\s+/g, ' '));
    }

    // Validações básicas (registro profissional não é mais obrigatório)
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Nome, email e senha são obrigatórios"
      })
    }

    // Validar consentimento LGPD obrigatório
    if (!lgpdConsent || !lgpdConsent.dataProcessingConsent) {
      return res.status(400).json({
        success: false,
        message: "Consentimento para tratamento de dados é obrigatório conforme LGPD"
      })
    }

    // Validar formato do email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Email inválido"
      })
    }

    // Validar registro profissional baseado na profissão (apenas se fornecido)
    if (registration && registration.trim()) {
      let registrationValid = false;
      let registrationError = "";
      
      if (userProfession === "psychologist" || userRole === "psychologist") {
        // Aceita: "12/22222", "CRP 12/22222", "CRP12/22222" (case-insensitive)
        const crpRegex = /^(CRP\s?)?\d{2}\/\d{5}$/i;
        registrationValid = crpRegex.test(registration);
        registrationError = "CRP deve estar no formato: XX/XXXXX ou CRP XX/XXXXX (ex: 12/22222 ou CRP 05/53313)";
      } else if (userProfession === "doctor") {
        const crmRegex = /^(CRM\s?)?[A-Z]{2}\s?\d{4,6}$/i;
        registrationValid = crmRegex.test(registration);
        registrationError = "CRM deve estar no formato: UF + números (ex: SP 123456)";
      } else if (userProfession === "dentist") {
        const croRegex = /^(CRO\s?)?[A-Z]{2}\s?\d{4,6}$/i;
        registrationValid = croRegex.test(registration);
        registrationError = "CRO deve estar no formato: UF + números (ex: SP 123456)";
      } else if (userProfession === "nutritionist") {
        const crnRegex = /^(CRN\s?)?\d{1}\s?\d{6,8}$/;
        registrationValid = crnRegex.test(registration);
        registrationError = "CRN deve estar no formato: Região + números (ex: 3 123456)";
      }

      if (!registrationValid) {
        return res.status(400).json({
          success: false,
          message: registrationError
        })
      }
    }

    // Validar senha (mínimo 8 caracteres, com maiúscula, minúscula e número)
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/
    if (!passwordRegex.test(password)) {
      return res.status(400).json({
        success: false,
        message: "Senha deve ter pelo menos 8 caracteres, incluindo: 1 maiúscula, 1 minúscula e 1 número"
      })
    }

    // Verificar se email já existe
    const existingUser = await User.findOne({ email: email.toLowerCase() })
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Este email já está cadastrado"
      })
    }

    // Verificar se registro profissional já existe
    const existingRegistration = await User.findOne({ 
      $or: [
        { professionalRegistration: registration.trim() },
        { crp: registration.trim() }
      ]
    })
    if (existingRegistration) {
      return res.status(409).json({
        success: false,
        message: "Este registro profissional já está cadastrado"
      })
    }

    // Padroniza e garante o consentimento LGPD
    const now = new Date();
    const consent: any = {
      dataProcessingConsent: lgpdConsent?.dataProcessingConsent === true,
      marketingConsent: lgpdConsent?.marketingConsent === true,
      improvementConsent: lgpdConsent?.improvementConsent === true,
      consentDate: lgpdConsent?.consentDate ? new Date(lgpdConsent.consentDate) : now,
      ipAddress: lgpdConsent?.ipAddress || req.ip || req.headers['x-forwarded-for'] || 'unknown',
    };

    // Criar novo usuário
    const userData: any = {
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: password,
      role: userRole,
      profession: userProfession,
      professionalRegistration: registration || undefined, // Já normalizado acima (pode ser vazio)
      phone: phone?.trim(),
      isActive: true,
      lgpdConsent: consent,
      createdAt: now
    };

    // For backward compatibility, also set crp for psychologists (apenas se fornecido)
    if ((userProfession === "psychologist" || userRole === "psychologist") && registration) {
      userData.crp = registration; // Já normalizado acima
    }

    // Configurar status de assinatura com 7 dias gratuitos (trial)
    // Importar configuração de preços
    const { PRICING_CONFIG } = require('../config/pricing.config');
    
    const trialExpiryDate = new Date();
    trialExpiryDate.setDate(trialExpiryDate.getDate() + PRICING_CONFIG.TRIAL_DAYS);
    
    userData.subscriptionStatus = "trial";
    userData.subscriptionExpiry = trialExpiryDate;
    userData.paymentAmount = PRICING_CONFIG.MONTHLY_PRICE_PER_CLIENT;
    userData.paymentMethod = "";
    userData.isActive = true; // Usuário ativo durante período de teste

    const newUser = new User(userData);
    await newUser.save()
    console.log("✅ Novo usuário criado com 7 dias gratuitos:", newUser.email)

    // Enviar email de confirmação de cadastro
    try {
      const { enviarEmailCadastro } = require('../utils/emailService');
      const loginUrl = process.env.FRONTEND_URL 
        ? `${process.env.FRONTEND_URL}/login`
        : 'https://www.healtharea.com.br/login';
      
      // Enviar email com timeout adicional
      await Promise.race([
        enviarEmailCadastro({
          name: newUser.name,
          email: newUser.email,
          loginUrl,
          paymentUrl: undefined // Será definido após criar pagamento
        }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Timeout ao enviar email de cadastro")), 20000)
        )
      ]);
      
      console.log(`✅ Email de cadastro enviado para: ${newUser.email}`);
    } catch (emailError: any) {
      console.error('❌ Erro ao enviar email de cadastro (não crítico):', emailError?.message || emailError);
      if (emailError?.message?.includes('timeout') || emailError?.message?.includes('Timeout')) {
        console.error('⏱️ Timeout ao enviar email de cadastro - pode estar demorando muito');
      }
      // Não falhar o registro se email falhar
    }

    // Criar preferência de pagamento Mercado Pago
    let paymentData = null;
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { criarPagamento } = require("../mercadopago");
      const pagamento = await criarPagamento({
        title: `Assinatura Health Area - ${newUser.name}`,
        price: newUser.paymentAmount || 79.90,
        userId: String(newUser._id),
        payerEmail: newUser.email // Passar email para pré-preenchimento no checkout
      });
      
      paymentData = {
        preference_id: pagamento.id,
        init_point: pagamento.init_point,
        sandbox_init_point: pagamento.sandbox_init_point
      };
      
      // Salvar informações do pagamento no usuário
      newUser.mercadoPagoPreferenceId = pagamento.id;
      newUser.mercadoPagoPaymentLink = pagamento.init_point || pagamento.sandbox_init_point;
      newUser.mercadoPagoExternalReference = String(newUser._id);
      await newUser.save();
      
      console.log("✅ Pagamento criado no Mercado Pago:", pagamento.id);
      
      // Atualizar email com link de pagamento se ainda não foi enviado ou reenviar com link
      try {
        const { enviarEmailCadastro } = require('../utils/emailService');
        const loginUrl = process.env.FRONTEND_URL 
          ? `${process.env.FRONTEND_URL}/login`
          : 'https://www.healtharea.com.br/login';
        
        // Enviar email com timeout adicional
        await Promise.race([
          enviarEmailCadastro({
            name: newUser.name,
            email: newUser.email,
            password: password,
            loginUrl,
            paymentUrl: pagamento.init_point || pagamento.sandbox_init_point
          }),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Timeout ao enviar email de cadastro com pagamento")), 20000)
          )
        ]);
        
        console.log(`✅ Email de cadastro atualizado com link de pagamento para: ${newUser.email}`);
      } catch (emailError: any) {
        console.error('❌ Erro ao atualizar email com link de pagamento (não crítico):', emailError?.message || emailError);
        if (emailError?.message?.includes('timeout') || emailError?.message?.includes('Timeout')) {
          console.error('⏱️ Timeout ao enviar email de cadastro com pagamento - pode estar demorando muito');
        }
      }
    } catch (paymentError: any) {
      console.error("❌ Erro ao criar pagamento:", paymentError);
      // Não falhar o registro se o pagamento falhar, mas avisar
      // O usuário pode tentar pagar depois
    }

    // Gerar token
    const token = generateToken(String(newUser._id))

    // Preparar resposta sem senha
    const { password: _, ...userResponse } = newUser.toJSON()

    // FASE 1: Enviar token em cookie httpOnly (mais seguro)
    // CORREÇÃO PRODUÇÃO: Configurar cookie com sameSite: 'none' para cross-domain
    const cookieOptions: any = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production', // HTTPS apenas em produção
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax', // 'none' permite cross-domain
      maxAge: 8 * 60 * 60 * 1000, // 8 horas (mesmo tempo do JWT)
      path: '/'
    };
    
    // CORREÇÃO: Não definir domain em produção se backend e frontend estão em domínios diferentes
    // if (process.env.NODE_ENV === 'production') {
    //   cookieOptions.domain = '.healtharea.com.br'; // REMOVIDO - causa problema em cross-domain
    // }
    
    try {
      res.cookie('authToken', token, cookieOptions);
      console.log('🍪 Cookie authToken set for user:', newUser._id, 'with options:', {
        httpOnly: cookieOptions.httpOnly,
        secure: cookieOptions.secure,
        sameSite: cookieOptions.sameSite,
        domain: cookieOptions.domain || 'not set (cross-domain)'
      });
    } catch (cookieError) {
      console.error('⚠️ Erro ao definir cookie (pode ser cross-domain):', cookieError);
    }

    // FASE 1: SEMPRE enviar token na resposta JSON (CRÍTICO para produção cross-domain)
    return res.status(201).json({
      success: true,
      message: paymentData 
        ? "Conta criada com sucesso! Você tem 7 dias gratuitos para testar o sistema."
        : "Conta criada com sucesso! Bem-vindo ao HealthArea.",
      data: {
        user: userResponse,
        token, // Manter para compatibilidade
        payment: paymentData, // Dados do pagamento se criado com sucesso
        trialPeriod: {
          active: true,
          daysRemaining: 7,
          expiryDate: trialExpiryDate.toISOString()
        }
      },
      token, // Para compatibilidade
      payment: paymentData, // Para facilitar acesso no frontend
      trialPeriod: {
        active: true,
        daysRemaining: 7,
        expiryDate: trialExpiryDate.toISOString()
      }
    })

  } catch (error: any) {
    console.error("❌ Erro no registro:", error)
    
    // Tratar erros específicos do MongoDB
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0]
      return res.status(409).json({
        success: false,
        message: `${field === 'email' ? 'Email' : 'CRP'} já está em uso`
      })
    }

    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor. Tente novamente."
    })
  }
}

// @desc    Solicitar recuperação de senha
// @route   POST /api/auth/forgot-password
// @access  Public
export const forgotPassword = async (req: Request, res: Response) => {
  try {
    const { email } = req.body

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email é obrigatório"
      })
    }

    // Buscar usuário por email (sem select password para evitar expor hash)
    const user = await User.findOne({ email: email.toLowerCase().trim(), isActive: true })

    // Sempre retornar sucesso para evitar enumeração de emails
    // Mas apenas enviar email se o usuário existir
    if (user) {
      // Gerar token de reset
      const resetToken = crypto.randomBytes(32).toString('hex')
      const resetTokenExpiry = new Date(Date.now() + 3600000) // 1 hora

      // Salvar token no usuário
      user.resetPasswordToken = resetToken
      user.resetPasswordExpires = resetTokenExpiry
      await user.save({ validateBeforeSave: false })

      // Construir URL de reset
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:4200'
      const resetUrl = `${frontendUrl}/reset-password?token=${resetToken}`

      try {
        // Enviar email com timeout adicional (já tem timeout no emailService, mas adicionar aqui também para garantir)
        await Promise.race([
          emailService.enviarEmailRecuperacaoSenha({
            name: user.name,
            email: user.email,
            resetToken,
            resetUrl
          }),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Timeout ao enviar email de recuperação")), 20000)
          )
        ])

        console.log(`✅ Email de recuperação enviado para: ${user.email}`)
      } catch (emailError: any) {
        // Se falhar ao enviar email, limpar token
        user.resetPasswordToken = undefined
        user.resetPasswordExpires = undefined
        await user.save({ validateBeforeSave: false })

        console.error('❌ Erro ao enviar email de recuperação:', emailError?.message || emailError)
        
        // Se for timeout, mensagem mais específica
        if (emailError?.message?.includes('timeout') || emailError?.message?.includes('Timeout')) {
          console.error('⏱️ Timeout ao enviar email de recuperação - pode estar demorando muito')
        }
        
        return res.status(500).json({
          success: false,
          message: "Erro ao enviar email de recuperação. Tente novamente mais tarde.",
          code: emailError?.message?.includes('timeout') ? 'EMAIL_TIMEOUT' : 'EMAIL_ERROR'
        })
      }
    }

    // Sempre retornar sucesso (mesmo que email não exista)
    return res.status(200).json({
      success: true,
      message: "Se o email estiver cadastrado, você receberá um link para redefinir sua senha."
    })
  } catch (error) {
    console.error("❌ Erro ao solicitar recuperação de senha:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor"
    })
  }
}

// @desc    Resetar senha com token
// @route   POST /api/auth/reset-password
// @access  Public
export const resetPassword = async (req: Request, res: Response) => {
  try {
    const { token, password } = req.body

    if (!token || !password) {
      return res.status(400).json({
        success: false,
        message: "Token e nova senha são obrigatórios"
      })
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "A senha deve ter pelo menos 6 caracteres"
      })
    }

    // Buscar usuário com token válido e não expirado
    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() },
      isActive: true
    }).select('+password')

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Token inválido ou expirado. Solicite uma nova recuperação de senha."
      })
    }

    // Hash da senha manualmente (mais rápido que usar user.save())
    const rounds = Number.parseInt(process.env.BCRYPT_ROUNDS || "12")
    const hashedPassword = await bcrypt.hash(password, rounds)
    
    // Usar findByIdAndUpdate para evitar validações desnecessárias e hooks lentos
    await User.findByIdAndUpdate(
      user._id,
      { 
        password: hashedPassword,
        resetPasswordToken: undefined,
        resetPasswordExpires: undefined
      },
      { 
        runValidators: false, // Desabilita validadores para esta operação
        validateBeforeSave: false // Também desabilita validação antes de salvar
      }
    )

    // Invalidar cache
    invalidateUserCache(String(user._id))
    invalidateAuthCache(String(user._id))

    console.log(`✅ Senha resetada com sucesso para: ${user.email}`)

    return res.status(200).json({
      success: true,
      message: "Senha redefinida com sucesso. Você já pode fazer login com a nova senha."
    })
  } catch (error) {
    console.error("❌ Erro ao resetar senha:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor"
    })
  }
}

/**
 * Reenvia código 2FA para o usuário
 */
export const resend2FA = async (req: Request, res: Response) => {
  const requestId = Math.random().toString(36).substr(2, 9);
  
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "UserId é obrigatório"
      });
    }

    // Buscar usuário
    const user = await User.findById(userId).select('+email');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Usuário não encontrado"
      });
    }

    // Verificar se há tentativas recentes de reenvio (rate limiting - máximo 3 reenvios em 5 minutos)
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    const recentResends = await TwoFactorCode.countDocuments({
      userId: user._id,
      createdAt: { $gte: fiveMinutesAgo }
    });

    if (recentResends >= 3) {
      return res.status(429).json({
        success: false,
        message: "Muitas tentativas de reenvio. Aguarde alguns minutos e tente novamente.",
        code: "2FA_RESEND_LIMIT"
      });
    }

    console.log(`🔄 [RESEND_2FA][${requestId}] Resending 2FA code for user: ${user._id}`);

    // Gerar novo código 2FA de 6 dígitos
    const twoFactorCode = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutos

    // Invalidar códigos anteriores não usados do mesmo usuário
    try {
      await TwoFactorCode.updateMany(
        { userId: user._id, isUsed: false },
        { isUsed: true }
      );
    } catch (err) {
      console.error(`❌ [RESEND_2FA][${requestId}] Error invalidating previous codes:`, err);
    }

    // Salvar novo código 2FA no banco
    try {
      await TwoFactorCode.create({
        userId: user._id,
        email: user.email,
        code: twoFactorCode,
        expiresAt,
        attempts: 0,
        isUsed: false
      });
      console.log(`✅ [RESEND_2FA][${requestId}] New 2FA code saved for user: ${user._id}`);
    } catch (err) {
      console.error(`❌ [RESEND_2FA][${requestId}] Error saving 2FA code:`, err);
      return res.status(500).json({
        success: false,
        message: "Erro ao gerar código de verificação. Tente novamente.",
        code: "2FA_GENERATION_ERROR",
        requestId
      });
    }

    // Enviar email com código 2FA (com timeout para evitar demoras)
    try {
      const emailService = require("../utils/emailService");
      // Usar Promise.race para garantir timeout máximo de 15 segundos
      await Promise.race([
        emailService.enviarEmail2FA({
          name: user.name,
          email: user.email,
          code: twoFactorCode
        }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Timeout ao enviar email")), 15000)
        )
      ]);
      console.log(`✅ [RESEND_2FA][${requestId}] 2FA email resent to: ${user.email}`);
    } catch (err) {
      console.error(`❌ [RESEND_2FA][${requestId}] Error sending 2FA email:`, err);
      return res.status(500).json({
        success: false,
        message: "Erro ao enviar email. Tente novamente.",
        code: "2FA_EMAIL_ERROR",
        requestId
      });
    }

    // Log 2FA code resent
    const { logSecurityEvent } = await import("../services/securityMonitoring");
    logSecurityEvent('2FA_CODE_RESENT', {
      email: user.email,
      userId: (user._id as any).toString(),
      ipAddress: req.ip || req.headers['x-forwarded-for'] as string || 'unknown',
      userAgent: req.get('User-Agent'),
      details: { requestId }
    });

    return res.status(200).json({
      success: true,
      message: "Código de verificação reenviado para seu email",
      data: {
        userId: (user._id as any).toString(),
        email: user.email
      },
      requestId
    });
  } catch (error: any) {
    console.error(`❌ [RESEND_2FA][${requestId}] Error:`, error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
      code: "INTERNAL_ERROR",
      requestId
    });
  }
};

/**
 * Verifica código 2FA e completa o login
 */
export const verify2FA = async (req: Request, res: Response) => {
  try {
    const { userId, code } = req.body;

    if (!userId || !code) {
      return res.status(400).json({
        success: false,
        message: "UserId e código são obrigatórios"
      });
    }

    // Validar formato do código (6 dígitos)
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({
        success: false,
        message: "Código inválido. Deve conter 6 dígitos"
      });
    }

    // Buscar código 2FA válido
    const twoFactorRecord = await TwoFactorCode.findOne({
      userId,
      code,
      isUsed: false,
      expiresAt: { $gt: new Date() }
    });

    if (!twoFactorRecord) {
      // Verificar se existe um código para este usuário (para incrementar tentativas)
      const existingCode = await TwoFactorCode.findOne({
        userId,
        isUsed: false,
        expiresAt: { $gt: new Date() }
      });

      if (existingCode) {
        // Incrementar tentativas
        existingCode.attempts += 1;
        await existingCode.save();

        // Bloquear após 5 tentativas
        if (existingCode.attempts >= 5) {
          await TwoFactorCode.updateMany(
            { userId, isUsed: false },
            { isUsed: true }
          );

          // Log security event
          const { logSecurityEvent } = await import("../services/securityMonitoring");
          logSecurityEvent('2FA_MAX_ATTEMPTS', {
            userId: userId.toString(),
            ipAddress: req.ip || req.headers['x-forwarded-for'] as string || 'unknown',
            userAgent: req.get('User-Agent'),
            details: { attempts: existingCode.attempts }
          });

          return res.status(429).json({
            success: false,
            message: "Muitas tentativas inválidas. Por favor, faça login novamente.",
            code: "2FA_MAX_ATTEMPTS"
          });
        }
      }

      // Log security event
      const { logSecurityEvent } = await import("../services/securityMonitoring");
      logSecurityEvent('2FA_VERIFICATION_FAILED', {
        userId: userId.toString(),
        ipAddress: req.ip || req.headers['x-forwarded-for'] as string || 'unknown',
        userAgent: req.get('User-Agent'),
        details: { reason: 'Código inválido ou expirado' }
      });

      return res.status(401).json({
        success: false,
        message: "Código inválido ou expirado. Verifique seu email e tente novamente.",
        code: "2FA_INVALID"
      });
    }

    // Verificar se o código não excedeu tentativas
    if (twoFactorRecord.attempts >= 5) {
      twoFactorRecord.isUsed = true;
      await twoFactorRecord.save();

      return res.status(429).json({
        success: false,
        message: "Muitas tentativas inválidas. Por favor, faça login novamente.",
        code: "2FA_MAX_ATTEMPTS"
      });
    }

    // Marcar código como usado
    twoFactorRecord.isUsed = true;
    await twoFactorRecord.save();

    // Buscar usuário
    const user = await User.findById(userId).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Usuário não encontrado"
      });
    }

    // Verificar status da assinatura (exceto para admins)
    // NOVA LÓGICA: Apenas SUSPENDED bloqueia login
    // INACTIVE e EXPIRED permitem login mas bloqueiam funcionalidades
    if (user.role !== "admin") {
      // Apenas SUSPENDED bloqueia login completamente
      if (user.subscriptionStatus === 'suspended') {
        return res.status(403).json({
          success: false,
          message: "Acesso suspenso. Entre em contato com o administrador.",
          code: "SUBSCRIPTION_SUSPENDED"
        });
      }

      // Verificar se a assinatura expirou ou está inativa
      const isExpired = user.subscriptionStatus === 'inactive' || 
                       (user.subscriptionExpiry && user.subscriptionExpiry < new Date());

      // NOVA LÓGICA: Permitir login mesmo com isActive=false se assinatura estiver inativa/expirada
      if (!user.isActive) {
        // Se isActive=false mas assinatura está ativa, isso é um erro no sistema - bloquear
        if (user.subscriptionStatus === 'active' && 
            user.subscriptionExpiry && 
            user.subscriptionExpiry > new Date()) {
          console.log(`❌ Usuário ${user.email} está inativo mas tem assinatura ativa - erro no sistema`);
          return res.status(403).json({
            success: false,
            message: "Conta inativa. Entre em contato com o suporte.",
            code: "ACCOUNT_INACTIVE"
          });
        }
        // Se isActive=false e assinatura está inativa/expirada, permitir login (acesso limitado)
        if (isExpired) {
          console.log(`⚠️ Usuário ${user.email} está inativo mas assinatura expirada - permitindo login com acesso limitado`);
        }
      }

      // INACTIVE e EXPIRED não bloqueiam login
      // O middleware blockExpiredSubscription cuida de bloquear funcionalidades
      if (user.subscriptionStatus === 'inactive') {
        console.log(`⚠️ Usuário ${user.email} tem assinatura inativa, mas login permitido`);
        // Permitir login - funcionalidades serão bloqueadas pelo middleware
      }

      // Verificar se a assinatura expirou (atualizar status se necessário)
      if (user.subscriptionExpiry && user.subscriptionExpiry < new Date()) {
        if (user.subscriptionStatus === 'active' || user.subscriptionStatus === 'trial') {
          try {
            await User.findByIdAndUpdate(user._id, {
              subscriptionStatus: 'inactive'
              // NÃO desativar isActive - permite login mas bloqueia funcionalidades
            });
            console.log(`🔄 Status da assinatura atualizado para 'inactive' para usuário ${user.email}`);
          } catch (updateError) {
            console.error('❌ Erro ao atualizar status da assinatura:', updateError);
          }
        }
        console.log(`⚠️ Usuário ${user.email} tem assinatura expirada, mas login permitido`);
        // Permitir login - funcionalidades serão bloqueadas pelo middleware
      }
    } else {
      // Para admins, verificar isActive normalmente
      if (!user.isActive) {
        return res.status(401).json({
          success: false,
          message: "Usuário inativo"
        });
      }
    }

    // Detectar dispositivo
    const userAgent = req.headers['user-agent'] || '';
    const ipAddress = req.ip || req.headers['x-forwarded-for'] as string || 'unknown';
    const deviceId = generateDeviceId(userAgent, ipAddress);
    const deviceName = extractDeviceName(userAgent);
    
    // Verificar se é um dispositivo novo
    let isNewDevice = false;
    let existingDevice = null;
    
    try {
      existingDevice = await Device.findOne({
        userId: user._id,
        deviceId: deviceId
      });
      
      if (!existingDevice) {
        // É um dispositivo novo
        isNewDevice = true;
        
        // Criar registro do novo dispositivo
        await Device.create({
          userId: user._id,
          deviceId: deviceId,
          deviceName: deviceName,
          userAgent: userAgent,
          ipAddress: ipAddress,
          isTrusted: false, // Novo dispositivo não é confiável por padrão
          lastUsed: new Date(),
          firstSeen: new Date()
        });
        
        console.log(`📱 Novo dispositivo detectado para usuário ${user._id}: ${deviceName}`);
        
        // Enviar email de notificação
        try {
          const loginTime = new Date().toLocaleString('pt-BR', {
            timeZone: 'America/Sao_Paulo',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          });
          
          const frontendUrl = process.env.FRONTEND_URL || 'https://psi.jonz.com.br';
          
          await emailService.enviarEmailNotificacaoLogin({
            name: user.name,
            email: user.email,
            deviceName: deviceName,
            ipAddress: ipAddress,
            location: undefined, // Pode ser implementado com API de geolocalização
            loginTime: loginTime,
            loginUrl: `${frontendUrl}/login`
          });
          
          console.log(`✅ Email de notificação de novo dispositivo enviado para: ${user.email}`);
        } catch (emailErr) {
          console.error('❌ Erro ao enviar email de notificação de novo dispositivo:', emailErr);
          // Não bloquear o login se o email falhar
        }
      } else {
        // Dispositivo conhecido - atualizar lastUsed
        existingDevice.lastUsed = new Date();
        await existingDevice.save();
      }
    } catch (deviceErr) {
      console.error('❌ Erro ao processar dispositivo:', deviceErr);
      // Não bloquear o login se houver erro no processamento do dispositivo
    }

    // Gerar token JWT
    const token = generateToken(String(user._id));

    // Registrar sessão ativa
    try {
      await ActiveSession.create({
        userId: user._id,
        token,
        loginTime: new Date(),
        lastActivity: new Date(),
        ipAddress: ipAddress,
        userAgent: userAgent,
        isActive: true
      });
    } catch (err) {
      console.error('Erro ao registrar sessão ativa:', err);
    }

    // Remove password from response
    const { password: _, ...userResponse } = user.toObject();

    // Log successful 2FA verification
    const { logSecurityEvent } = await import("../services/securityMonitoring");
    const userIdString = String(user._id);
    
    logSecurityEvent('2FA_VERIFICATION_SUCCESS', {
      email: user.email,
      userId: userIdString,
      ipAddress: req.ip || req.headers['x-forwarded-for'] as string || 'unknown',
      userAgent: req.get('User-Agent'),
    });

    // Log successful login
    logSecurityEvent('LOGIN_SUCCESS', {
      email: user.email,
      userId: userIdString,
      ipAddress: req.ip || req.headers['x-forwarded-for'] as string || 'unknown',
      userAgent: req.get('User-Agent'),
      details: { method: '2FA' }
    });

    // FASE 1: Enviar token em cookie httpOnly (mais seguro)
    // CORREÇÃO PRODUÇÃO: Se backend e frontend estão em domínios diferentes, 
    // cookies não funcionam. Vamos tentar cookie primeiro, mas manter token no header como fallback.
    const cookieOptions: any = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production', // HTTPS apenas em produção
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax', // 'none' permite cross-domain em produção
      maxAge: 8 * 60 * 60 * 1000, // 8 horas (mesmo tempo do JWT)
      path: '/'
    };
    
    // CORREÇÃO: Só definir domain se backend e frontend estiverem no mesmo domínio
    // Se backend está em onrender.com e frontend em healtharea.com.br, NÃO definir domain
    // Isso permite que o cookie funcione mesmo em domínios diferentes (com sameSite: 'none')
    // Em desenvolvimento, não definir domínio (permite localhost funcionar)
    // if (process.env.NODE_ENV === 'production') {
    //   cookieOptions.domain = '.healtharea.com.br'; // REMOVIDO - causa problema em cross-domain
    // }
    
    // Tentar definir cookie (pode não funcionar se domínios forem diferentes)
    try {
      res.cookie('authToken', token, cookieOptions);
      console.log('🍪 Cookie authToken set for user:', user._id, 'with options:', {
        httpOnly: cookieOptions.httpOnly,
        secure: cookieOptions.secure,
        sameSite: cookieOptions.sameSite,
        domain: cookieOptions.domain || 'not set (cross-domain)',
        path: cookieOptions.path
      });
    } catch (cookieError) {
      console.error('⚠️ Erro ao definir cookie (pode ser cross-domain):', cookieError);
      // Continuar - token será enviado no header como fallback
    }

    // FASE 1: Continuar enviando token na resposta JSON (compatibilidade durante migração)
    return res.status(200).json({
      success: true,
      message: "Login realizado com sucesso",
      data: {
        user: userResponse,
        token, // Manter para compatibilidade
      },
      token // Manter para compatibilidade
    });

  } catch (error) {
    console.error("❌ Erro ao verificar código 2FA:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor"
    });
  }
}


