import type { Request, Response } from "express";
import mongoose from "mongoose";
import type { AuthRequest } from "../middleware/auth";
import { authCache, AUTH_CACHE_DURATION } from "../middleware/auth";
import Conversation from "../models/Conversation";
import Message from "../models/Message";
import MessageFile from "../models/MessageFile";
import ChatAccessToken from "../models/ChatAccessToken";
import Patient from "../models/Patient";
import User from "../models/User";
import ActiveSession from "../models/ActiveSession";
import { EncryptionService } from "../services/encryptionService";
import { verifyToken } from "../utils/jwt";
import { emitNewMessage, emitConversationUpdate, emitMessageDeleted } from "../services/socketService";
import multer from "multer";
import path from "path";
import fs from "fs";
import { compressImage, isImage, getOptimizedMimeType, estimateSpaceSavings } from "../services/fileCompressionService";
const emailService = require("../utils/emailService");

// Cache específico para tokens JWT (separado do cache de usuários)
const tokenSessionCache = new Map<string, { userId: string; timestamp: number }>();
const TOKEN_CACHE_DURATION = 60 * 1000; // 1 minuto (mais curto para sessões)

/**
 * Retorna label padrão baseado na prioridade
 */
const getPriorityDefaultLabel = (priority: string): string => {
  switch (priority) {
    case "red":
      return "Urgente - Reação adversa ou emergência";
    case "yellow":
      return "Importante - Dúvida sobre medicação ou sintomas";
    case "green":
      return "Normal - Dúvida geral ou envio de exames";
    default:
      return "Mensagem";
  }
};

/**
 * Função auxiliar para extrair userId do JWT em rotas públicas
 * Usa cache para evitar múltiplas consultas ao banco de dados
 */
const extractProfessionalIdFromAuthHeader = async (req: Request): Promise<string | null> => {
  try {
    const authHeader = req.header("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return null;
    }
    
    const token = authHeader.replace("Bearer ", "");
    const now = Date.now();
    
    // Verificar cache de token primeiro
    const cachedToken = tokenSessionCache.get(token);
    if (cachedToken && (now - cachedToken.timestamp) < TOKEN_CACHE_DURATION) {
      return cachedToken.userId;
    }
    
    const decoded = verifyToken(token);
    
    if (!decoded.userId) {
      return null;
    }
    
    const userId = String(decoded.userId);
    
    // Verificar se a sessão está ativa
    const activeSession = await ActiveSession.findOne({
      userId: decoded.userId,
      token: token,
      isActive: true
    });
    
    if (!activeSession) {
      return null;
    }
    
    // Verificar cache de usuário do auth.ts
    const cachedUser = authCache.get(userId);
    if (cachedUser && (now - cachedUser.timestamp) < AUTH_CACHE_DURATION) {
      if (cachedUser.user.isActive) {
        // Cachear resultado do token
        tokenSessionCache.set(token, { userId, timestamp: now });
        return userId;
      }
      return null;
    }
    
    // Se não está em cache, buscar usuário
    const user = await User.findById(decoded.userId);
    if (!user || !user.isActive) {
      return null;
    }
    
    // Cachear resultado do token
    tokenSessionCache.set(token, { userId, timestamp: now });
    
    return userId;
  } catch (error) {
    // Não logar erro para não poluir console (pode ser token inválido normal)
    return null;
  }
};

// Limpar cache de tokens expirados periodicamente
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of tokenSessionCache.entries()) {
    if (now - value.timestamp > TOKEN_CACHE_DURATION) {
      tokenSessionCache.delete(key);
    }
  }
}, 60 * 1000); // Limpar a cada 1 minuto

