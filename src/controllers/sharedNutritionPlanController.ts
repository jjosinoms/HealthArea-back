import type { Response } from "express"
import type { AuthRequest } from "../middleware/auth"
import SharedNutritionPlan from "../models/SharedNutritionPlan"
import NutritionPlan from "../models/NutritionPlan"
import crypto from "crypto"

// @desc    Share nutrition plan with patient
// @route   POST /api/shared-nutrition-plans
// @access  Private (Nutritionist or Admin)
export const sharePlan = async (req: AuthRequest, res: Response) => {
  try {
    const { planId, patientId, expiresInDays } = req.body

    if (!planId || !patientId) {
      return res.status(400).json({
        success: false,
        message: "ID do plano e paciente são obrigatórios",
      })
    }

    // Verificar se o plano existe e pertence ao nutricionista
    const plan = await NutritionPlan.findOne({
      _id: planId,
      nutritionistId: req.user?._id,
    })

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Plano não encontrado",
      })
    }

    // Verificar se já existe compartilhamento ativo
    const existingShare = await SharedNutritionPlan.findOne({
      planId,
      patientId,
      isActive: true,
    })

    if (existingShare) {
      // Se já existe, retornar o link existente
      return res.status(200).json({
        success: true,
        data: {
          sharedPlan: existingShare,
          shareUrl: existingShare.shareUrl,
          shareToken: existingShare.shareToken,
          message: "Link de compartilhamento já existe",
        },
      })
    }

    // Criar novo compartilhamento
    const expiresAt = expiresInDays
      ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
      : undefined

    // Gerar token único e URL antes de criar
    const shareToken = crypto.randomBytes(16).toString('hex')
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:4200'
    const shareUrl = `${frontendUrl}/shared/plan/${shareToken}`

    const sharedPlan = await SharedNutritionPlan.create({
      planId,
      nutritionistId: req.user?._id,
      patientId,
      shareToken,
      shareUrl,
      expiresAt,
    })

    return res.status(201).json({
      success: true,
      data: { 
        sharedPlan,
        shareUrl: sharedPlan.shareUrl,
        shareToken: sharedPlan.shareToken,
      },
    })
  } catch (error) {
    console.error("❌ Erro ao compartilhar plano:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao compartilhar plano",
    })
  }
}

// @desc    Get shared plan by token (public access)
// @route   GET /api/shared-nutrition-plans/:token
// @access  Public
export const getSharedPlanByToken = async (req: AuthRequest, res: Response) => {
  try {
    const { token } = req.params

    // Otimizar query: usar lean() e select específico
    const sharedPlan = await SharedNutritionPlan.findOne({
      shareToken: token,
      isActive: true,
    })
      .select("planId patientId nutritionistId shareToken shareUrl expiresAt accessCount lastAccessedAt createdAt")
      .populate("planId", "planName objective startDate meals totalCalories totalProteins totalCarbs totalFats")
      .populate("patientId", "name")
      .populate("nutritionistId", "name")
      .lean() // Retornar objeto simples (mais rápido)

    if (!sharedPlan) {
      return res.status(404).json({
        success: false,
        message: "Link de compartilhamento não encontrado ou expirado",
      })
    }

    // Verificar se expirou
    if (sharedPlan.expiresAt && sharedPlan.expiresAt < new Date()) {
      return res.status(410).json({
        success: false,
        message: "Link de compartilhamento expirado",
      })
    }

    // Atualizar contador de acesso
    sharedPlan.accessCount += 1
    sharedPlan.lastAccessedAt = new Date()
    await sharedPlan.save()

    return res.status(200).json({
      success: true,
      data: { sharedPlan },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar plano compartilhado:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar plano compartilhado",
    })
  }
}

// @desc    Get all shared plans by nutritionist
// @route   GET /api/shared-nutrition-plans
// @access  Private (Nutritionist or Admin)
export const getSharedPlans = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId, page = 1, limit = 20 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    const query: any = {
      nutritionistId: req.user?._id,
      isActive: true,
    }

    if (patientId) {
      query.patientId = patientId
    }

    // Otimizar query: usar lean() e select específico
    const sharedPlans = await SharedNutritionPlan.find(query)
      .select("planId patientId nutritionistId shareToken shareUrl expiresAt accessCount lastAccessedAt createdAt")
      .populate("planId", "planName startDate")
      .populate("patientId", "name")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean() // Retornar objetos simples (mais rápido)

    const total = await SharedNutritionPlan.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        sharedPlans,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar planos compartilhados:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar planos compartilhados",
    })
  }
}

// @desc    Revoke shared plan
// @route   DELETE /api/shared-nutrition-plans/:id
// @access  Private (Nutritionist or Admin)
export const revokeSharedPlan = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    const sharedPlan = await SharedNutritionPlan.findOne({
      _id: id,
      nutritionistId: req.user?._id,
    })

    if (!sharedPlan) {
      return res.status(404).json({
        success: false,
        message: "Plano compartilhado não encontrado",
      })
    }

    sharedPlan.isActive = false
    await sharedPlan.save()

    return res.status(200).json({
      success: true,
      message: "Link de compartilhamento revogado com sucesso",
    })
  } catch (error) {
    console.error("❌ Erro ao revogar compartilhamento:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao revogar compartilhamento",
    })
  }
}

