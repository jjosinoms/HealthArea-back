import type { Response } from "express"
import ActiveSession from "../models/ActiveSession"
import User from "../models/User"
import type { AuthRequest } from "../middleware/auth"
import { cacheService } from "../services/cacheService"

// Constantes de TTL para cache (em segundos)
const CACHE_TTL = {
  ACTIVE_SESSIONS: 60, // 1 minuto
} as const

// Helper para gerar chave de cache de sessões ativas
const getActiveSessionsCacheKey = (page: number, limit: number) => 
  `active_sessions:${page}:${limit}`

// Helper para invalidar cache de sessões ativas
const invalidateSessionCache = async () => {
  await cacheService.invalidate("active_sessions:*")
}

// @desc    Get all active sessions (admin only)
// @route   GET /api/active-sessions
// @access  Private (Admin)
export const getActiveSessions = async (req: AuthRequest, res: Response) => {
  try {
    const { page = 1, limit = 20 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Try to get from cache first
    const cacheKey = getActiveSessionsCacheKey(Number(page), Number(limit))
    const cached = await cacheService.get(cacheKey)
    
    if (cached) {
      console.log('✅ Active sessions served from cache')
      return res.status(200).json({
        success: true,
        data: cached,
      })
    }

    // Get active sessions with user information
    const [sessions, total] = await Promise.all([
      ActiveSession.find({ isActive: true })
        .populate("userId", "name email role")
        .sort({ lastActivity: -1 })
        .skip(skip)
        .limit(Number(limit)),
      ActiveSession.countDocuments({ isActive: true })
    ])

    // Filter out sessions where user population failed (orphaned sessions)
    const validSessions = sessions.filter(session => session.userId !== null)

    // Calculate session durations and format data
    const formattedSessions = validSessions.map(session => {
      const now = new Date()
      const loginTime = new Date(session.loginTime)
      const lastActivity = new Date(session.lastActivity)
      
      const sessionDuration = Math.floor((now.getTime() - loginTime.getTime()) / (1000 * 60)) // minutes
      const timeSinceLastActivity = Math.floor((now.getTime() - lastActivity.getTime()) / (1000 * 60)) // minutes
      
      return {
        _id: session._id,
        user: session.userId,
        loginTime: session.loginTime,
        lastActivity: session.lastActivity,
        sessionDuration,
        timeSinceLastActivity,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
        isOnline: timeSinceLastActivity < 5 // Consider online if active in last 5 minutes
      }
    })

    // Optionally clean up orphaned sessions in the background
    if (sessions.length !== validSessions.length) {
      const orphanedSessions = sessions.filter(session => session.userId === null)
      console.log(`⚠️ Found ${orphanedSessions.length} orphaned active sessions, cleaning up...`)
      
      // Clean up orphaned sessions asynchronously
      setImmediate(async () => {
        try {
          const orphanedIds = orphanedSessions.map(s => s._id)
          await ActiveSession.deleteMany({ _id: { $in: orphanedIds } })
          console.log(`✅ Cleaned up ${orphanedIds.length} orphaned active sessions`)
          // Invalidate cache after cleanup
          await invalidateSessionCache()
        } catch (error) {
          console.error("Error cleaning up orphaned sessions:", error)
        }
      })
    }

    // Get summary statistics
    const professionalRoles = ["psychologist", "doctor", "dentist", "nutritionist"]
    const stats = {
      totalActiveSessions: formattedSessions.length, // Use filtered count
      onlineUsers: formattedSessions.filter(s => s.isOnline).length,
      professionalsOnline: formattedSessions.filter(s => 
        s.isOnline && professionalRoles.includes((s.user as any)?.role)
      ).length,
      psychologistsOnline: formattedSessions.filter(s => s.isOnline && (s.user as any)?.role === 'psychologist').length,
      doctorsOnline: formattedSessions.filter(s => s.isOnline && (s.user as any)?.role === 'doctor').length,
      dentistsOnline: formattedSessions.filter(s => s.isOnline && (s.user as any)?.role === 'dentist').length,
      nutritionistsOnline: formattedSessions.filter(s => s.isOnline && (s.user as any)?.role === 'nutritionist').length,
      adminsOnline: formattedSessions.filter(s => s.isOnline && (s.user as any)?.role === 'admin').length,
    }

    const responseData = {
      sessions: formattedSessions,
      stats,
      pagination: {
        current: Number(page),
        pages: Math.ceil(formattedSessions.length / Number(limit)),
        total: formattedSessions.length, // Use filtered count
      },
    }

    // Cache the result for 1 minute
    await cacheService.set(cacheKey, responseData, { ttl: CACHE_TTL.ACTIVE_SESSIONS })

    return res.status(200).json({
      success: true,
      data: responseData,
    })
  } catch (error) {
    console.error("Get active sessions error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Terminate a user session (admin only)
// @route   DELETE /api/active-sessions/:sessionId
// @access  Private (Admin)
export const terminateSession = async (req: AuthRequest, res: Response) => {
  try {
    const { sessionId } = req.params


    // Buscar sessão para calcular duração
    const sessionDoc = await ActiveSession.findById(sessionId)
    if (!sessionDoc) {
      return res.status(404).json({
        success: false,
        message: "Sessão não encontrada",
      })
    }
    const now = new Date()
    const loginTime = sessionDoc.loginTime instanceof Date ? sessionDoc.loginTime : new Date(sessionDoc.loginTime)
    const duration = Math.floor((now.getTime() - loginTime.getTime()) / 1000) // segundos

    // Atualizar sessão: marcar como inativa, registrar logout, duração e motivo
    const session = await ActiveSession.findByIdAndUpdate(
      sessionId,
      {
        isActive: false,
        logoutTime: now,
        sessionDuration: duration,
        terminationReason: req.user?.role === 'admin' ? 'admin' : 'logout',
      },
      { new: true }
    ).populate("userId", "name email")

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Sessão não encontrada",
      })
    }

    // Invalidate cache when session is terminated
    await invalidateSessionCache()
    // Invalidar cache de usuário logado
    try {
      const { invalidateUserCache } = await import("./authController")
      if (session.userId) {
        invalidateUserCache(session.userId.toString())
      }
    } catch (err) {
      console.error("[CACHE] Falha ao invalidar cache ao terminar sessão:", err)
    }

    // Invalidar cache de autenticação do usuário
    try {
      const { invalidateAuthCache } = await import("../middleware/auth")
      if (session.userId) {
        invalidateAuthCache(session.userId.toString())
      }
    } catch (err) {
      console.error("[AUTH] Falha ao invalidar cache de auth ao terminar sessão:", err)
    }

    return res.status(200).json({
      success: true,
      message: "Sessão terminada com sucesso",
      data: { session },
    })
  } catch (error) {
    console.error("Terminate session error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Create or update active session
// @route   POST /api/active-sessions
// @access  Private
export const createOrUpdateSession = async (userId: string, token: string, ipAddress?: string, userAgent?: string) => {
  try {
    // First, deactivate any existing sessions for this user
    await ActiveSession.updateMany(
      { userId, isActive: true },
      { isActive: false }
    )

    // Create new active session
    const session = await ActiveSession.create({
      userId,
      token,
      loginTime: new Date(),
      lastActivity: new Date(),
      ipAddress,
      userAgent,
      isActive: true,
    })

    // Invalidate cache when new session is created
    await invalidateSessionCache()

    console.log(`✅ Active session created for user ${userId}`)
    return session
  } catch (error) {
    console.error("Create active session error:", error)
    throw error
  }
}

// @desc    Update session activity
// @route   PUT /api/active-sessions/activity
// @access  Private
export const updateSessionActivity = async (token: string) => {
  try {
    const session = await ActiveSession.findOneAndUpdate(
      { token, isActive: true },
      { lastActivity: new Date() },
      { new: true }
    )

    return session
  } catch (error) {
    console.error("Update session activity error:", error)
    throw error
  }
}

// @desc    Deactivate session on logout
// @route   DELETE /api/active-sessions/logout
// @access  Private
export const deactivateSession = async (token: string) => {
  try {
    const session = await ActiveSession.findOneAndUpdate(
      { token, isActive: true },
      { isActive: false },
      { new: true }
    )

    console.log(`✅ Session deactivated for token: ${token.substring(0, 10)}...`)
    return session
  } catch (error) {
    console.error("Deactivate session error:", error)
    throw error
  }
}