// ========== GERAR LINK DE ACESSO ==========
// @desc    Generate access link for patient
// @route   POST /api/messages/generate-access-link
// @access  Private (Professional)
export const generateAccessLink = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId, expiresInDays = 30, maxUses } = req.body;

    if (!patientId) {
      return res.status(400).json({
        success: false,
        message: "ID do paciente é obrigatório",
      });
    }

    // Verificar se paciente existe e pertence ao profissional
    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Paciente não encontrado",
      });
    }

    const professionalId = req.user?._id;
    const patientProfessionalId = patient.professionalId?.toString();
    const patientPsychologistId = patient.psychologistId?.toString();

    if (
      patientProfessionalId !== professionalId?.toString() &&
      patientPsychologistId !== professionalId?.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Você não tem permissão para acessar este paciente",
      });
    }

    // Decriptografar nome do paciente
    let patientName = patient.name;
    try {
      patientName = EncryptionService.decrypt(patient.name) || patient.name;
    } catch (e) {
      // Se falhar, usar nome original
    }

    // Criar ou atualizar token
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiresInDays);

    const accessToken = await ChatAccessToken.findOneAndUpdate(
      {
        patientId,
        professionalId,
        expiresAt: { $gt: new Date() },
      },
      {
        patientId,
        professionalId,
        expiresAt,
        maxUses: maxUses || null,
        isUsed: false,
        currentUses: 0,
      },
      {
        upsert: true,
        new: true,
      }
    );

    const baseUrl = process.env.FRONTEND_URL || "http://localhost:4200";
    const link = `${baseUrl}/chat/${accessToken.token}`;

    return res.status(200).json({
      success: true,
      message: "Link gerado com sucesso",
      data: {
        link,
        token: accessToken.token,
        expiresAt: accessToken.expiresAt,
        maxUses: accessToken.maxUses,
        qrCode: null, // Pode ser gerado no frontend
      },
    });
  } catch (error) {
    console.error("Generate access link error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== VALIDAR TOKEN DE ACESSO ==========
// @desc    Validate access token (public)
// @route   GET /api/messages/access/:token
// @access  Public
export const validateAccessToken = async (req: Request, res: Response) => {
  try {
    const token = (req.params as any).token;

    const accessToken = await ChatAccessToken.findOne({ token }).populate(
      "patientId professionalId"
    );

    if (!accessToken) {
      return res.status(404).json({
        success: false,
        message: "Link inválido ou expirado",
      });
    }

    // Verificar se token é válido
    // NOTA: isUsed só deve ser true se maxUses for 1 e já foi usado
    // Para tokens com múltiplos usos, verificar apenas currentUses < maxUses
    const isExpired = new Date() >= accessToken.expiresAt;
    const isOverMaxUses = accessToken.maxUses && accessToken.currentUses >= accessToken.maxUses;
    const isSingleUseAndUsed = accessToken.maxUses === 1 && accessToken.isUsed;
    
    const isValid = !isExpired && !isOverMaxUses && !isSingleUseAndUsed;
    
    if (!isValid) {
      let errorMessage = "Link inválido";
      if (isExpired) {
        errorMessage = "Link expirado. Solicite um novo link ao profissional.";
      } else if (isOverMaxUses) {
        errorMessage = "Link já utilizado o número máximo de vezes. Solicite um novo link ao profissional.";
      } else if (isSingleUseAndUsed) {
        errorMessage = "Link já utilizado. Solicite um novo link ao profissional.";
      }
      
      return res.status(400).json({
        success: false,
        message: errorMessage,
      });
    }

    // Decriptografar dados do paciente
    const patient = accessToken.patientId as any;
    let patientName = patient.name;
    try {
      patientName = EncryptionService.decrypt(patient.name) || patient.name;
    } catch (e) {
      // Se falhar, usar nome original
    }

    const professional = accessToken.professionalId as any;

    return res.status(200).json({
      success: true,
      data: {
        patientId: patient._id.toString(),
        patientName,
        professionalId: professional._id.toString(),
        professionalName: professional.name,
        token: accessToken.token,
      },
    });
  } catch (error) {
    console.error("Validate access token error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== LISTAR CONVERSAS ==========
// @desc    Get all conversations for professional
// @route   GET /api/messages/conversations
// @access  Private (Professional)
export const getConversations = async (req: AuthRequest, res: Response) => {
  try {
    const professionalId = req.user?._id;
    const { status = "active", search, includeArchived = false } = req.query;

    if (!professionalId) {
      return res.status(401).json({
        success: false,
        message: "Usuário não autenticado",
      });
    }

    const query: any = {
      professionalId,
    };

    if (status === "active") {
      query.status = "active";
    } else if (status === "archived") {
      query.status = "archived";
    } else if (status === "closed") {
      query.status = "closed";
    }

    if (!includeArchived) {
      query.isArchived = false;
    }

    if (search) {
      query.patientName = { $regex: search, $options: "i" };
    }

    const conversations = await Conversation.find(query)
      .populate("lastMessage")
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .limit(100);

    return res.status(200).json({
      success: true,
      data: {
        conversations,
        total: conversations.length,
      },
    });
  } catch (error) {
    console.error("Get conversations error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== OBTER CONVERSA ESPECÍFICA ==========
// @desc    Get conversation by ID
// @route   GET /api/messages/conversations/:conversationId
// @access  Private (Professional) or Public (via token)
export const getConversation = async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;
    const { token } = req.query; // Para acesso do paciente
    
    // Tentar obter professionalId do req.user (se autenticado via middleware)
    // ou extrair do header Authorization (para rotas públicas acessadas por profissionais)
    let professionalId = req.user?._id?.toString();
    if (!professionalId && !token) {
      professionalId = await extractProfessionalIdFromAuthHeader(req) || undefined;
    }

    const conversation = await Conversation.findById(conversationId).populate(
      "lastMessage"
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversa não encontrada",
      });
    }

    // Verificar permissão
    if (token) {
      // Acesso via token (paciente)
      const accessToken = await ChatAccessToken.findOne({ token });
      if (
        !accessToken ||
        accessToken.patientId.toString() !== conversation.patientId.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: "Acesso negado",
        });
      }
    } else {
      // Acesso via autenticação (profissional)
      if (!professionalId || conversation.professionalId.toString() !== professionalId) {
        return res.status(403).json({
          success: false,
          message: "Acesso negado",
        });
      }
      // Atualizar última atividade do profissional
      await ActiveSession.updateOne(
        { userId: professionalId, isActive: true },
        { $set: { lastActivity: new Date() } }
      );
    }

    // Verificar status online do outro participante
    let isOtherUserOnline = false;
    if (token) {
      // Paciente acessando, verificar se profissional está online
      const activeSession = await ActiveSession.findOne({
        userId: conversation.professionalId,
        isActive: true,
        lastActivity: { $gte: new Date(Date.now() - 5 * 60 * 1000) } // Últimos 5 minutos
      });
      isOtherUserOnline = !!activeSession;
    }
    // Se profissional acessando, pacientes não têm sessão ativa, então sempre false

    return res.status(200).json({
      success: true,
      data: { 
        conversation,
        isOtherUserOnline
      },
    });
  } catch (error) {
    console.error("Get conversation error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== CRIAR/OBTER CONVERSA ==========
// @desc    Get or create conversation
// @route   POST /api/messages/conversations
// @access  Private (Professional) or Public (via token)
export const getOrCreateConversation = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const { patientId, token } = req.body;
    let professionalId: mongoose.Types.ObjectId | undefined = req.user?._id as mongoose.Types.ObjectId | undefined;
    let actualPatientId: string | undefined = patientId;

    console.log('💬 getOrCreateConversation - Body recebido:', { patientId, tokenProvided: !!token, hasUser: !!req.user });
    console.log('💬 getOrCreateConversation - Raw body professionalId:', (req.body as any).professionalId);
    console.log('💬 getOrCreateConversation - Authorization header present:', !!req.headers.authorization, 'preview:', req.headers.authorization ? `${req.headers.authorization.substring(0, 20)}...` : '');

    // Se acesso via token (paciente)
    if (token) {
      console.log('💬 Acesso via token do paciente, buscando token:', token.substring(0, 20) + '...');
      const accessToken = await ChatAccessToken.findOne({ token });
      if (!accessToken) {
        console.log('❌ Token não encontrado no banco de dados');
        return res.status(400).json({
          success: false,
          message: "Token inválido ou expirado",
        });
      }
      
      console.log('✅ Token encontrado:', {
        patientId: accessToken.patientId.toString(),
        professionalId: accessToken.professionalId.toString(),
        expiresAt: accessToken.expiresAt,
        currentUses: accessToken.currentUses,
        maxUses: accessToken.maxUses,
        isUsed: accessToken.isUsed
      });
      
      // Verificar se token é válido
      // NOTA: isUsed só deve ser true se maxUses for 1 e já foi usado
      // Para tokens com múltiplos usos, verificar apenas currentUses < maxUses
      const isExpired = new Date() >= accessToken.expiresAt;
      const isOverMaxUses = accessToken.maxUses && accessToken.currentUses >= accessToken.maxUses;
      const isSingleUseAndUsed = accessToken.maxUses === 1 && accessToken.isUsed;
      
      const isValid = !isExpired && !isOverMaxUses && !isSingleUseAndUsed;
      
      if (!isValid) {
        let errorMessage = "Token inválido ou expirado";
        if (isExpired) {
          errorMessage = "Link expirado. Solicite um novo link ao profissional.";
        } else if (isOverMaxUses) {
          errorMessage = "Link já utilizado o número máximo de vezes. Solicite um novo link ao profissional.";
        } else if (isSingleUseAndUsed) {
          errorMessage = "Link já utilizado. Solicite um novo link ao profissional.";
        }
        
        return res.status(400).json({
          success: false,
          message: errorMessage,
        });
      }
      
      actualPatientId = accessToken.patientId.toString();
      professionalId = new mongoose.Types.ObjectId(accessToken.professionalId.toString());
      
      console.log('💬 IDs extraídos do token:', { actualPatientId, professionalId: professionalId.toString() });
      
      // Incrementar contador de usos (mas não marcar como usado permanentemente)
      // O token pode ser usado múltiplas vezes até expirar ou atingir maxUses
      // Apenas marcar como usado se for uso único (maxUses === 1)
      accessToken.currentUses += 1;
      if (accessToken.maxUses === 1) {
        accessToken.isUsed = true;
        accessToken.usedAt = new Date();
      }
      await accessToken.save();
    } else {
      // Acesso via autenticação (profissional)
      // SEGURANÇA: Se não há token do paciente no body, DEVE haver autenticação válida do profissional
      const authToken = req.header("Authorization")?.replace("Bearer ", "");
      
      // Se não há token do paciente E não há Authorization header, BLOQUEAR
      if (!authToken) {
        console.log('❌ Tentativa de acesso sem token de paciente e sem Authorization header');
        return res.status(401).json({
          success: false,
          message: "Token de acesso do paciente ou autenticação do profissional necessária",
        });
      }
      
      // Se há Authorization header mas não há req.user (rota pública), tentar autenticar
      if (authToken && !req.user?._id) {
        try {
          const { verifyToken } = await import("../utils/jwt");
          const decoded = verifyToken(authToken);
          const ActiveSession = (await import("../models/ActiveSession")).default;
          const User = (await import("../models/User")).default;
          
          // Verificar se a sessão está ativa (SEGURANÇA: validação obrigatória)
          const activeSession = await ActiveSession.findOne({
            userId: decoded.userId,
            token: authToken,
            isActive: true
          });
          
          if (!activeSession) {
            console.log('❌ Sessão não encontrada ou inativa para token:', authToken.substring(0, 20) + '...');
            return res.status(401).json({
              success: false,
              message: "Sessão expirada ou inválida. Faça login novamente.",
            });
          }
          
          // Buscar usuário e verificar se é profissional válido
          const user = await User.findById(decoded.userId);
          if (!user) {
            console.log('❌ Usuário não encontrado para ID:', decoded.userId);
            return res.status(401).json({
              success: false,
              message: "Usuário não encontrado",
            });
          }
          
          // Verificar se é um profissional válido (SEGURANÇA: apenas profissionais podem acessar)
          const validRoles = ['psychologist', 'doctor', 'dentist', 'nutritionist', 'admin'];
          if (!validRoles.includes(user.role)) {
            console.log('❌ Usuário não é um profissional válido:', user.role);
            return res.status(403).json({
              success: false,
              message: "Acesso negado. Apenas profissionais podem acessar esta funcionalidade.",
            });
          }
          
          req.user = user;
          console.log('✅ Autenticação do profissional realizada com sucesso:', user.email);
        } catch (error) {
          console.log('❌ Erro ao autenticar profissional:', error);
          return res.status(401).json({
            success: false,
            message: "Token de autenticação inválido ou expirado",
          });
        }
      }
      
      // Verificação final: se ainda não há req.user, bloquear
      if (!req.user?._id) {
        console.log('❌ Acesso negado: sem token de paciente e sem autenticação válida do profissional');
        return res.status(401).json({
          success: false,
          message: "Autenticação necessária. Faça login ou use um token de acesso válido.",
        });
      }
      
      console.log('💬 Acesso via autenticação do profissional:', req.user._id.toString());
    }

    // Fallback seguro: se professionalId não foi determinado por token nem por req.user,
    // tentar usar professionalId enviado no body como último recurso, validando-o adequadamente.
    if (!professionalId) {
      const bodyProfessionalId = (req.body as any).professionalId;
      if (bodyProfessionalId) {
        console.log('💬 Fallback professionalId encontrado no body:', bodyProfessionalId);
        // Se existe Authorization header, verificar e aceitar
        const authHeader = req.header('Authorization')?.replace('Bearer ', '');
        if (authHeader) {
          try {
            const { verifyToken } = await import('../utils/jwt');
            const decoded = verifyToken(authHeader);
            if (decoded && decoded.userId && decoded.userId.toString() === bodyProfessionalId.toString()) {
              professionalId = new mongoose.Types.ObjectId(bodyProfessionalId);
              console.log('✅ professionalId do body validado com Authorization e aceito');
            } else {
              console.log('❌ professionalId do body não corresponde ao usuário autenticado');
            }
          } catch (err) {
            const errorMessage = err instanceof Error ? err.message : String(err);
            console.log('❌ Erro ao validar Authorization durante fallback de professionalId:', errorMessage);
          }
        } else if (token) {
          // Se há token, garantir que o accessToken contenha o mesmo professionalId
          try {
            const accessToken = await ChatAccessToken.findOne({ token });
            if (accessToken && accessToken.professionalId?.toString() === bodyProfessionalId.toString()) {
              professionalId = new mongoose.Types.ObjectId(bodyProfessionalId);
              console.log('✅ professionalId do body validado com token e aceito');
            } else {
              console.log('❌ professionalId do body não corresponde ao accessToken');
            }
          } catch (err) {
            const errorMessage = err instanceof Error ? err.message : String(err);
            console.log('❌ Erro ao validar access token durante fallback de professionalId:', errorMessage);
          }
        }
      }
    }

    if (!actualPatientId || !professionalId) {
      console.log('❌ Faltando IDs:', { actualPatientId, professionalId: professionalId?.toString() });
      return res.status(400).json({
        success: false,
        message: actualPatientId ? "ID do profissional é obrigatório" : "ID do paciente é obrigatório",
      });
    }
    
    console.log('💬 Criando/buscando conversa:', { actualPatientId, professionalId: professionalId.toString() });

    // Verificar se paciente existe
    const patient = await Patient.findById(actualPatientId);
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Paciente não encontrado",
      });
    }

    // Decriptografar nome
    let patientName = patient.name;
    try {
      patientName = EncryptionService.decrypt(patient.name) || patient.name;
    } catch (e) {
      // Se falhar, usar nome original
    }

    const professional = await User.findById(professionalId);
    if (!professional) {
      return res.status(404).json({
        success: false,
        message: "Profissional não encontrado",
      });
    }

    // Buscar ou criar conversa
    let conversation = await Conversation.findOne({
      professionalId,
      patientId: actualPatientId,
    });

    if (!conversation) {
      conversation = await Conversation.create({
        professionalId,
        patientId: actualPatientId,
        patientName,
        professionalName: professional.name,
        unreadCount: 0,
        unreadByProfessional: 0,
        unreadByPatient: 0,
        isArchived: false,
        status: "active",
      });
    }

    return res.status(200).json({
      success: true,
      data: { conversation },
    });
  } catch (error) {
    console.error("Get or create conversation error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== LISTAR MENSAGENS ==========
// @desc    Get messages from conversation
// @route   GET /api/messages/conversations/:conversationId/messages
// @access  Private (Professional) or Public (via token)
export const getMessages = async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;
    const { page = 1, limit = 50, token } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversa não encontrada",
      });
    }

    // Verificar permissão
    if (token) {
      const accessToken = await ChatAccessToken.findOne({ token: token as string });
      if (
        !accessToken ||
        accessToken.patientId.toString() !== conversation.patientId.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: "Acesso negado",
        });
      }
    } else {
      // Tentar obter professionalId do req.user ou do header Authorization
      let professionalId = req.user?._id?.toString();
      if (!professionalId) {
        professionalId = await extractProfessionalIdFromAuthHeader(req) || undefined;
      }
      if (!professionalId || conversation.professionalId.toString() !== professionalId) {
        return res.status(403).json({
          success: false,
          message: "Acesso negado",
        });
      }
    }

    // Aumentar limite padrão para 100 mensagens
    const actualLimit = Number(limit) || 100;
    const actualSkip = skip;

    const rawMessages = await Message.find({ conversationId })
      .sort({ createdAt: -1 })
      .skip(actualSkip)
      .limit(actualLimit)
      .lean();

    // Converter ObjectIds para strings para garantir compatibilidade com frontend
    const messages = rawMessages.map(msg => ({
      ...msg,
      _id: msg._id?.toString(),
      conversationId: msg.conversationId?.toString(),
      senderId: msg.senderId?.toString(),
      formId: msg.formId?.toString(),
      formResponseId: msg.formResponseId?.toString(),
      respondedBy: msg.respondedBy?.toString(),
      // Garantir que attachments seja um array válido
      attachments: msg.attachments && Array.isArray(msg.attachments) ? msg.attachments : [],
    }));

    // Debug: Verificar mensagens com anexos
    const messagesWithAttachments = messages.filter(m => m.attachments && m.attachments.length > 0);
    if (messagesWithAttachments.length > 0) {
      console.log('📎 Mensagens com anexos encontradas:', JSON.stringify(messagesWithAttachments.map(m => ({
        _id: m._id,
        type: m.type,
        attachmentsCount: m.attachments?.length || 0,
        attachments: m.attachments?.map((att: any) => ({
          fileName: att.fileName,
          fileType: att.fileType,
          fileSize: att.fileSize,
          hasFileUrl: !!att.fileUrl,
          fileUrl: att.fileUrl?.substring(0, 50) + '...'
        }))
      })), null, 2));
    }

    // Debug: Verificar mensagens de formulário
    const formMsgs = messages.filter(m => m.type === 'form_request' || m.formResponseId);
    if (formMsgs.length > 0) {
      console.log('📋 Mensagens de formulário encontradas:', JSON.stringify(formMsgs.map(m => ({
        _id: m._id,
        type: m.type,
        formResponseId: m.formResponseId,
        content: m.content?.substring(0, 50)
      })), null, 2));
    }

    const total = await Message.countDocuments({ conversationId });

    // Verificar status online do outro participante (incluído na resposta para evitar requisição extra)
    let isOtherUserOnline = false;
    if (token) {
      // Paciente acessando, verificar se profissional está online
      const activeSession = await ActiveSession.findOne({
        userId: conversation.professionalId,
        isActive: true,
        lastActivity: { $gte: new Date(Date.now() - 5 * 60 * 1000) }
      });
      isOtherUserOnline = !!activeSession;
    }
    // Profissional acessando: pacientes não têm sessão ativa, então sempre false

    return res.status(200).json({
      success: true,
      data: {
        messages: messages.reverse(), // Ordenar do mais antigo para o mais recente
        pagination: {
          page: Number(page),
          limit: actualLimit,
          total,
          totalPages: Math.ceil(total / actualLimit),
        },
        isOtherUserOnline, // Inclui status online para evitar requisição extra
      },
    });
  } catch (error) {
    console.error("Get messages error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== ENVIAR MENSAGEM ==========
// @desc    Send message
// @route   POST /api/messages/conversations/:conversationId/messages
// @access  Private (Professional) or Public (via token)
export const sendMessage = async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;
    const { content, type = "text", attachments = [], token, priority, priorityLabel } = req.body;

    // Validar e filtrar anexos - remover anexos inválidos (sem fileUrl)
    const validAttachments = Array.isArray(attachments) 
      ? attachments.filter((att: any) => att && att.fileUrl && att.fileName && att.fileType)
      : [];

    // Se não houver conteúdo E não houver anexos válidos, retornar erro
    const hasContent = content && content.trim().length > 0;
    const hasValidAttachments = validAttachments.length > 0;

    if (!hasContent && !hasValidAttachments) {
      return res.status(400).json({
        success: false,
        message: "Conteúdo ou anexo válido é obrigatório",
      });
    }

    // Se não houver conteúdo mas houver anexos, usar conteúdo padrão
    const finalContent = hasContent ? content.trim() : (hasValidAttachments ? "📎 Arquivo anexado" : "");

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversa não encontrada",
      });
    }

    let senderId: string;
    let senderType: "professional" | "patient";
    let senderName: string;

    // Determinar remetente
    if (token) {
      // Acesso via token (paciente)
      const accessToken = await ChatAccessToken.findOne({ token });
      if (
        !accessToken ||
        accessToken.patientId.toString() !== conversation.patientId.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: "Acesso negado",
        });
      }

      // ===== VERIFICAÇÃO: Paciente pode enviar mensagem? =====
      // Verificar se a conversa está fechada ou se o paciente está bloqueado
      if (conversation.status === "closed") {
        return res.status(403).json({
          success: false,
          message: "Esta conversa foi encerrada. Aguarde o profissional reabri-la para enviar novas mensagens.",
          reason: "conversation_closed",
        });
      }

      if (conversation.canPatientSend === false) {
        return res.status(403).json({
          success: false,
          message: "O envio de mensagens está temporariamente desabilitado nesta conversa.",
          reason: "patient_blocked",
        });
      }

      senderId = conversation.patientId.toString();
      senderType = "patient";
      senderName = conversation.patientName;
    } else {
      // Acesso via autenticação (profissional)
      // Tentar obter professionalId do req.user ou do header Authorization
      let professionalId = req.user?._id?.toString();
      if (!professionalId) {
        professionalId = await extractProfessionalIdFromAuthHeader(req) || undefined;
      }
      if (!professionalId || conversation.professionalId.toString() !== professionalId) {
        return res.status(403).json({
          success: false,
          message: "Acesso negado",
        });
      }
      senderId = professionalId;
      senderType = "professional";
      senderName = conversation.professionalName;
    }

    // Calcular prazo de resposta baseado na prioridade (apenas para mensagens do paciente)
    let responseDeadline: Date | undefined;
    if (senderType === "patient" && priority) {
      const now = new Date();
      switch (priority) {
        case "red":
          // Vermelho: 24 horas
          responseDeadline = new Date(now.getTime() + 24 * 60 * 60 * 1000);
          break;
        case "yellow":
          // Amarelo: 48 horas
          responseDeadline = new Date(now.getTime() + 48 * 60 * 60 * 1000);
          break;
        case "green":
          // Verde: 72 horas
          responseDeadline = new Date(now.getTime() + 72 * 60 * 60 * 1000);
          break;
      }
    }

    // Determinar tipo da mensagem baseado no conteúdo
    let messageType = type;
    if (hasValidAttachments && !hasContent) {
      // Se só tem anexos, determinar tipo pelo tipo de arquivo
      const firstAttachment = validAttachments[0];
      if (firstAttachment.fileType.startsWith('image/')) {
        messageType = 'image';
      } else {
        messageType = 'file';
      }
    } else if (hasValidAttachments && hasContent) {
      // Se tem conteúdo e anexos, manter como 'text' ou 'file' dependendo do contexto
      messageType = type === 'image' ? 'image' : (type === 'file' ? 'file' : 'text');
    }

    // Criar mensagem
    const message = await Message.create({
      conversationId,
      senderId,
      senderType,
      senderName,
      content: finalContent,
      type: messageType,
      attachments: validAttachments,
      isRead: false,
      // Campos de prioridade (apenas para mensagens do paciente)
      ...(senderType === "patient" && priority && {
        priority,
        priorityLabel: priorityLabel || getPriorityDefaultLabel(priority),
        responseDeadline,
      }),
    });

    // Atualizar conversa
    conversation.lastMessage = message._id as mongoose.Types.ObjectId;
    conversation.lastMessageAt = new Date();
    if (senderType === "professional") {
      conversation.unreadByPatient += 1;
    } else {
      conversation.unreadByProfessional += 1;
    }
    conversation.unreadCount = conversation.unreadByProfessional;
    await conversation.save();

    // Emitir evento via WebSocket para entrega em tempo real
    emitNewMessage(conversationId, {
      _id: message._id,
      conversationId,
      senderId,
      senderType,
      senderName,
      content: finalContent,
      type: messageType,
      attachments: validAttachments,
      isRead: false,
      createdAt: message.createdAt,
    });

    // Emitir atualização da conversa
    emitConversationUpdate(conversationId, {
      _id: conversation._id,
      lastMessageAt: conversation.lastMessageAt,
      unreadByProfessional: conversation.unreadByProfessional,
      unreadByPatient: conversation.unreadByPatient,
    });

    // Enviar email de notificação para o destinatário (não-bloqueante)
    setImmediate(async () => {
      try {
        if (senderType === "professional") {
          // Profissional enviou, notificar paciente
          const patient = await Patient.findById(conversation.patientId);
          if (patient?.email) {
            try {
              let patientEmail = patient.email;
              try {
                patientEmail = EncryptionService.decrypt(patient.email) || patient.email;
              } catch (e) {
                // Se falhar, usar email original
              }

              const frontendUrl = process.env.FRONTEND_URL || "http://localhost:4200";
              
              // Buscar token de acesso válido ou criar um novo se não existir
              let accessToken = await ChatAccessToken.findOne({ 
                patientId: conversation.patientId, 
                professionalId: conversation.professionalId,
                expiresAt: { $gt: new Date() },
                $or: [
                  { isUsed: false },
                  { isUsed: { $exists: false } }
                ]
              }).sort({ createdAt: -1 }); // Pegar o mais recente
              
              // Se não houver token válido, criar um novo
              if (!accessToken) {
                console.log("📧 Token de acesso não encontrado, criando novo token para envio de email");
                const expiresAt = new Date();
                expiresAt.setDate(expiresAt.getDate() + 30); // Válido por 30 dias
                
                accessToken = await ChatAccessToken.create({
                  patientId: conversation.patientId,
                  professionalId: conversation.professionalId,
                  expiresAt,
                  isUsed: false,
                  currentUses: 0
                });
              }
              
              const chatLink = `${frontendUrl}/chat/${accessToken.token}`;
              
              console.log(`📧 Enviando email de notificação para paciente: ${patientEmail}`);
              console.log(`📧 Link do chat: ${chatLink}`);

              await emailService.enviarEmailMensagem({
                nome: conversation.patientName,
                email: patientEmail,
                profissional: conversation.professionalName,
                mensagem: finalContent ? (finalContent.substring(0, 100) + (finalContent.length > 100 ? '...' : '')) : 'Arquivo anexado',
                linkChat: chatLink
              });
              
              console.log(`✅ Email de notificação enviado com sucesso para ${patientEmail}`);
            } catch (err) {
              console.error("❌ Erro ao enviar email de notificação para paciente:", err);
            }
          } else {
            console.log("⚠️ Paciente não possui email cadastrado, não é possível enviar notificação");
          }
        } else {
          // Paciente enviou, notificar profissional
          const professional = await User.findById(conversation.professionalId);
          if (professional?.email) {
            try {
              const frontendUrl = process.env.FRONTEND_URL || "http://localhost:4200";
              const chatLink = `${frontendUrl}/messages/${conversation._id}`;

              console.log(`📧 Enviando email de notificação para profissional: ${professional.email}`);
              console.log(`📧 Link do chat: ${chatLink}`);

              await emailService.enviarEmailMensagem({
                nome: professional.name,
                email: professional.email,
                profissional: conversation.patientName,
                mensagem: finalContent ? (finalContent.substring(0, 100) + (finalContent.length > 100 ? '...' : '')) : 'Arquivo anexado',
                linkChat: chatLink
              });
              
              console.log(`✅ Email de notificação enviado com sucesso para ${professional.email}`);
            } catch (err) {
              console.error("❌ Erro ao enviar email de notificação para profissional:", err);
            }
          } else {
            console.log("⚠️ Profissional não possui email cadastrado, não é possível enviar notificação");
          }
        }
      } catch (err) {
        console.error("❌ Erro geral ao processar envio de email de notificação:", err);
      }
    });

    return res.status(201).json({
      success: true,
      message: "Mensagem enviada com sucesso",
      data: { message },
    });
  } catch (error) {
    console.error("Send message error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== MARCAR MENSAGEM COMO LIDA ==========
// @desc    Mark message as read
// @route   PUT /api/messages/messages/:messageId/read
// @access  Private (Professional) or Public (via token)
export const markMessageAsRead = async (req: AuthRequest, res: Response) => {
  try {
    const { messageId } = req.params;
    const { token } = req.body;

    const message = await Message.findById(messageId).populate("conversationId");
    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Mensagem não encontrada",
      });
    }

    const conversation = message.conversationId as any;

    // Verificar permissão
    if (token) {
      const accessToken = await ChatAccessToken.findOne({ token });
      if (
        !accessToken ||
        accessToken.patientId.toString() !== conversation.patientId.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: "Acesso negado",
        });
      }
    } else {
      // Tentar obter professionalId do req.user ou do header Authorization
      let professionalId = req.user?._id?.toString();
      if (!professionalId) {
        professionalId = await extractProfessionalIdFromAuthHeader(req) || undefined;
      }
      if (!professionalId || conversation.professionalId.toString() !== professionalId) {
        return res.status(403).json({
          success: false,
          message: "Acesso negado",
        });
      }
    }

    if (!message.isRead) {
      message.isRead = true;
      message.readAt = new Date();
      message.readBy = req.user?._id as mongoose.Types.ObjectId;
      await message.save();

      // Atualizar contador de não lidas
      if (message.senderType === "professional") {
        conversation.unreadByPatient = Math.max(0, conversation.unreadByPatient - 1);
      } else {
        conversation.unreadByProfessional = Math.max(
          0,
          conversation.unreadByProfessional - 1
        );
      }
      conversation.unreadCount = conversation.unreadByProfessional;
      await conversation.save();
    }

    return res.status(200).json({
      success: true,
      message: "Mensagem marcada como lida",
    });
  } catch (error) {
    console.error("Mark message as read error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== MARCAR TODAS COMO LIDAS ==========
// @desc    Mark all messages as read
// @route   PUT /api/messages/conversations/:conversationId/read-all
// @access  Private (Professional) or Public (via token)
export const markAllAsRead = async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;
    const { token } = req.body;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversa não encontrada",
      });
    }

    // Verificar permissão
    if (token) {
      const accessToken = await ChatAccessToken.findOne({ token });
      if (
        !accessToken ||
        accessToken.patientId.toString() !== conversation.patientId.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: "Acesso negado",
        });
      }
    } else {
      // Tentar obter professionalId do req.user ou do header Authorization
      let professionalId = req.user?._id?.toString();
      if (!professionalId) {
        professionalId = await extractProfessionalIdFromAuthHeader(req) || undefined;
      }
      if (!professionalId || conversation.professionalId.toString() !== professionalId) {
        return res.status(403).json({
          success: false,
          message: "Acesso negado",
        });
      }
    }

    // Marcar todas as mensagens não lidas como lidas
    await Message.updateMany(
      {
        conversationId,
        isRead: false,
        senderType: token ? "professional" : "patient",
      },
      {
        $set: {
          isRead: true,
          readAt: new Date(),
          readBy: req.user?._id,
        },
      }
    );

    // Atualizar contador
    if (token) {
      conversation.unreadByPatient = 0;
    } else {
      conversation.unreadByProfessional = 0;
    }
    conversation.unreadCount = conversation.unreadByProfessional;
    await conversation.save();

    return res.status(200).json({
      success: true,
      message: "Todas as mensagens foram marcadas como lidas",
    });
  } catch (error) {
    console.error("Mark all as read error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== BUSCAR MENSAGENS ==========
// @desc    Search messages
// @route   GET /api/messages/search
// @access  Private (Professional)
export const searchMessages = async (req: AuthRequest, res: Response) => {
  try {
    const professionalId = req.user?._id;
    const { query, conversationId, page = 1, limit = 50 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    if (!query) {
      return res.status(400).json({
        success: false,
        message: "Query de busca é obrigatória",
      });
    }

    const searchQuery: any = {
      $text: { $search: query as string },
    };

    // Se conversationId fornecido, buscar apenas nessa conversa
    if (conversationId) {
      const conversation = await Conversation.findById(conversationId);
      if (
        !conversation ||
        conversation.professionalId.toString() !== professionalId?.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: "Acesso negado",
        });
      }
      searchQuery.conversationId = conversationId;
    } else {
      // Buscar em todas as conversas do profissional
      const conversations = await Conversation.find({
        professionalId,
      }).select("_id");
      const conversationIds = conversations.map((c) => c._id);
      searchQuery.conversationId = { $in: conversationIds };
    }

    const messages = await Message.find(searchQuery)
      .populate("conversationId", "patientName")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await Message.countDocuments(searchQuery);

    return res.status(200).json({
      success: true,
      data: {
        messages,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          totalPages: Math.ceil(total / Number(limit)),
        },
      },
    });
  } catch (error) {
    console.error("Search messages error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== ARQUIVAR CONVERSA ==========
// @desc    Archive conversation
// @route   PUT /api/messages/conversations/:conversationId/archive
// @access  Private (Professional)
export const archiveConversation = async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;
    const professionalId = req.user?._id;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversa não encontrada",
      });
    }

    if (conversation.professionalId.toString() !== professionalId?.toString()) {
      return res.status(403).json({
        success: false,
        message: "Acesso negado",
      });
    }

    conversation.isArchived = true;
    conversation.status = "archived";
    await conversation.save();

    return res.status(200).json({
      success: true,
      message: "Conversa arquivada com sucesso",
    });
  } catch (error) {
    console.error("Archive conversation error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== REABRIR CONVERSA ==========
// @desc    Reopen conversation
// @route   PUT /api/messages/conversations/:conversationId/reopen
// @access  Private (Professional)
export const reopenConversation = async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;
    const professionalId = req.user?._id;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversa não encontrada",
      });
    }

    if (conversation.professionalId.toString() !== professionalId?.toString()) {
      return res.status(403).json({
        success: false,
        message: "Acesso negado",
      });
    }

    conversation.isArchived = false;
    conversation.status = "active";
    conversation.reopenedAt = new Date();
    conversation.canPatientSend = true;
    await conversation.save();

    // Criar mensagem de sistema informando reabertura
    await Message.create({
      conversationId,
      senderId: professionalId,
      senderType: "professional",
      senderName: conversation.professionalName,
      content: "📢 A conversa foi reaberta. Você pode enviar mensagens novamente.",
      type: "system",
      isRead: false,
    });

    return res.status(200).json({
      success: true,
      message: "Conversa reaberta com sucesso",
    });
  } catch (error) {
    console.error("Reopen conversation error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== FECHAR CONVERSA ==========
// @desc    Close conversation (paciente não pode mais enviar mensagens)
// @route   PUT /api/messages/conversations/:conversationId/close
// @access  Private (Professional)
export const closeConversation = async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;
    const { reason } = req.body;
    const professionalId = req.user?._id;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversa não encontrada",
      });
    }

    if (conversation.professionalId.toString() !== professionalId?.toString()) {
      return res.status(403).json({
        success: false,
        message: "Acesso negado",
      });
    }

    conversation.status = "closed";
    conversation.closedAt = new Date();
    conversation.closedBy = professionalId as mongoose.Types.ObjectId;
    conversation.closedReason = reason || "Conversa encerrada pelo profissional";
    conversation.canPatientSend = false;
    await conversation.save();

    // Criar mensagem de sistema informando o fechamento
    await Message.create({
      conversationId,
      senderId: professionalId,
      senderType: "professional",
      senderName: conversation.professionalName,
      content: `📢 Esta conversa foi encerrada.${reason ? ` Motivo: ${reason}` : ""}\n\nCaso precise de atendimento, entre em contato com o profissional para reabrir a conversa.`,
      type: "system",
      isRead: false,
    });

    return res.status(200).json({
      success: true,
      message: "Conversa encerrada com sucesso",
    });
  } catch (error) {
    console.error("Close conversation error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== BLOQUEAR/DESBLOQUEAR PACIENTE ==========
// @desc    Toggle patient ability to send messages
// @route   PUT /api/messages/conversations/:conversationId/toggle-patient-send
// @access  Private (Professional)
export const togglePatientSend = async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.params;
    const { canSend, message: customMessage } = req.body;
    const professionalId = req.user?._id;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversa não encontrada",
      });
    }

    if (conversation.professionalId.toString() !== professionalId?.toString()) {
      return res.status(403).json({
        success: false,
        message: "Acesso negado",
      });
    }

    const newState = canSend !== undefined ? canSend : !conversation.canPatientSend;
    conversation.canPatientSend = newState;
    await conversation.save();

    // Criar mensagem de sistema informando a mudança
    const systemMessage = newState
      ? customMessage || "📢 Você pode enviar mensagens novamente."
      : customMessage || "📢 O envio de mensagens foi temporariamente desabilitado. O profissional entrará em contato quando necessário.";

    await Message.create({
      conversationId,
      senderId: professionalId,
      senderType: "professional",
      senderName: conversation.professionalName,
      content: systemMessage,
      type: "system",
      isRead: false,
    });

    return res.status(200).json({
      success: true,
      message: newState ? "Paciente pode enviar mensagens" : "Paciente bloqueado de enviar mensagens",
      data: { canPatientSend: newState },
    });
  } catch (error) {
    console.error("Toggle patient send error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== OBTER MENSAGENS PRIORITÁRIAS ==========
// @desc    Get priority messages pending response
// @route   GET /api/messages/priority-messages
// @access  Private (Professional)
export const getPriorityMessages = async (req: AuthRequest, res: Response) => {
  try {
    const professionalId = req.user?._id;

    // Buscar mensagens com prioridade que não foram respondidas
    const priorityMessages = await Message.aggregate([
      {
        $lookup: {
          from: "conversations",
          localField: "conversationId",
          foreignField: "_id",
          as: "conversation",
        },
      },
      { $unwind: "$conversation" },
      {
        $match: {
          "conversation.professionalId": new mongoose.Types.ObjectId(professionalId?.toString()),
          senderType: "patient",
          priority: { $in: ["red", "yellow", "green"] },
          respondedAt: { $exists: false },
        },
      },
      {
        $sort: {
          // Ordenar por prioridade (red > yellow > green) e depois por data
          priority: 1,
          createdAt: 1,
        },
      },
      {
        $project: {
          _id: 1,
          conversationId: 1,
          content: 1,
          priority: 1,
          priorityLabel: 1,
          responseDeadline: 1,
          createdAt: 1,
          senderName: 1,
          patientName: "$conversation.patientName",
          isOverdue: {
            $cond: {
              if: { $and: ["$responseDeadline", { $lt: ["$responseDeadline", new Date()] }] },
              then: true,
              else: false,
            },
          },
        },
      },
    ]);

    // Separar por prioridade
    const grouped = {
      red: priorityMessages.filter((m) => m.priority === "red"),
      yellow: priorityMessages.filter((m) => m.priority === "yellow"),
      green: priorityMessages.filter((m) => m.priority === "green"),
    };

    return res.status(200).json({
      success: true,
      data: {
        messages: priorityMessages,
        grouped,
        counts: {
          red: grouped.red.length,
          yellow: grouped.yellow.length,
          green: grouped.green.length,
          total: priorityMessages.length,
          overdue: priorityMessages.filter((m) => m.isOverdue).length,
        },
      },
    });
  } catch (error) {
    console.error("Get priority messages error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== MARCAR MENSAGEM COMO RESPONDIDA ==========
// @desc    Mark priority message as responded
// @route   PUT /api/messages/messages/:messageId/respond
// @access  Private (Professional)
export const markMessageAsResponded = async (req: AuthRequest, res: Response) => {
  try {
    const { messageId } = req.params;
    const professionalId = req.user?._id;

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Mensagem não encontrada",
      });
    }

    // Verificar se o profissional tem acesso
    const conversation = await Conversation.findById(message.conversationId);
    if (!conversation || conversation.professionalId.toString() !== professionalId?.toString()) {
      return res.status(403).json({
        success: false,
        message: "Acesso negado",
      });
    }

    message.respondedAt = new Date();
    message.respondedBy = professionalId as mongoose.Types.ObjectId;
    await message.save();

    return res.status(200).json({
      success: true,
      message: "Mensagem marcada como respondida",
    });
  } catch (error) {
    console.error("Mark message as responded error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== DELETAR MENSAGEM ==========
// @desc    Delete a message (professional only)
// @route   DELETE /api/messages/messages/:messageId
// @access  Private (Professional)
export const deleteMessage = async (req: AuthRequest, res: Response) => {
  try {
    const { messageId } = req.params;
    const professionalId = req.user?._id;

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Mensagem não encontrada",
      });
    }

    // Verificar se o profissional tem acesso à conversa
    const conversation = await Conversation.findById(message.conversationId);
    if (!conversation || conversation.professionalId.toString() !== professionalId?.toString()) {
      return res.status(403).json({
        success: false,
        message: "Acesso negado",
      });
    }

    // Deletar a mensagem
    await Message.findByIdAndDelete(messageId);

    // Se era a última mensagem, atualizar a conversa
    if (conversation.lastMessage?.toString() === messageId) {
      const lastMsg = await Message.findOne({ conversationId: conversation._id })
        .sort({ createdAt: -1 });
      
      if (lastMsg) {
        conversation.lastMessage = lastMsg._id as mongoose.Types.ObjectId;
        conversation.lastMessageAt = lastMsg.createdAt;
      } else {
        conversation.lastMessage = undefined;
        conversation.lastMessageAt = undefined;
      }
      await conversation.save();
    }

    // Emitir evento via WebSocket para atualizar em tempo real
    emitMessageDeleted(message.conversationId.toString(), messageId);

    console.log(`🗑️ Mensagem ${messageId} deletada pelo profissional ${professionalId}`);

    return res.status(200).json({
      success: true,
      message: "Mensagem deletada com sucesso",
    });
  } catch (error) {
    console.error("Delete message error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== UPLOAD DE ARQUIVO PARA MENSAGEM ==========
// @desc    Upload file for message attachment
// @route   POST /api/messages/upload
// @access  Private (Professional) or Public (via token)
export const uploadMessageFile = async (req: AuthRequest, res: Response) => {
  try {
    const { conversationId } = req.body;
    
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Arquivo não fornecido",
      });
    }

    // Verificar se a conversa existe e se o usuário tem acesso
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversa não encontrada",
      });
    }

    // Verificar permissão (profissional autenticado ou paciente via token)
    let hasAccess = false;
    let uploadedById: mongoose.Types.ObjectId | undefined;
    
    // Verificar se é profissional autenticado
    if (req.user?._id) {
      hasAccess = conversation.professionalId.toString() === req.user._id.toString();
      if (hasAccess) {
        uploadedById = req.user._id as mongoose.Types.ObjectId;
      }
    }
    
    // Se não for profissional, verificar token de paciente (se fornecido)
    if (!hasAccess && req.body.token) {
      const accessToken = await ChatAccessToken.findOne({ token: req.body.token });
      if (accessToken && accessToken.patientId.toString() === conversation.patientId.toString()) {
        hasAccess = true;
        uploadedById = conversation.patientId as mongoose.Types.ObjectId;
      }
    }

    if (!hasAccess || !uploadedById) {
      return res.status(403).json({
        success: false,
        message: "Acesso negado",
      });
    }

    const file = req.file as Express.Multer.File;
    
    // Verificar tamanho do arquivo (MongoDB tem limite de 16MB por documento)
    if (file.size > 10 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        message: "Arquivo muito grande. Máximo: 10MB",
      });
    }

    // Comprimir imagem se for uma imagem
    let finalBuffer = file.buffer;
    let finalSize = file.size;
    let finalMimeType = file.mimetype;
    let compressionInfo: { saved: number; savedMB: number; savedPercent: number } | null = null;

    if (isImage(file.mimetype)) {
      try {
        const compressionResult = await compressImage(file.buffer, file.mimetype);
        
        if (compressionResult.optimized) {
          finalBuffer = compressionResult.buffer;
          finalSize = compressionResult.size;
          finalMimeType = getOptimizedMimeType(file.mimetype);
          
          compressionInfo = estimateSpaceSavings(file.size, compressionResult.compressionRatio);
          
          console.log(`🖼️ Imagem comprimida: ${(file.size / 1024).toFixed(1)}KB → ${(finalSize / 1024).toFixed(1)}KB (${compressionInfo.savedPercent}% economia)`);
        }
      } catch (compressionError) {
        console.warn('⚠️ Erro ao comprimir imagem, usando original:', compressionError);
        // Continua com arquivo original em caso de erro
      }
    }

    // Salvar arquivo no MongoDB (com compressão se aplicável)
    const messageFile = await MessageFile.create({
      fileName: file.originalname,
      fileType: finalMimeType,
      fileSize: finalSize,
      fileData: finalBuffer, // Buffer comprimido (se imagem) ou original
      conversationId: conversation._id,
      uploadedBy: uploadedById,
      uploadedAt: new Date(),
    });

    // Construir URL do arquivo (apontando para rota do banco)
    let baseUrl = process.env.BACKEND_URL;
    if (!baseUrl) {
      const protocol = req.protocol || (req.secure ? 'https' : 'http');
      const host = req.get('host') || req.get('x-forwarded-host') || 'localhost:5000';
      baseUrl = `${protocol}://${host}`;
    }
    
    baseUrl = baseUrl.trim().replace(/\/+$/, '');
    if (!baseUrl.match(/^https?:\/\//)) {
      baseUrl = `https://${baseUrl}`;
    }
    
    // URL aponta para rota que serve o arquivo do banco
    const fileUrl = `${baseUrl}/api/messages/files/${messageFile._id}`;
    
    console.log('📎 Arquivo salvo no MongoDB:', {
      fileId: messageFile._id,
      fileName: file.originalname,
      originalSize: file.size,
      finalSize: finalSize,
      compression: compressionInfo ? `${compressionInfo.savedPercent}% (${compressionInfo.savedMB}MB)` : 'N/A',
      fileUrl: fileUrl
    });

    // Retornar informações do anexo
    const attachment = {
      fileName: file.originalname,
      fileType: finalMimeType,
      fileSize: finalSize,
      fileUrl: fileUrl,
      uploadedAt: new Date(),
    };

    return res.status(200).json({
      success: true,
      message: "Arquivo enviado com sucesso",
      data: { attachment },
    });
  } catch (error) {
    console.error("Upload file error:", error);
    
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== SERVIR ARQUIVO DO BANCO DE DADOS ==========
// @desc    Get file from database
// @route   GET /api/messages/files/:fileId
// @access  Private (Professional) or Public (via token)
export const getMessageFile = async (req: AuthRequest, res: Response) => {
  try {
    const { fileId } = req.params;
    const { token } = req.query;

    // Buscar arquivo no banco (incluindo fileData)
    const messageFile = await MessageFile.findById(fileId).select('+fileData');
    if (!messageFile) {
      return res.status(404).json({
        success: false,
        message: "Arquivo não encontrado",
      });
    }

    // Verificar permissão
    const conversation = await Conversation.findById(messageFile.conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversa não encontrada",
      });
    }

    let hasAccess = false;

    // Verificar se é profissional autenticado
    if (req.user?._id) {
      hasAccess = conversation.professionalId.toString() === req.user._id.toString();
    }

    // Se não for profissional, verificar token de paciente
    if (!hasAccess && token) {
      try {
        const accessToken = await ChatAccessToken.findOne({ token: token as string });
        if (accessToken) {
          // Verificar se o token não expirou
          if (accessToken.expiresAt && new Date(accessToken.expiresAt) < new Date()) {
            console.log('❌ Token expirado:', token);
          } else if (accessToken.patientId.toString() === conversation.patientId.toString()) {
            hasAccess = true;
            console.log('✅ Acesso concedido via token de paciente');
          } else {
            console.log('❌ Token não corresponde ao paciente da conversa');
          }
        } else {
          console.log('❌ Token não encontrado:', token);
        }
      } catch (tokenError) {
        console.error('Erro ao verificar token:', tokenError);
      }
    }

    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        message: "Acesso negado",
      });
    }

    // Configurar headers para download/exibição
    res.setHeader('Content-Type', messageFile.fileType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(messageFile.fileName)}"`);
    res.setHeader('Content-Length', messageFile.fileSize.toString());
    res.setHeader('Cache-Control', 'public, max-age=31536000'); // Cache por 1 ano

    // Enviar arquivo
    return res.send(messageFile.fileData);
  } catch (error) {
    console.error("Get message file error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

