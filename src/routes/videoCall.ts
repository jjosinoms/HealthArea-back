import express from "express"
import type { Request, Response } from "express"
import Session from "../models/Session"
import Patient from "../models/Patient"
import User from "../models/User"
import { WebRTCVideoCallService } from "../services/webrtcVideoCallService"

const router = express.Router()

// @desc    Validate video call token and get room data (PUBLIC ENDPOINT)
// @route   GET /api/video-call/:token
// @access  Public (no authentication required)
export const validateVideoCallToken = async (req: Request, res: Response) => {
  try {
    const { token } = req.params
    
    if (!token) {
      return res.status(400).json({
        success: false,
        message: "Token de acesso é obrigatório"
      })
    }
    
    // Find session by token
    const session = await Session.findOne({ 
      videoCallToken: token,
      isVideoCall: true 
    })
    .populate("patientId", "name")
    .populate("psychologistId", "name")
    
    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Sessão não encontrada ou token inválido"
      })
    }
    
    // Check if token is expired
    if (!session.videoCallExpiresAt || !WebRTCVideoCallService.isTokenValid(session.videoCallExpiresAt)) {
      return res.status(410).json({
        success: false,
        message: "Este link de videochamada expirou. Entre em contato com seu psicólogo para obter um novo link."
      })
    }
    
    // Check if session is scheduled for today or in the future (permite o dia atual)
    // Normalizar a data da sessão para evitar problemas de timezone
    let sessionDate: Date
    if (session.date instanceof Date) {
      sessionDate = new Date(session.date)
    } else if (typeof session.date === 'string') {
      // Se for string no formato YYYY-MM-DD, criar Date em UTC para evitar problemas de timezone
      if (/^\d{4}-\d{2}-\d{2}$/.test(session.date)) {
        sessionDate = new Date(session.date + 'T00:00:00.000Z')
      } else {
        sessionDate = new Date(session.date)
      }
    } else {
      sessionDate = new Date(session.date)
    }
    
    // Obter data atual em UTC para comparação consistente
    const today = new Date()
    const todayUTC = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()))
    
    // Normalizar data da sessão para UTC (apenas data, sem hora)
    const sessionDateUTC = new Date(Date.UTC(
      sessionDate.getUTCFullYear(),
      sessionDate.getUTCMonth(),
      sessionDate.getUTCDate()
    ))
    
    // Calcular diferença em dias (permitir sessões do dia atual e futuras)
    // Usar getTime() para comparação precisa
    const diffInDays = Math.floor((sessionDateUTC.getTime() - todayUTC.getTime()) / (1000 * 60 * 60 * 24))
    
    // Permitir sessões do dia atual (diffInDays === 0) e futuras (diffInDays > 0)
    // Rejeitar apenas sessões de mais de 1 dia no passado (para margem de segurança com timezones)
    if (diffInDays < -1) {
      console.log('⚠️ Sessão rejeitada por data:', {
        sessionDate: session.date,
        sessionDateUTC: sessionDateUTC.toISOString(),
        todayUTC: todayUTC.toISOString(),
        diffInDays,
        isPast: diffInDays < -1
      })
      return res.status(410).json({
        success: false,
        message: "Esta sessão já passou. Entre em contato com seu psicólogo se necessário."
      })
    }
    
    console.log('✅ Sessão aprovada na validação de data:', {
      sessionDate: session.date,
      sessionDateUTC: sessionDateUTC.toISOString(),
      todayUTC: todayUTC.toISOString()
    })
    
    // Return room data for patient access
    const patientName = (session.patientId as any)?.name || "Paciente"
    const psychologistName = (session.psychologistId as any)?.name || "Psicólogo"
    
    // Obter configuração do servidor PeerJS (passar req para detectar host automaticamente)
    const peerServerUrl = WebRTCVideoCallService.getPeerServerUrl(req);
    
    // Log de acesso para auditoria (sem expor dados sensíveis)
    const clientIP = req.ip || req.headers['x-forwarded-for'] || 'unknown';
    console.log('🔐 Video call access:', {
      sessionId: session._id,
      token: token.substring(0, 8) + '...',
      date: session.date,
      time: session.time,
      clientIP: typeof clientIP === 'string' ? clientIP : clientIP[0],
      userAgent: req.get('User-Agent')?.substring(0, 50),
      timestamp: new Date().toISOString()
    });
    
    // Verificar se a sessão foi cancelada
    if (session.status === 'cancelled') {
      return res.status(410).json({
        success: false,
        message: "Esta sessão foi cancelada. Entre em contato com seu psicólogo."
      });
    }
    
    return res.status(200).json({
      success: true,
      data: {
        roomId: session.videoCallRoomId,
        sessionDate: session.date,
        sessionTime: session.time,
        patientName,
        psychologistName,
        peerServerUrl,
        // Informações de segurança
        sessionId: String(session._id),
        expiresAt: session.videoCallExpiresAt,
        // Aviso de segurança (não expor dados sensíveis)
        securityNote: "Este link é único e expira em 24 horas. Não compartilhe com terceiros."
      }
    })
    
  } catch (error) {
    console.error("Video call validation error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor"
    })
  }
}

