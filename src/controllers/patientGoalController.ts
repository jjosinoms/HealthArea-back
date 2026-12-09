import type { Response } from "express"
import type { AuthRequest } from "../middleware/auth"
import PatientGoal from "../models/PatientGoal"
import BodyMeasurement from "../models/BodyMeasurement"

// @desc    Get patient goals
// @route   GET /api/nutritionists/goals
// @access  Private (Nutritionist or Admin)
export const getPatientGoals = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId, status, goalType } = req.query
    const query: any = { nutritionistId: req.user?._id }
    
    if (patientId) query.patientId = patientId
    if (status) query.status = status
    if (goalType) query.goalType = goalType

    const goals = await PatientGoal.find(query)
      .populate("patientId", "name")
      .sort({ createdAt: -1 })
      .lean()

    // Atualizar valores atuais e progresso baseado nas últimas medidas
    for (const goal of goals) {
      await updateGoalProgress(goal)
    }

    return res.status(200).json({
      success: true,
      data: { goals },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar metas:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar metas",
    })
  }
}

// @desc    Create patient goal
// @route   POST /api/nutritionists/goals
// @access  Private (Nutritionist)
export const createPatientGoal = async (req: AuthRequest, res: Response) => {
  try {
    const goal = await PatientGoal.create({
      ...req.body,
      nutritionistId: req.user?._id,
    })

    // Atualizar progresso inicial
    await updateGoalProgress(goal)

    return res.status(201).json({
      success: true,
      data: { goal },
    })
  } catch (error) {
    console.error("❌ Erro ao criar meta:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao criar meta",
    })
  }
}

// @desc    Update patient goal
// @route   PUT /api/nutritionists/goals/:id
// @access  Private (Nutritionist)
export const updatePatientGoal = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    const goal = await PatientGoal.findOne({
      _id: id,
      nutritionistId: req.user?._id,
    })

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: "Meta não encontrada",
      })
    }

    const updatedGoal = await PatientGoal.findByIdAndUpdate(
      id,
      req.body,
      { new: true, runValidators: true }
    )

    // Atualizar progresso
    await updateGoalProgress(updatedGoal)

    return res.status(200).json({
      success: true,
      data: { goal: updatedGoal },
    })
  } catch (error) {
    console.error("❌ Erro ao atualizar meta:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao atualizar meta",
    })
  }
}

// @desc    Delete patient goal
// @route   DELETE /api/nutritionists/goals/:id
// @access  Private (Nutritionist)
export const deletePatientGoal = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    const goal = await PatientGoal.findOne({
      _id: id,
      nutritionistId: req.user?._id,
    })

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: "Meta não encontrada",
      })
    }

    await PatientGoal.findByIdAndDelete(id)

    return res.status(200).json({
      success: true,
      message: "Meta deletada com sucesso",
    })
  } catch (error) {
    console.error("❌ Erro ao deletar meta:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao deletar meta",
    })
  }
}

// Função auxiliar para atualizar progresso da meta
async function updateGoalProgress(goal: any) {
  try {
    // Buscar última medida do paciente
    const lastMeasurement = await BodyMeasurement.findOne({
      patientId: goal.patientId,
    })
      .sort({ date: -1 })
      .lean()

    if (!lastMeasurement) {
      return
    }

    let currentValue: number | undefined

    switch (goal.goalType) {
      case "weight":
        currentValue = lastMeasurement.weight
        break
      case "body_fat":
        currentValue = lastMeasurement.bodyFat
        break
      case "muscle_mass":
        currentValue = lastMeasurement.muscleMass
        break
      case "waist":
        currentValue = lastMeasurement.waist
        break
      default:
        return
    }

    if (currentValue !== undefined) {
      // Calcular progresso
      const startValue = goal.currentValue || currentValue
      let progress = 0

      if (goal.goalType === "weight" || goal.goalType === "body_fat" || goal.goalType === "waist") {
        // Para metas de redução
        const totalChange = startValue - goal.targetValue
        const currentChange = startValue - currentValue
        if (totalChange > 0) {
          progress = Math.round((currentChange / totalChange) * 100)
        }
      } else {
        // Para metas de aumento (muscle_mass)
        const totalChange = goal.targetValue - startValue
        const currentChange = currentValue - startValue
        if (totalChange > 0) {
          progress = Math.round((currentChange / totalChange) * 100)
        }
      }

      progress = Math.max(0, Math.min(100, progress))

      // Atualizar meta
      await PatientGoal.findByIdAndUpdate(goal._id, {
        currentValue,
        progress,
        status: progress >= 100 ? "completed" : goal.status,
      })
    }
  } catch (error) {
    console.error("Erro ao atualizar progresso da meta:", error)
  }
}

