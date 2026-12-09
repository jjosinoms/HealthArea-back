import type { Response } from "express"
import type { AuthRequest } from "../middleware/auth"
import MedicalPrescription from "../models/MedicalPrescription"
import MedicalExamination from "../models/MedicalExamination"
import MedicalRecord from "../models/MedicalRecord"
import Patient from "../models/Patient"

// @desc    Get all prescriptions for a doctor
// @route   GET /api/doctors/prescriptions
// @access  Private (Doctor or Admin)
export const getPrescriptions = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId, page = 1, limit = 20 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Admins should only see their own prescriptions (privacy/LGPD compliance)
    const query: any = { doctorId: req.user?._id }
    if (patientId) query.patientId = patientId

    const prescriptions = await MedicalPrescription.find(query)
      .populate("patientId", "name")
      .sort({ date: -1 })
      .skip(skip)
      .limit(Number(limit))

    const total = await MedicalPrescription.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        prescriptions,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar prescrições:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar prescrições",
    })
  }
}

// @desc    Create a prescription
// @route   POST /api/doctors/prescriptions
// @access  Private (Doctor)
export const createPrescription = async (req: AuthRequest, res: Response) => {
  try {
    const prescription = await MedicalPrescription.create({
      ...req.body,
      doctorId: req.user?._id,
    })

    return res.status(201).json({
      success: true,
      data: { prescription },
    })
  } catch (error) {
    console.error("❌ Erro ao criar prescrição:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao criar prescrição",
    })
  }
}

// @desc    Update a prescription
// @route   PUT /api/doctors/prescriptions/:id
// @access  Private (Doctor)
export const updatePrescription = async (req: AuthRequest, res: Response) => {
  try {
    const updateData = { ...req.body }
    
    // Garantir conversão correta da data sem problemas de timezone
    if (req.body.date) {
      if (typeof req.body.date === 'string' && /^\d{4}-\d{2}-\d{2}(T|$)/.test(req.body.date)) {
        updateData.date = req.body.date
      } else {
        updateData.date = new Date(req.body.date)
      }
    }

    const prescription = await MedicalPrescription.findOneAndUpdate(
      { _id: req.params.id, doctorId: req.user?._id },
      updateData,
      { new: true, runValidators: true },
    )
      .populate("patientId", "name email")

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: "Prescrição não encontrada",
      })
    }

    return res.status(200).json({
      success: true,
      message: "Prescrição atualizada com sucesso",
      data: { prescription },
    })
  } catch (error) {
    console.error("❌ Erro ao atualizar prescrição:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao atualizar prescrição",
    })
  }
}

// @desc    Get all examinations for a doctor
// @route   GET /api/doctors/examinations
// @access  Private (Doctor or Admin)
export const getExaminations = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId, status, page = 1, limit = 20 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Admins should only see their own examinations (privacy/LGPD compliance)
    const query: any = { doctorId: req.user?._id }
    if (patientId) query.patientId = patientId
    if (status) query.status = status

    const examinations = await MedicalExamination.find(query)
      .populate("patientId", "name")
      .sort({ date: -1 })
      .skip(skip)
      .limit(Number(limit))

    const total = await MedicalExamination.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        examinations,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar exames:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar exames",
    })
  }
}

// @desc    Create an examination
// @route   POST /api/doctors/examinations
// @access  Private (Doctor)
export const createExamination = async (req: AuthRequest, res: Response) => {
  try {
    const examination = await MedicalExamination.create({
      ...req.body,
      doctorId: req.user?._id,
    })

    return res.status(201).json({
      success: true,
      data: { examination },
    })
  } catch (error) {
    console.error("❌ Erro ao criar exame:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao criar exame",
    })
  }
}

// @desc    Update an examination
// @route   PUT /api/doctors/examinations/:id
// @access  Private (Doctor)
export const updateExamination = async (req: AuthRequest, res: Response) => {
  try {
    const updateData = { ...req.body }
    
    // Garantir conversão correta da data sem problemas de timezone
    if (req.body.date) {
      if (typeof req.body.date === 'string' && /^\d{4}-\d{2}-\d{2}(T|$)/.test(req.body.date)) {
        updateData.date = req.body.date
      } else {
        updateData.date = new Date(req.body.date)
      }
    }

    const examination = await MedicalExamination.findOneAndUpdate(
      { _id: req.params.id, doctorId: req.user?._id },
      updateData,
      { new: true, runValidators: true },
    )
      .populate("patientId", "name email")

    if (!examination) {
      return res.status(404).json({
        success: false,
        message: "Exame não encontrado",
      })
    }

    return res.status(200).json({
      success: true,
      message: "Exame atualizado com sucesso",
      data: { examination },
    })
  } catch (error) {
    console.error("❌ Erro ao atualizar exame:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao atualizar exame",
    })
  }
}

// @desc    Get medical records (CFM compliant)
// @route   GET /api/doctors/medical-records
// @access  Private (Doctor or Admin)
export const getMedicalRecords = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId, page = 1, limit = 20 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Admins should only see their own medical records (privacy/LGPD compliance)
    const query: any = {
      professionalId: req.user?._id,
      professionalType: "doctor"
    }
    if (patientId) query.patientId = patientId

    const records = await MedicalRecord.find(query)
      .populate("patientId", "name")
      .sort({ date: -1 })
      .skip(skip)
      .limit(Number(limit))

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
    console.error("❌ Erro ao buscar prontuários:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar prontuários",
    })
  }
}

// @desc    Create medical record (CFM compliant)
// @route   POST /api/doctors/medical-records
// @access  Private (Doctor)
export const createMedicalRecord = async (req: AuthRequest, res: Response) => {
  try {
    const record = await MedicalRecord.create({
      ...req.body,
      professionalId: req.user?._id,
      professionalType: "doctor",
      doctorId: req.user?._id,
    })

    return res.status(201).json({
      success: true,
      data: { record },
    })
  } catch (error) {
    console.error("❌ Erro ao criar prontuário:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao criar prontuário",
    })
  }
}

// @desc    Update medical record (CFM compliant)
// @route   PUT /api/doctors/medical-records/:id
// @access  Private (Doctor)
export const updateMedicalRecord = async (req: AuthRequest, res: Response) => {
  try {
    const updateData = { ...req.body }
    
    // Garantir conversão correta da data sem problemas de timezone
    if (req.body.date) {
      // Se já está no formato ISO ou YYYY-MM-DD, usar diretamente
      if (typeof req.body.date === 'string' && /^\d{4}-\d{2}-\d{2}(T|$)/.test(req.body.date)) {
        updateData.date = req.body.date
      } else {
        updateData.date = new Date(req.body.date)
      }
    }

    const record = await MedicalRecord.findOneAndUpdate(
      { _id: req.params.id, professionalId: req.user?._id, professionalType: "doctor" },
      updateData,
      { new: true, runValidators: true },
    )
      .populate("patientId", "name email")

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
    console.error("❌ Erro ao atualizar prontuário:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao atualizar prontuário",
    })
  }
}


