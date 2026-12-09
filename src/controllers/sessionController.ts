// @desc    Get preferred times for a patient
// @route   GET /api/sessions/preferred-times?patientId=...
// @access  Private (Psychologist)
export const getPreferredTimes = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId } = req.query;
    if (!patientId) {
      return res.status(400).json({ success: false, message: "Parâmetro patientId é obrigatório" });
    }
    // Busca todas as sessões do paciente (exceto canceladas)
    const sessions = await Session.find({ patientId, status: { $ne: "cancelled" } }).select("time").lean();
    if (!sessions.length) {
      return res.status(200).json({ success: true, data: { preferredTimes: [] } });
    }
    // Conta frequência de cada horário
    const freq: Record<string, number> = {};
    sessions.forEach(s => {
      if (s.time) freq[s.time] = (freq[s.time] || 0) + 1;
    });
    // Ordena por frequência decrescente
    const preferredTimes = Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .map(([time, count]) => ({ time, count }));
    return res.status(200).json({ success: true, data: { preferredTimes } });
  } catch (err) {
    console.error("Erro ao buscar horários preferidos:", err);
    return res.status(500).json({ success: false, message: "Erro interno do servidor" });
  }
};
import type { Response } from "express"
import Session from "../models/Session"
import Patient from "../models/Patient"
import Finance from "../models/Finance";
import type { AuthRequest } from "../middleware/auth"
import { cacheService } from "../services/cacheService"
import { withDatabaseIsolation } from "../middleware/errorIsolation"
import { WebRTCVideoCallService } from "../services/webrtcVideoCallService"
import { notificationService } from "../services/notificationService"

