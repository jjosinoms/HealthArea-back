import type { Response } from "express"
import type { AuthRequest } from "../middleware/auth"
import TreatmentPlan from "../models/TreatmentPlan"
import Patient from "../models/Patient"

// @desc    Get treatment plans
// @route   GET /api/psychologists/treatment-plans
// @access  Private (Psychologist or Admin)
export const getTreatmentPlans = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId, status, page = 1, limit = 20 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Admins should only see their own treatment plans (privacy/LGPD compliance)
    // Same restriction as regular professionals
    const query: any = { psychologistId: req.user?._id }
    if (patientId) query.patientId = patientId
    if (status) query.status = status

    const plans = await TreatmentPlan.find(query)
      .populate("patientId", "name")
      .sort({ startDate: -1 })
      .skip(skip)
      .limit(Number(limit))

    const total = await TreatmentPlan.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        plans,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar planos de tratamento:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar planos de tratamento",
    })
  }
}

// @desc    Create treatment plan
// @route   POST /api/psychologists/treatment-plans
// @access  Private (Psychologist)
export const createTreatmentPlan = async (req: AuthRequest, res: Response) => {
  try {
    const plan = await TreatmentPlan.create({
      ...req.body,
      psychologistId: req.user?._id,
    })

    return res.status(201).json({
      success: true,
      data: { plan },
    })
  } catch (error) {
    console.error("❌ Erro ao criar plano de tratamento:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao criar plano de tratamento",
    })
  }
}

// @desc    Update treatment plan
// @route   PUT /api/psychologists/treatment-plans/:id
// @access  Private (Psychologist or Admin)
export const updateTreatmentPlan = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    // Admins can only update their own plans (privacy/LGPD compliance)
    const filter: any = { 
      _id: id,
      psychologistId: req.user?._id
    }

    const plan = await TreatmentPlan.findOneAndUpdate(
      filter,
      req.body,
      { new: true, runValidators: true }
    ).populate("patientId", "name")

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Plano de tratamento não encontrado",
      })
    }

    return res.status(200).json({
      success: true,
      data: { plan },
    })
  } catch (error) {
    console.error("❌ Erro ao atualizar plano de tratamento:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao atualizar plano de tratamento",
    })
  }
}

