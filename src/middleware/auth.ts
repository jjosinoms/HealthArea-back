import type { Request, Response, NextFunction } from "express"
import User, { type IUser } from "../models/User"
import { verifyToken } from "../utils/jwt"
import ActiveSession from "../models/ActiveSession"

export interface AuthRequest extends Request {
  user?: IUser
}

// Cache para middleware de autenticação
const authCache = new Map<string, { user: IUser; timestamp: number }>()
const AUTH_CACHE_DURATION = 3 * 60 * 1000 // 3 minutos (mais conservador que o cache de dados)

// Função para limpar cache expirado do middleware
const cleanExpiredAuthCache = () => {
  const now = Date.now()
  for (const [key, value] of authCache.entries()) {
    if (now - value.timestamp > AUTH_CACHE_DURATION) {
      authCache.delete(key)
    }
  }
}

// Função para invalidar cache de auth de um usuário específico
export const invalidateAuthCache = (userId: string) => {
  authCache.delete(String(userId))
  console.log(`🗑️ Auth cache invalidated for user ${userId}`)
}

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    // FASE 1: Tentar ler token de cookie primeiro (novo método mais seguro)
    let token = req.cookies?.authToken || req.cookies?.token;
    
    // Debug: Log cookies recebidos (sempre logar em produção para debug)
    console.log('🍪 Cookies recebidos:', {
      authToken: req.cookies?.authToken ? 'presente' : 'ausente',
      token: req.cookies?.token ? 'presente' : 'ausente',
      allCookies: Object.keys(req.cookies || {}),
      path: req.path,
      origin: req.headers.origin
    });
    
    // FASE 1: Fallback para header Authorization (CRÍTICO em produção se cookies não funcionarem)
    if (!token) {
      const authHeader = req.header("Authorization");
      token = authHeader?.replace("Bearer ", "");
      if (token) {
        console.log('🔑 Token encontrado no header Authorization (fallback)');
      }
    }

    if (!token) {
      // Log security event
      const { logSecurityEvent } = await import("../services/securityMonitoring")
      logSecurityEvent('UNAUTHORIZED_ACCESS', {
        ipAddress: req.ip || req.headers['x-forwarded-for'] as string || 'unknown',
        userAgent: req.get('User-Agent'),
        details: { reason: 'Token não fornecido', path: req.path, cookiesReceived: Object.keys(req.cookies || {}).length }
      })
      
      return res.status(401).json({
        success: false,
        message: "Token de acesso não fornecido",
      })
    }

    const decoded = verifyToken(token)
    const userId = String(decoded.userId)
    
    // Verificar se a sessão ainda está ativa (token válido mas sessão pode ter sido terminada)
    const activeSession = await ActiveSession.findOne({
      userId: decoded.userId,
      token: token,
      isActive: true
    })
    
    if (!activeSession) {
      // Sessão foi terminada ou não existe mais
      return res.status(401).json({
        success: false,
        message: "Sessão expirada ou terminada. Por favor, faça login novamente.",
      })
    }
    
    // Limpar cache expirado periodicamente
    cleanExpiredAuthCache()
    
    // Verificar cache primeiro
    const cached = authCache.get(userId)
    const now = Date.now()
    
    let user: IUser | null = null
    
    if (cached && (now - cached.timestamp) < AUTH_CACHE_DURATION) {
      console.log(`🔐💾 Auth: Using cached user ${userId}`)
      user = cached.user
    } else {
      console.log(`🔐🔍 Auth: Loading user ${userId} from database`)
      user = await User.findById(decoded.userId).select("+password")
      
      if (!user) {
        return res.status(401).json({
          success: false,
          message: "Token inválido ou usuário não encontrado",
        })
      }

      // Armazenar no cache
      authCache.set(userId, {
        user: user,
        timestamp: now
      })
      console.log(`🔐💾 Auth: User ${userId} cached`)
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Token inválido ou usuário não encontrado",
      })
    }

    // Verificar status da assinatura (exceto para admins)
    if (user.role !== 'admin') {
      // Suspended sempre bloqueia (problema administrativo)
      if (user.subscriptionStatus === 'suspended') {
        return res.status(403).json({
          success: false,
          message: "Acesso suspenso. Entre em contato com o administrador.",
          code: "SUBSCRIPTION_SUSPENDED"
        })
      }

      // Verificar se a assinatura expirou ou está inativa
      // Trial ativo não é considerado expirado
      const now = new Date();
      const expiry = user.subscriptionExpiry ? new Date(user.subscriptionExpiry) : null;
      const isTrialActive = user.subscriptionStatus === 'trial' && expiry && expiry > now;
      
      const isExpired = !isTrialActive && (
        user.subscriptionStatus === 'inactive' || 
        (expiry && expiry < now)
      )

      if (isExpired) {
        // Atualizar status automaticamente se ainda estiver como 'active' ou 'trial' (mas trial expirado)
        if (user.subscriptionStatus === 'active' || 
            (user.subscriptionStatus === 'trial' && expiry && expiry < now)) {
          try {
            await User.findByIdAndUpdate(user._id, {
              subscriptionStatus: 'inactive'
              // NÃO desativar isActive - permite login mas bloqueia funcionalidades
            })
            console.log(`🔄 Status da assinatura atualizado para 'inactive' para usuário ${user.email}`)
            // Recarregar usuário para ter status atualizado
            user = await User.findById(user._id).select("+password")
            if (user) {
              authCache.set(userId, { user, timestamp: Date.now() })
            }
          } catch (updateError) {
            console.error('❌ Erro ao atualizar status da assinatura:', updateError)
          }
        }

        // Marcar como expired no objeto user (para uso no frontend)
        // Mas PERMITIR login - bloqueio será feito no middleware de funcionalidades
        if (user) {
          (user as any).subscriptionExpired = true
          console.log(`⚠️ Usuário ${user.email} tem assinatura expirada, mas login permitido`)
        }
      }

      // NOVA LÓGICA: Permitir login mesmo com isActive=false se assinatura estiver inativa/expirada
      // Isso permite que novos usuários (sem pagamento) tenham as mesmas condições de quem já pagou e está expirado
      if (user && !user.isActive) {
        // Se isActive=false mas assinatura está ativa, isso é um erro no sistema - bloquear
        if (user.subscriptionStatus === 'active' && 
            user.subscriptionExpiry && 
            user.subscriptionExpiry > new Date()) {
          console.log(`❌ Usuário ${user.email} está inativo mas tem assinatura ativa - erro no sistema`)
          return res.status(403).json({
            success: false,
            message: "Conta inativa. Entre em contato com o suporte.",
            code: "ACCOUNT_INACTIVE"
          })
        }
        // Se isActive=false e assinatura está inativa/expirada, permitir login (acesso limitado)
        console.log(`⚠️ Usuário ${user.email} está inativo mas assinatura expirada - permitindo login com acesso limitado`)
      }
    } else {
      // Para admins, verificar isActive normalmente
      if (user && !user.isActive) {
        return res.status(401).json({
          success: false,
          message: "Token inválido ou usuário inativo",
        })
      }
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Usuário não encontrado"
      })
    }

    req.user = user
    return next()
  } catch (error) {
    console.error('Erro na autenticação:', error)
    return res.status(401).json({
      success: false,
      message: "Token inválido",
    })
  }
}