// @desc    Get all sessions for psychologist
// @route   GET /api/sessions
// @access  Private (Psychologist)
export const getSessions = async (req: AuthRequest, res: Response) => {
  console.log('>>> getSessions chamado');
  const startTime = Date.now();
  const requestId = Math.random().toString(36).substr(2, 9);
  const userId = req.user?._id?.toString();
  
  try {
    console.log(`📅🚀 [${requestId}] Getting sessions - User: ${userId}`);
    
    const { page = 1, limit = 50, status, paymentStatus, date, patientId } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Create cache key
    const cacheKey = `sessions:${userId}:${page}:${limit}:${status || 'all'}:${paymentStatus || 'all'}:${date || 'all'}:${patientId || 'all'}`;
    
    // Try cache first (não precisa de isolamento para cache)
    const cachedResult = await cacheService.get(cacheKey);
    if (cachedResult) {
      console.log(`📅💾 [${requestId}] Cache hit - returning cached sessions`);
      return res.status(200).json(cachedResult);
    }

    // Operação de banco com isolamento
    const result = await withDatabaseIsolation(async () => {
      // Build query
      const query: any = { psychologistId: req.user?._id }

      if (status) query.status = status
      if (paymentStatus) query.paymentStatus = paymentStatus
      if (date) query.date = new Date(date as string)
      if (patientId) query.patientId = patientId

      // Optimized query with lean() and select
      const sessions = await Session.find(query)
        .select({
          patientId: 1,
          psychologistId: 1,
          date: 1,
          time: 1,
          duration: 1,
          value: 1,
          paymentStatus: 1,
          status: 1,
          notes: 1,
          createdAt: 1,
          // ADICIONAR: Campos de videochamada
          sessionType: 1,
          isVideoCall: 1,
          videoCallToken: 1,
          videoCallUrl: 1,
          videoCallRoomId: 1,
          videoCallExpiresAt: 1
        })
        .populate("patientId", "name email phone")
        .populate("psychologistId", "name")
        .sort({ date: -1, time: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean();

      const total = await Session.countDocuments(query);

      return {
        sessions,
        total,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      };
    }, userId);

    const duration = Date.now() - startTime;
    console.log(`📅✅ [${requestId}] Found ${result.sessions.length} sessions in ${duration}ms`);
    
    const responseData = {
      success: true,
      data: result
    };

    // Cache for 1 minute
    await cacheService.set(cacheKey, responseData, { ttl: 60 });

    return res.status(200).json(responseData);
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error(`📅💥 [${requestId}] Get sessions error after ${duration}ms:`, error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Get single session
// @route   GET /api/sessions/:id
// @access  Private (Psychologist)
export const getSession = async (req: AuthRequest, res: Response) => {
  try {
    const session = await Session.findOne({
      _id: req.params.id,
      psychologistId: req.user?._id,
    })
      .populate("patientId", "name email phone")
      .populate("psychologistId", "name")

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Sessão não encontrada",
      })
    }

    return res.status(200).json({
      success: true,
      data: { session },
    })
  } catch (error) {
    console.error("Get session error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Create new session
// @route   POST /api/sessions
// @access  Private (Psychologist)
export const createSession = async (req: AuthRequest, res: Response) => {
  try {
    // Debug: log request body to check if value is present
    console.log('[DEBUG][createSession] req.body:', req.body);
    // Verify patient belongs to psychologist
    const patient = await Patient.findOne({
      _id: req.body.patientId,
      psychologistId: req.user?._id,
    })
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Paciente não encontrado",
      })
    }

    // Check for scheduling conflicts
    const existingSession = await Session.findOne({
      psychologistId: req.user?._id,
      date: new Date(req.body.date),
      time: req.body.time,
      status: { $ne: "cancelled" },
    })

    if (existingSession) {
      return res.status(400).json({
        success: false,
        message: "Já existe uma sessão agendada para este horário",
      })
    }

    const sessionData = {
      ...req.body,
      psychologistId: req.user?._id,
      date: new Date(req.body.date),
    }

    // Generate video call data if it's an online session
    if (req.body.isVideoCall || req.body.sessionType === "online") {
      const psychologist = await Patient.findById(req.user?._id).populate("psychologistId", "name")
      const psychologistName = req.user?.name || "Psicólogo"
      
      const videoCallData = WebRTCVideoCallService.createRoom(
        Math.random().toString(36).substr(2, 9), // temporary ID
        psychologistName
      )
      
      sessionData.isVideoCall = true
      sessionData.sessionType = "online"
      sessionData.videoCallRoomId = videoCallData.roomId
      sessionData.videoCallToken = videoCallData.token
      sessionData.videoCallExpiresAt = videoCallData.expiresAt
    }

    const session = await Session.create(sessionData)
    // Se a sessão foi marcada como realizada, criar ou atualizar registro financeiro vinculado
    if (session.status === "completed") {
      const financeData = {
        description: `Consulta realizada - ${session.date.toLocaleDateString()} ${session.time}`,
        value: session.value,
        tipo: "receita",
        status: session.paymentStatus === "paid" ? "pago" : "pendente",
        date: session.date,
        client: session.patientId,
        sessionId: session._id,
        userId: session.psychologistId // Usar o ID do psicólogo da sessão
      };
      console.log("[Finance] Tentando criar/atualizar registro financeiro automático:", financeData);
      const existingFinance = await Finance.findOne({ sessionId: session._id });
      if (!existingFinance) {
        const created = await Finance.create(financeData);
        console.log("[Finance] Registro financeiro criado:", created);
      } else {
        const updated = await Finance.findByIdAndUpdate(existingFinance._id, financeData);
        console.log("[Finance] Registro financeiro atualizado:", updated);
      }
    }
    const populatedSession = await Session.findById(session._id)
      .populate("patientId", "name email phone")
      .populate("psychologistId", "name email")

    // Debug dos campos usados na notificação
    console.log('[NOTIFICATION][DEBUG] req.user?._id:', req.user?._id);
    console.log('[NOTIFICATION][DEBUG] populatedSession._id:', populatedSession?._id);
    console.log('[NOTIFICATION][DEBUG] populatedSession.patientId:', populatedSession?.patientId);
    // Criar notificação de nova sessão
    if (populatedSession && 
        req.user?._id && 
        populatedSession.patientId && 
        typeof populatedSession.patientId === 'object' && 
        'name' in populatedSession.patientId &&
        '_id' in populatedSession) {
      try {
        const userId = typeof req.user._id === 'string' ? req.user._id : req.user._id.toString();
  const sessionId = (typeof populatedSession._id === 'string' || typeof populatedSession._id === 'number') ? String(populatedSession._id) : (populatedSession._id && typeof populatedSession._id === 'object' && '_id' in populatedSession._id) ? String(populatedSession._id._id) : '';
        console.log('[NOTIFICATION][createSession] Tentando criar notificação:', {
          userId,
          patientName: String(populatedSession.patientId.name),
          sessionId,
          date: new Date(populatedSession.date),
          time: String(populatedSession.time)
        });
        await notificationService.createSessionScheduledNotification(
          userId,
          String(populatedSession.patientId.name),
          sessionId,
          new Date(populatedSession.date),
          String(populatedSession.time)
        );
        console.log('[NOTIFICATION][createSession] Notificação criada para sessão:', sessionId);
      } catch (err) {
        console.error('[NOTIFICATION][createSession] Erro ao criar notificação:', err);
      }
    }

    // Envio de e-mail automático para paciente e psicólogo (com verificação de null e tipo)
    if (populatedSession) {
      try {
        const { enviarLembrete } = require("../utils/emailService");
        const paciente = populatedSession.patientId;
        const psicologo = populatedSession.psychologistId;
        let data;
        const d = populatedSession.date instanceof Date ? populatedSession.date : new Date(populatedSession.date);
        // Corrige para sempre mostrar a data UTC (evita regressão de um dia)
        data = `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
        const hora = populatedSession.time;
        const linkVideo = populatedSession.isVideoCall && populatedSession.videoCallToken 
          ? `${process.env.FRONTEND_URL || 'http://localhost:4200'}/video-call/${populatedSession.videoCallToken}` 
          : undefined;
        // Envia para paciente
        if (paciente && typeof paciente === 'object' && 'email' in paciente && 'name' in paciente && paciente.email) {
          enviarLembrete({
            nome: paciente.name,
            email: paciente.email,
            data,
            hora,
            psicologo: (psicologo && typeof psicologo === 'object' && 'name' in psicologo) ? psicologo.name : 'Profissional',
            linkVideo
          }).catch(console.error);
        }
        // Envia para psicólogo
        if (psicologo && typeof psicologo === 'object' && 'email' in psicologo && 'name' in psicologo && psicologo.email) {
          enviarLembrete({
            nome: psicologo.name,
            email: psicologo.email,
            data,
            hora,
            psicologo: psicologo.name,
            linkVideo
          }).catch(console.error);
        }
      } catch (e) {
        console.error('Erro ao enviar e-mail de lembrete:', e);
      }
    }

    // Invalida cache de sessões do usuário
    await cacheService.invalidate(`sessions:${req.user?._id}:*`);
    return res.status(201).json({
      success: true,
      data: { session: populatedSession },
    })
  } catch (err: any) {
    // Log detalhado do erro de validação do Mongoose
    if (err.name === 'ValidationError') {
      console.error('Erro de validação Mongoose:', err.errors)
      return res.status(400).json({
        success: false,
        message: 'Erro de validação',
        errors: err.errors
      })
    }
    console.error("Create session error:", err)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Update session
// @route   PUT /api/sessions/:id
// @access  Private (Psychologist)
export const updateSession = async (req: AuthRequest, res: Response) => {
  try {
    console.log('🔄 [sessionController] updateSession recebido:', {
      sessionId: req.params.id,
      body: req.body,
      paymentStatus: req.body.paymentStatus
    });

    const updateData = { ...req.body };
    if (req.body.date) {
      updateData.date = new Date(req.body.date);
    }

    // 🎥 NOVO: Gerar dados de videochamada se for alterado para online
    if ((req.body.isVideoCall || req.body.sessionType === "online") && !req.body.videoCallToken) {
      console.log('🎥 [updateSession] Gerando dados de videochamada para sessão atualizada');
      const psychologistName = req.user?.name || "Psicólogo";
      const videoCallData = WebRTCVideoCallService.createRoom(
        req.params.id, // usar o ID da sessão existente
        psychologistName
      );
      updateData.isVideoCall = true;
      updateData.sessionType = "online";
      updateData.videoCallRoomId = videoCallData.roomId;
      updateData.videoCallToken = videoCallData.token;
      updateData.videoCallExpiresAt = videoCallData.expiresAt;
      console.log('🎥 [updateSession] Dados de videochamada gerados:', {
        token: videoCallData.token.substring(0, 20) + '...',
        roomId: videoCallData.roomId,
        expiresAt: videoCallData.expiresAt
      });
    }

    console.log('💾 [sessionController] Dados para atualização:', updateData);

    const session = await Session.findOneAndUpdate(
      { _id: req.params.id, psychologistId: req.user?._id },
      updateData,
      { new: true, runValidators: true },
    )
      .populate("patientId", "name email phone")
      .populate("psychologistId", "name email");

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Sessão não encontrada",
      });
    }

    // Criar notificação de atualização de sessão
    if (typeof req.user?._id === 'string' && 
        session.patientId && 
        typeof session.patientId === 'object' && 
        'name' in session.patientId) {
      const { EncryptionService } = await import('../services/encryptionService');
  const patientName = String(EncryptionService.decrypt(String(session.patientId.name)) || session.patientId.name);
      await notificationService.createSessionUpdatedNotification(
        req.user._id,
  patientName,
  String(session._id),
        new Date(session.date),
        String(session.time)
      );

      // Se o status de pagamento foi alterado para pago, criar notificação de pagamento
      if (updateData.paymentStatus === 'paid' && session.value) {
        await notificationService.createPaymentReceivedNotification(
          req.user._id,
  patientName,
    String(session._id),
          session.value
        );
      }
    }

    console.log('✅ [sessionController] Sessão atualizada:', {
      id: session._id,
      value: session.value,
      paymentStatus: session.paymentStatus
    });

    // Após atualizar, enviar e-mail de lembrete para paciente e psicólogo
    try {
      const { enviarLembrete } = require("../utils/emailService");
      const paciente = session.patientId;
      const psicologo = session.psychologistId;
      let data;
      const d = session.date instanceof Date ? session.date : new Date(session.date);
      // Corrige para sempre mostrar a data UTC (evita regressão de um dia)
      data = `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
      const hora = session.time;
      const linkVideo = session.isVideoCall && session.videoCallToken 
        ? `${process.env.FRONTEND_URL || 'http://localhost:4200'}/video-call/${session.videoCallToken}` 
        : undefined;
      // Envia para paciente
      if (paciente && typeof paciente === 'object' && 'email' in paciente && 'name' in paciente && paciente.email) {
        enviarLembrete({
          nome: paciente.name,
          email: paciente.email,
          data,
          hora,
          psicologo: (psicologo && typeof psicologo === 'object' && 'name' in psicologo) ? psicologo.name : 'Profissional',
          linkVideo
        }).catch(console.error);
      }
      // Envia para psicólogo
      if (psicologo && typeof psicologo === 'object' && 'email' in psicologo && 'name' in psicologo && psicologo.email) {
        enviarLembrete({
          nome: psicologo.name,
          email: psicologo.email,
          data,
          hora,
          psicologo: psicologo.name,
          linkVideo
        }).catch(console.error);
      }
    } catch (e) {
      console.error('Erro ao enviar e-mail de lembrete:', e);
    }

    // Se a sessão foi marcada como realizada, criar ou atualizar registro financeiro vinculado
    if (session.status === "completed") {
      const financeData = {
        description: `Consulta realizada - ${session.date.toLocaleDateString()} ${session.time}`,
        value: session.value,
        tipo: "receita",
        status: session.paymentStatus === "paid" ? "pago" : "pendente",
        date: session.date,
        client: session.patientId,
        sessionId: session._id,
        userId: session.psychologistId // Usar o ID do psicólogo da sessão
      };
      console.log("[Finance] Tentando criar/atualizar registro financeiro automático:", financeData);
      const existingFinance = await Finance.findOne({ sessionId: session._id });
      if (!existingFinance) {
        const created = await Finance.create(financeData);
        console.log("[Finance] Registro financeiro criado:", created);
      } else {
        const updated = await Finance.findByIdAndUpdate(existingFinance._id, financeData);
        console.log("[Finance] Registro financeiro atualizado:", updated);
      }
    }

    // Invalida cache de sessões do usuário
    await cacheService.invalidate(`sessions:${req.user?._id}:*`);
    return res.status(200).json({
      success: true,
      message: "Sessão atualizada com sucesso",
      data: { session },
    });
  } catch (error) {
    console.error("Update session error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
}

// @desc    Delete session
// @route   DELETE /api/sessions/:id
// @access  Private (Psychologist)
export const deleteSession = async (req: AuthRequest, res: Response) => {
  try {
    const session = await Session.findOneAndDelete({
      _id: req.params.id,
      psychologistId: req.user?._id,
    }).populate("patientId", "name")

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Sessão não encontrada",
      })
    }

    // Criar notificação de cancelamento de sessão
    if (typeof req.user?._id === 'string' && 
        session.patientId && 
        typeof session.patientId === 'object' && 
        'name' in session.patientId) {
      const { EncryptionService } = await import('../services/encryptionService');
  const patientName = String(EncryptionService.decrypt(String(session.patientId.name)) || session.patientId.name);
      await notificationService.createSessionCancelledNotification(
        req.user._id,
  patientName,
  String(session._id)
      );
    }

    // Invalida cache de sessões do usuário
    await cacheService.invalidate(`sessions:${req.user?._id}:*`);
    return res.status(200).json({
      success: true,
      message: "Sessão removida com sucesso",
    })
  } catch (error) {
    console.error("Delete session error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Update session status
// @route   PUT /api/sessions/:id/status
// @access  Private (Psychologist)
export const updateSessionStatus = async (req: AuthRequest, res: Response) => {
  try {
    const { status } = req.body

    if (!["scheduled", "completed", "cancelled", "no_show"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status inválido",
      })
    }

    const session = await Session.findOneAndUpdate(
      { _id: req.params.id, psychologistId: req.user?._id },
      { status },
      { new: true },
    )
      .populate("patientId", "name email phone")
      .populate("psychologistId", "name")

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Sessão não encontrada",
      })
    }

    // Se a sessão foi marcada como realizada, criar ou atualizar registro financeiro vinculado
    if (session.status === "completed") {
      const financeData = {
        description: `Consulta realizada - ${session.date.toLocaleDateString()} ${session.time}`,
        value: session.value,
        tipo: "receita",
        status: session.paymentStatus === "paid" ? "pago" : "pendente",
        date: session.date,
        client: session.patientId,
        sessionId: session._id,
        userId: session.psychologistId // Usar o ID do psicólogo da sessão
      };
      console.log("[Finance] Tentando criar/atualizar registro financeiro automático:", financeData);
      const existingFinance = await Finance.findOne({ sessionId: session._id });
      if (!existingFinance) {
        const created = await Finance.create(financeData);
        console.log("[Finance] Registro financeiro criado:", created);
      } else {
        const updated = await Finance.findByIdAndUpdate(existingFinance._id, financeData);
        console.log("[Finance] Registro financeiro atualizado:", updated);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Status da sessão atualizado com sucesso",
      data: { session },
    })
  } catch (error) {
    console.error("Update session status error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Update payment status
// @route   PUT /api/sessions/:id/payment
// @access  Private (Psychologist)
export const updatePaymentStatus = async (req: AuthRequest, res: Response) => {
  try {
    const { paymentStatus } = req.body

    if (!["pending", "paid", "overdue"].includes(paymentStatus)) {
      return res.status(400).json({
        success: false,
        message: "Status de pagamento inválido",
      })
    }

    const session = await Session.findOneAndUpdate(
      { _id: req.params.id, psychologistId: req.user?._id },
      { paymentStatus },
      { new: true },
    )
      .populate("patientId", "name email phone")
      .populate("psychologistId", "name")

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Sessão não encontrada",
      })
    }

    return res.status(200).json({
      success: true,
      message: "Status de pagamento atualizado com sucesso",
      data: { session },
    })
  } catch (error) {
    console.error("Update payment status error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Get payment history
// @route   GET /api/sessions/payments
// @access  Private (Admin)
export const getPaymentHistory = async (req: AuthRequest, res: Response) => {
  try {
    const { startDate, endDate, psychologistId, status, page = 1, limit = 20 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Build query
    const query: any = {}

    if (startDate && endDate) {
      query.date = {
        $gte: new Date(startDate as string),
        $lte: new Date(endDate as string),
      }
    }

    if (psychologistId) {
      query.psychologistId = psychologistId
    }

    if (status) {
      query.paymentStatus = status
    }

    // Get sessions with payment info
    const sessions = await Session.find(query)
      .populate("patientId", "name email")
      .populate("psychologistId", "name")
      .sort({ date: -1, time: -1 })
      .skip(skip)
      .limit(Number(limit))

    const total = await Session.countDocuments(query)

    // Calculate summary statistics
    const summary = await Session.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$value" },
          paidAmount: {
            $sum: {
              $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$value", 0],
            },
          },
          pendingAmount: {
            $sum: {
              $cond: [{ $eq: ["$paymentStatus", "pending"] }, "$value", 0],
            },
          },
          totalSessions: { $sum: 1 },
          paidSessions: {
            $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, 1, 0] },
          },
        },
      },
    ])

    const summaryData = summary[0] || {
      totalRevenue: 0,
      paidAmount: 0,
      pendingAmount: 0,
      totalSessions: 0,
      paidSessions: 0,
    }

    return res.status(200).json({
      success: true,
      data: {
        sessions,
        summary: {
          ...summaryData,
          paymentRate: summaryData.totalSessions > 0 
            ? Math.round((summaryData.paidSessions / summaryData.totalSessions) * 100)
            : 0,
        },
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("Get payment history error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Get video call share link for session
// @route   GET /api/sessions/:id/video-call-link
// @access  Private (Psychologist)
export const getVideoCallShareLink = async (req: AuthRequest, res: Response) => {
  try {
    const session = await Session.findOne({
      _id: req.params.id,
      psychologistId: req.user?._id,
      isVideoCall: true,
    })
    .populate("patientId", "name")
    .populate("psychologistId", "name")

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Sessão de videochamada não encontrada",
      })
    }

    if (!session.videoCallToken) {
      return res.status(400).json({
        success: false,
        message: "Token de videochamada não foi gerado para esta sessão",
      })
    }

    // Check if token is still valid
    if (!session.videoCallExpiresAt || !WebRTCVideoCallService.isTokenValid(session.videoCallExpiresAt)) {
      return res.status(410).json({
        success: false,
        message: "Link de videochamada expirou. Reagende a sessão para gerar um novo link.",
      })
    }

    const baseUrl = process.env.FRONTEND_URL || "http://localhost:4200"
    const publicUrl = `${baseUrl}/video-call/${session.videoCallToken}`
    
    const patientName = (session.patientId as any)?.name || "Paciente"
    const psychologistName = (session.psychologistId as any)?.name || req.user?.name || "Psicólogo"
    
    const sessionDate = new Date(session.date).toLocaleDateString('pt-BR')
    const sessionTime = session.time

    // Generate share messages
    const whatsappMessage = WebRTCVideoCallService.generateShareMessage(
      publicUrl, 
      psychologistName, 
      sessionDate, 
      sessionTime
    )
    
    const emailMessage = WebRTCVideoCallService.generateEmailMessage(
      publicUrl, 
      psychologistName, 
      sessionDate, 
      sessionTime
    )

    return res.status(200).json({
      success: true,
      data: {
        publicUrl,
        roomId: session.videoCallRoomId,
        expiresAt: session.videoCallExpiresAt,
        patientName,
        psychologistName,
        sessionDate,
        sessionTime,
        shareMessages: {
          whatsapp: whatsappMessage,
          email: emailMessage
        }
      }
    })

  } catch (error) {
    console.error("Get video call share link error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}
