import type { Response } from "express"
import MedicalRecord from "../models/MedicalRecord"
import Patient from "../models/Patient"
import Session from "../models/Session"
import type { AuthRequest } from "../middleware/auth"

// @desc    Get all medical records for psychologist
// @route   GET /api/medical-records
// @access  Private (Psychologist)
export const getMedicalRecords = async (req: AuthRequest, res: Response) => {
  try {
    const { page = 1, limit = 10, patientId, startDate, endDate } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Build query
    const query: any = { psychologistId: req.user?._id }

    if (patientId) query.patientId = patientId

    if (startDate || endDate) {
      query.date = {}
      if (startDate) query.date.$gte = new Date(startDate as string)
      if (endDate) query.date.$lte = new Date(endDate as string)
    }

    // Otimizar query: selecionar apenas campos necessários e usar lean()
    const records = await MedicalRecord.find(query)
      .select("patientId sessionId date sessionNotes evolution diagnosis treatmentPlan observations createdAt")
      .populate("patientId", "name email")
      .populate("sessionId", "date time status")
      .sort({ date: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean() // Retornar objetos simples (mais rápido)

    const total = await MedicalRecord.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        records,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("Get medical records error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Get single medical record
// @route   GET /api/medical-records/:id
// @access  Private (Psychologist)
export const getMedicalRecord = async (req: AuthRequest, res: Response) => {
  try {
    // Otimizar query: usar lean() para melhor performance
    const record = await MedicalRecord.findOne({
      _id: req.params.id,
      psychologistId: req.user?._id,
    })
      .populate("patientId", "name email phone birthDate")
      .populate("sessionId", "date time status value")
      .lean() // Retornar objeto simples (mais rápido)

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Prontuário não encontrado",
      })
    }

    return res.status(200).json({
      success: true,
      data: { record },
    })
  } catch (error) {
    console.error("Get medical record error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Create new medical record
// @route   POST /api/medical-records
// @access  Private (Psychologist)
export const createMedicalRecord = async (req: AuthRequest, res: Response) => {
  try {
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

    // If sessionId is provided, verify it belongs to the psychologist and patient
    if (req.body.sessionId) {
      const session = await Session.findOne({
        _id: req.body.sessionId,
        psychologistId: req.user?._id,
        patientId: req.body.patientId,
      })

      if (!session) {
        return res.status(404).json({
          success: false,
          message: "Sessão não encontrada",
        })
      }
    }

    // Garantir compatibilidade: popular professionalId e professionalType quando psychologistId é usado
    const recordData = {
      ...req.body,
      psychologistId: req.user?._id,
      professionalId: req.user?._id, // Popular automaticamente
      professionalType: "psychologist", // Popular automaticamente
      date: new Date(req.body.date),
    }

    // Remove sessionId if it's empty string (to allow null/undefined)
    if (recordData.sessionId === '') {
      delete recordData.sessionId
    }

    console.log('📝 Record data being created:', recordData);

    const record = await MedicalRecord.create(recordData)

    const populatedRecord = await MedicalRecord.findById(record._id)
      .populate("patientId", "name email")
      .populate("sessionId", "date time status")

    return res.status(201).json({
      success: true,
      message: "Prontuário criado com sucesso",
      data: { record: populatedRecord },
    })
  } catch (error) {
    console.error("Create medical record error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Update medical record
// @route   PUT /api/medical-records/:id
// @access  Private (Psychologist)
export const updateMedicalRecord = async (req: AuthRequest, res: Response) => {
  try {
    const updateData = { ...req.body }
    
    // Convert date if provided
    if (req.body.date) {
      updateData.date = new Date(req.body.date)
    }

    // Remove sessionId if it's empty string (to allow null/undefined)
    if (updateData.sessionId === '') {
      delete updateData.sessionId
    }

    console.log('📝 Update data being sent to Mongoose:', updateData);

    const record = await MedicalRecord.findOneAndUpdate(
      { _id: req.params.id, psychologistId: req.user?._id },
      updateData,
      { new: true, runValidators: true },
    )
      .populate("patientId", "name email")
      .populate("sessionId", "date time status")

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Prontuário não encontrado",
      })
    }

    return res.status(200).json({
      success: true,
      message: "Prontuário atualizado com sucesso",
      data: { record },
    })
  } catch (error) {
    console.error("Update medical record error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Delete medical record
// @route   DELETE /api/medical-records/:id
// @access  Private (Psychologist)
export const deleteMedicalRecord = async (req: AuthRequest, res: Response) => {
  try {
    const record = await MedicalRecord.findOneAndDelete({
      _id: req.params.id,
      psychologistId: req.user?._id,
    })

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Prontuário não encontrado",
      })
    }

    return res.status(200).json({
      success: true,
      message: "Prontuário removido com sucesso",
    })
  } catch (error) {
    console.error("Delete medical record error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}