export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Usuário não autenticado",
      })
    }

    // Admins always have access to all routes for maintenance and testing
    if (req.user.role === 'admin') {
      return next()
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Acesso negado. Permissões insuficientes",
      })
    }

    return next()
  }
}

/**
 * Middleware de autenticação opcional
 * Tenta autenticar o usuário, mas não falha se não houver token
 * Útil para rotas que podem ser acessadas tanto por pacientes (via token) quanto profissionais (via JWT)
 */
export const optionalAuthenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    // FASE 1: Tentar ler token de cookie primeiro (novo método mais seguro)
    let token = req.cookies?.authToken || req.cookies?.token;
    
    // FASE 1: Fallback para header Authorization (compatibilidade durante migração)
    if (!token) {
      token = req.header("Authorization")?.replace("Bearer ", "");
    }

    // Se não há token, continua sem usuário autenticado (não é erro para rotas públicas)
    if (!token) {
      // Não logar erro de segurança - é normal para rotas públicas (pacientes via token)
      return next()
    }

    // Tentar decodificar token - se falhar, continua sem usuário (não bloqueia)
    let decoded: any;
    try {
      decoded = verifyToken(token);
    } catch (error) {
      // Token inválido - continua sem usuário (não bloqueia para rotas públicas)
      console.log('⚠️ Token inválido em optionalAuthenticate, continuando sem autenticação (rota pública)');
      return next();
    }
    
    const userId = String(decoded.userId)
    
    // Verificar se a sessão ainda está ativa
    const activeSession = await ActiveSession.findOne({
      userId: decoded.userId,
      token: token,
      isActive: true
    })
    
    // Se sessão não está ativa, continua sem usuário (não bloqueia)
    if (!activeSession) {
      return next()
    }
    
    // Limpar cache expirado periodicamente
    cleanExpiredAuthCache()
    
    // Verificar cache primeiro
    const cached = authCache.get(userId)
    const now = Date.now()
    
    let user: IUser | null = null
    
    if (cached && (now - cached.timestamp) < AUTH_CACHE_DURATION) {
      user = cached.user
    } else {
      user = await User.findById(decoded.userId).select("+password")
      
      if (user) {
        // Armazenar no cache
        authCache.set(userId, {
          user: user,
          timestamp: now
        })
      }
    }

    // Se encontrou usuário válido e ativo, define no request
    if (user && user.isActive) {
      req.user = user
    }

    return next()
  } catch (error) {
    // Em caso de erro (token inválido, etc), apenas continua sem autenticar
    // Não bloqueia a requisição
    return next()
  }
}

// Exportar cache e constantes para uso em outros módulos
export { authCache, AUTH_CACHE_DURATION }