// @desc    Get session status for video call (PUBLIC ENDPOINT)
// @route   GET /api/video-call/:token/status
// @access  Public
export const getVideoCallStatus = async (req: Request, res: Response) => {
  try {
    const { token } = req.params
    
    const session = await Session.findOne({ 
      videoCallToken: token,
      isVideoCall: true 
    })
    .select("status date time videoCallExpiresAt")
    
    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Sessão não encontrada"
      })
    }
    
    const isExpired = !session.videoCallExpiresAt || !WebRTCVideoCallService.isTokenValid(session.videoCallExpiresAt)
    
    return res.status(200).json({
      success: true,
      data: {
        status: session.status,
        date: session.date,
        time: session.time,
        isExpired,
        expiresAt: session.videoCallExpiresAt
      }
    })
    
  } catch (error) {
    console.error("Video call status error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor"
    })
  }
}

// @desc    Register peer ID for a participant (PUBLIC ENDPOINT)
// @route   POST /api/video-call/:token/register-peer
// @access  Public
export const registerPeer = async (req: Request, res: Response) => {
  try {
    const { token } = req.params
    const { peerId } = req.body
    
    if (!peerId) {
      return res.status(400).json({
        success: false,
        message: "peerId é obrigatório"
      })
    }
    
    const session = await Session.findOne({ 
      videoCallToken: token,
      isVideoCall: true 
    })
    
    if (!session || !session.videoCallRoomId) {
      return res.status(404).json({
        success: false,
        message: "Sessão não encontrada"
      })
    }
    
    // Registrar peer
    console.log(`📝 Registrando peer: ${peerId} na sala ${session.videoCallRoomId}`);
    WebRTCVideoCallService.registerPeer(session.videoCallRoomId, peerId)
    
    return res.status(200).json({
      success: true,
      message: "Peer registrado com sucesso",
      data: {
        roomId: session.videoCallRoomId,
        peerId
      }
    })
    
  } catch (error) {
    console.error("Register peer error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao registrar peer"
    })
  }
}

// @desc    Get other participant's peer ID (PUBLIC ENDPOINT)
// @route   GET /api/video-call/:token/other-peer/:myPeerId
// @access  Public
export const getOtherPeer = async (req: Request, res: Response) => {
  try {
    const { token, myPeerId } = req.params
    
    if (!myPeerId) {
      return res.status(400).json({
        success: false,
        message: "myPeerId é obrigatório"
      })
    }
    
    const session = await Session.findOne({ 
      videoCallToken: token,
      isVideoCall: true 
    })
    
    if (!session || !session.videoCallRoomId) {
      return res.status(404).json({
        success: false,
        message: "Sessão não encontrada"
      })
    }
    
    // Obter peer do outro participante
    console.log(`🔍 Buscando outro peer. Meu peer: ${myPeerId.substring(0, 8)}..., RoomId: ${session.videoCallRoomId}`);
    const otherPeerId = WebRTCVideoCallService.getOtherPeer(
      session.videoCallRoomId, 
      myPeerId
    )
    
    if (!otherPeerId) {
      console.log(`⏳ Nenhum outro peer conectado ainda`);
      return res.status(404).json({
        success: false,
        message: "Outro participante ainda não conectado"
      })
    }
    
    console.log(`✅ Outro peer encontrado: ${otherPeerId.substring(0, 8)}...`);
    
    return res.status(200).json({
      success: true,
      data: {
        peerId: otherPeerId
      }
    })
    
  } catch (error) {
    console.error("Get other peer error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao obter peer"
    })
  }
}

// @desc    Get all peers in room (PUBLIC ENDPOINT)
// @route   GET /api/video-call/:token/peers
// @access  Public
export const getAllPeers = async (req: Request, res: Response) => {
  try {
    const { token } = req.params
    
    const session = await Session.findOne({ 
      videoCallToken: token,
      isVideoCall: true 
    })
    
    if (!session || !session.videoCallRoomId) {
      return res.status(404).json({
        success: false,
        message: "Sessão não encontrada"
      })
    }
    
    // Obter todos os peers da sala
    const peers = WebRTCVideoCallService.getAllPeersInRoom(session.videoCallRoomId)
    
    return res.status(200).json({
      success: true,
      data: {
        peers,
        roomId: session.videoCallRoomId
      }
    })
    
  } catch (error) {
    console.error("Get all peers error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao obter peers"
    })
  }
}

// @desc    Get debug info about registered peers (PUBLIC ENDPOINT - for debugging)
// @route   GET /api/video-call/debug/peers
// @access  Public
export const getDebugPeers = async (req: Request, res: Response) => {
  try {
    const stats = WebRTCVideoCallService.getDebugStats();
    
    return res.status(200).json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error("Get debug peers error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro ao obter debug info"
    });
  }
}

// Routes
router.get("/debug/peers", getDebugPeers)
router.get("/:token", validateVideoCallToken)
router.get("/:token/status", getVideoCallStatus)
router.post("/:token/register-peer", registerPeer)
router.get("/:token/other-peer/:myPeerId", getOtherPeer)
router.get("/:token/peers", getAllPeers)

export default router