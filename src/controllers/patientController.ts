import type { Response } from "express"
import mongoose from "mongoose"
import Patient from "../models/Patient"
import Session from "../models/Session"
import MedicalRecord from "../models/MedicalRecord"
import type { AuthRequest } from "../middleware/auth"
import { cacheService } from "../services/cacheService"

import { notificationService } from "../services/notificationService"

// @desc    Get all patients for psychologist
// @route   GET /api/patients
// @access  Private (Psychologist)
export const getPatients = async (req: AuthRequest, res: Response) => {
  const startTime = Date.now();
  const requestId = Math.random().toString(36).substr(2, 9);
  
  try {
    console.log(`📋🚀 [${requestId}] Getting patients - User: ${req.user?._id} (${req.user?.name})`);
    

    const { page = 1, limit = 50, status, search, forceRefresh } = req.query // Increased default limit
    const skip = (Number(page) - 1) * Number(limit)

    // Validar usuário
    if (!req.user?._id) {
      console.log(`📋❌ [${requestId}] No user found in request`);
      return res.status(401).json({
        success: false,
        message: "Usuário não autenticado",
      })
    }

    // Create cache key based on user and query params
    const cacheKey = `patients:${req.user._id}:${page}:${limit}:${status || 'active'}:${search || 'all'}`;
    // Se forceRefresh=true, ignora o cache
    if (!forceRefresh) {
      const cachedResult = await cacheService.get(cacheKey);
      if (cachedResult) {
        console.log(`📋💾 [${requestId}] Cache hit - returning cached data`);
        return res.status(200).json(cachedResult);
      }
    }

    // Build query
    // Admins should not see patients from other professionals (privacy/LGPD compliance)
    // Admins can only see patients they created themselves (if any)
    const query: any = {};
    if (req.user.role === 'admin') {
      // Admins only see patients they created (empty result if none)
      // Check both psychologistId (legacy) and professionalId (new) fields
      query.$or = [
        { psychologistId: req.user._id },
        { professionalId: req.user._id }
      ];
      console.log(`📋🔍 [${requestId}] Admin user - only showing own patients`);
    } else {
      // Professionals see only their own patients
      // Check both fields for compatibility
      query.$or = [
        { psychologistId: req.user._id },
        { professionalId: req.user._id }
      ];
    }
    
    // Novo: aceitar status=all para trazer todos
    if (status === 'inactive') {
      query.status = 'inactive';
      console.log(`📋🔍 [${requestId}] Filtering by status: inactive`);
    } else if (status === 'active') {
      query.status = 'active';
      console.log(`📋🔍 [${requestId}] Filtering by status: active`);
    } else if (!status || status === 'all') {
      // Não filtra por status, traz todos
      console.log(`📋🔍 [${requestId}] Filtering by status: all (no filter)`);
    }

    if (search) {
      query.$or = [{ name: { $regex: search, $options: "i" } }, { email: { $regex: search, $options: "i" } }]
      console.log(`📋🔍 [${requestId}] Searching for: ${search}`);
    }

    console.log(`📋🔍 [${requestId}] Query built:`, JSON.stringify(query));
    console.log(`📋📄 [${requestId}] Pagination: page=${page}, limit=${limit}, skip=${skip}`);

    // Use lean() for better performance and select only needed fields
    const patients = await Patient.find(query)
      .select('name email phone birthDate address emergencyContact status createdAt psychologistId tags notes')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .populate("psychologistId", "name")
      .lean() // Much faster than full mongoose documents

    // Get total count efficiently
    const total = await Patient.countDocuments(query)

    // Get last session for each patient efficiently
    const patientIds = patients.map((p: any) => p._id);
    
    // Only query if we have patients
    let lastSessionMap = new Map();
    if (patientIds.length > 0) {
      const lastSessions = await Session.aggregate([
        { $match: { patientId: { $in: patientIds } } },
        { $sort: { date: -1, time: -1 } },
        { $group: {
            _id: "$patientId",
            lastSession: { $first: "$date" },
            lastSessionTime: { $first: "$time" }
          }
        }
      ]);

      // Create a map of patientId -> lastSession
      lastSessions.forEach((session: any) => {
        // Combine date and time if time exists
        let lastSessionDate = session.lastSession;
        if (session.lastSessionTime) {
          const [hours, minutes] = session.lastSessionTime.split(':');
          lastSessionDate = new Date(session.lastSession);
          lastSessionDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);
        }
        lastSessionMap.set(session._id.toString(), lastSessionDate.toISOString());
      });
    }

    // Add lastSession to each patient
    const patientsWithLastSession = patients.map((patient: any) => {
      const lastSession = lastSessionMap.get(patient._id.toString());
      return {
        ...patient,
        lastSession: lastSession || null
      };
    });

    const duration = Date.now() - startTime;
    console.log(`📋✅ [${requestId}] Found ${patients.length} patients (total: ${total}) in ${duration}ms`);

    const result = {
      success: true,
      data: {
        patients: patientsWithLastSession,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    };

    // Cache result for 2 minutes (without search queries get longer cache)
    const cacheTime = search ? 30 : 120; // 30s for search, 2min for normal queries
    await cacheService.set(cacheKey, result, { ttl: cacheTime });
    
    return res.status(200).json(result);
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error(`📋💥 [${requestId}] Get patients error after ${duration}ms:`, error);
    
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Get single patient
// @route   GET /api/patients/:id
// @access  Private (Psychologist)
export const getPatient = async (req: AuthRequest, res: Response) => {
  try {
    // Admins should not see patients from other professionals
    const query: any = {
      _id: req.params.id,
      $or: [
        { psychologistId: req.user?._id },
        { professionalId: req.user?._id }
      ]
    };
    
    const patient = await Patient.findOne(query).populate("psychologistId", "name")

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Paciente não encontrado",
      })
    }

    // Get patient's sessions and medical records
    const sessions = await Session.find({ patientId: patient._id }).sort({ date: -1, time: -1 })

    const medicalRecords = await MedicalRecord.find({ patientId: patient._id }).sort({ date: -1 })

    return res.status(200).json({
      success: true,
      data: {
        patient,
        sessions,
        medicalRecords,
      },
    })
  } catch (error) {
    console.error("Get patient error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Create new patient
// @route   POST /api/patients
// @access  Private (Psychologist)
export const createPatient = async (req: AuthRequest, res: Response) => {
  try {
    // Garantir compatibilidade: popular professionalId e professionalType quando psychologistId é usado
    const patientData = {
      ...req.body,
      psychologistId: req.user?._id,
      professionalId: req.user?._id, // Popular automaticamente
      professionalType: "psychologist", // Popular automaticamente
    }

    const patient = await Patient.create(patientData)

    // Notificação de novo paciente
    try {
      const userId = (typeof req.user?._id === 'string' ? req.user._id : req.user?._id?.toString()) || '';
      const { EncryptionService } = await import('../services/encryptionService');
      // Buscar paciente do banco para garantir que está descriptografado
      const freshPatient = await Patient.findById(patient._id).lean();
      let patientName = '';
      if (freshPatient && freshPatient.name) {
        patientName = EncryptionService.decrypt(freshPatient.name) || freshPatient.name;
      } else {
        patientName = EncryptionService.decrypt(patient.name) || patient.name;
      }
      await notificationService.createSystemNotification(
        userId,
        'Novo Paciente Cadastrado',
        `Paciente ${patientName} cadastrado com sucesso.`,
        { patientId: patient._id?.toString() }
      );
    } catch (err) {
      console.error('[NOTIFICATION][createPatient] Erro ao criar notificação:', err);
    }

    // Invalidate patients cache for this user
  await cacheService.invalidate(`patients:${req.user?._id}:*`);
  await cacheService.invalidate(`dashboard:${req.user?._id}`);

    return res.status(201).json({
      success: true,
      message: "Paciente criado com sucesso",
      data: { patient },
    })
  } catch (error) {
    console.error("Create patient error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Update patient
// @route   PUT /api/patients/:id
// @access  Private (Psychologist)
export const updatePatient = async (req: AuthRequest, res: Response) => {
  try {
    const startTime = Date.now();
    const isStatusOnlyUpdate = Object.keys(req.body).length === 1 && req.body.status !== undefined;
    
    // Garantir compatibilidade: atualizar também professionalId se psychologistId for usado
    const updateData = { ...req.body };
    if (req.user?._id && !updateData.professionalId) {
      updateData.professionalId = req.user?._id;
      updateData.professionalType = "psychologist";
    }
    
    // Admins can only update patients they created
    const query: any = {
      _id: req.params.id,
      $or: [
        { psychologistId: req.user?._id },
        { professionalId: req.user?._id }
      ]
    };
    
    // Para atualizações de status apenas, usar updateOne que é mais rápido e não retorna o documento completo
    let patient;
    if (isStatusOnlyUpdate) {
      // Atualização rápida apenas do status - não precisa retornar o documento completo
      const updateResult = await Patient.updateOne(query, { status: updateData.status });
      
      if (updateResult.matchedCount === 0) {
        return res.status(404).json({
          success: false,
          message: "Paciente não encontrado",
        })
      }
      
      // Buscar apenas os campos necessários para a resposta (sem descriptografar nome)
      patient = await Patient.findOne(query).select('_id name status').lean();
      
      if (!patient) {
        return res.status(404).json({
          success: false,
          message: "Paciente não encontrado",
        })
      }
      
      // Para atualizações de status apenas, não precisamos descriptografar o nome
      // O frontend já tem o nome em cache, então podemos retornar apenas o status atualizado
      // Isso economiza tempo de descriptografia
    } else {
      // Para atualizações completas, usar findOneAndUpdate normalmente
      patient = await Patient.findOneAndUpdate(query, updateData, {
        new: true,
        runValidators: true,
      })
      
      if (!patient) {
        return res.status(404).json({
          success: false,
          message: "Paciente não encontrado",
        })
      }
    }

    // Retornar resposta IMEDIATAMENTE após atualização (não bloquear)
    res.status(200).json({
      success: true,
      message: "Paciente atualizado com sucesso",
      data: { patient },
    });
    
    const dbTime = Date.now() - startTime;
    console.log(`⚡ Update patient completed in ${dbTime}ms (status only: ${isStatusOnlyUpdate})`);

    // Processar notificação e cache de forma ASSÍNCRONA (não bloquear a resposta)
    // Apenas para atualizações completas, não para mudanças simples de status
    if (!isStatusOnlyUpdate) {
      setImmediate(async () => {
        try {
          const userId = (typeof req.user?._id === 'string' ? req.user._id : req.user?._id?.toString()) || '';
          const { EncryptionService } = await import('../services/encryptionService');
          const decryptedName = EncryptionService.decrypt(patient.name);
          await notificationService.createSystemNotification(
            userId,
            'Paciente Atualizado',
            `Paciente ${decryptedName || patient.name} atualizado com sucesso.`,
            { patientId: patient._id?.toString() }
          );
        } catch (err) {
          console.error('[NOTIFICATION][updatePatient] Erro ao criar notificação:', err);
        }
      });
    }

    // Invalidar cache de forma ASSÍNCRONA (não bloquear a resposta)
    setImmediate(async () => {
      try {
        await cacheService.invalidate(`patients:${req.user?._id}:*`);
        await cacheService.invalidate(`dashboard:${req.user?._id}`);
      } catch (err) {
        console.error('[CACHE][updatePatient] Erro ao invalidar cache:', err);
      }
    });

    return;
    
  } catch (error) {
    console.error("Update patient error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Delete patient
// @route   DELETE /api/patients/:id
// @access  Private (Psychologist)
export const deletePatient = async (req: AuthRequest, res: Response) => {
  try {
    // Admins can only delete patients they created
    const query: any = {
      _id: req.params.id,
      $or: [
        { psychologistId: req.user?._id },
        { professionalId: req.user?._id }
      ]
    };
    
    const patient = await Patient.findOne(query)

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Paciente não encontrado",
      })
    }

    // Sempre desativa o paciente, nunca remove do banco
    patient.status = "inactive";
    await patient.save();

  // Notificação de exclusão/desativação de paciente
  await cacheService.invalidate(`dashboard:${req.user?._id}`);
    try {
      const userId = (typeof req.user?._id === 'string' ? req.user._id : req.user?._id?.toString()) || '';
      const { EncryptionService } = await import('../services/encryptionService');
      const patientName = EncryptionService.decrypt(patient.name) || patient.name;
      await notificationService.createSystemNotification(
        userId,
        'Paciente Desativado',
        `Paciente ${patientName} desativado com sucesso.`,
        { patientId: patient._id?.toString() }
      );
    } catch (err) {
      console.error('[NOTIFICATION][deletePatient] Erro ao criar notificação:', err);
    }

    return res.status(200).json({
      success: true,
      message: "Paciente desativado com sucesso",
    })
  } catch (error) {
    console.error("Delete patient error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}
