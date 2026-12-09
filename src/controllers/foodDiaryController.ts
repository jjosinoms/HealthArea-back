import type { Response } from "express"
import type { AuthRequest } from "../middleware/auth"
import FoodDiary from "../models/FoodDiary"
import NutritionPlan from "../models/NutritionPlan"
import PatientGoal from "../models/PatientGoal"

// @desc    Get food diary entries
// @route   GET /api/nutritionists/food-diary
// @access  Private (Nutritionist or Admin)
export const getFoodDiaryEntries = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId, startDate, endDate, page = 1, limit = 30 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    const query: any = { nutritionistId: req.user?._id }
    if (patientId) query.patientId = patientId
    if (startDate || endDate) {
      query.date = {}
      if (startDate) query.date.$gte = new Date(startDate as string)
      if (endDate) query.date.$lte = new Date(endDate as string)
    }

    const entries = await FoodDiary.find(query)
      .populate("patientId", "name")
      .sort({ date: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean()

    const total = await FoodDiary.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        entries,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar diário alimentar:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar diário alimentar",
    })
  }
}

// @desc    Create food diary entry
// @route   POST /api/nutritionists/food-diary
// @access  Private (Nutritionist)
export const createFoodDiaryEntry = async (req: AuthRequest, res: Response) => {
  try {
    const entry = await FoodDiary.create({
      ...req.body,
      nutritionistId: req.user?._id,
    })

    return res.status(201).json({
      success: true,
      data: { entry },
    })
  } catch (error) {
    console.error("❌ Erro ao criar entrada no diário alimentar:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao criar entrada no diário alimentar",
    })
  }
}

// @desc    Update food diary entry
// @route   PUT /api/nutritionists/food-diary/:id
// @access  Private (Nutritionist)
export const updateFoodDiaryEntry = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    const entry = await FoodDiary.findOne({
      _id: id,
      nutritionistId: req.user?._id,
    })

    if (!entry) {
      return res.status(404).json({
        success: false,
        message: "Entrada do diário alimentar não encontrada",
      })
    }

    const updatedEntry = await FoodDiary.findByIdAndUpdate(
      id,
      req.body,
      { new: true, runValidators: true }
    )

    return res.status(200).json({
      success: true,
      data: { entry: updatedEntry },
    })
  } catch (error) {
    console.error("❌ Erro ao atualizar entrada do diário alimentar:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao atualizar entrada do diário alimentar",
    })
  }
}

// @desc    Delete food diary entry
// @route   DELETE /api/nutritionists/food-diary/:id
// @access  Private (Nutritionist)
export const deleteFoodDiaryEntry = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    const entry = await FoodDiary.findOne({
      _id: id,
      nutritionistId: req.user?._id,
    })

    if (!entry) {
      return res.status(404).json({
        success: false,
        message: "Entrada do diário alimentar não encontrada",
      })
    }

    await FoodDiary.findByIdAndDelete(id)

    return res.status(200).json({
      success: true,
      message: "Entrada do diário alimentar deletada com sucesso",
    })
  } catch (error) {
    console.error("❌ Erro ao deletar entrada do diário alimentar:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao deletar entrada do diário alimentar",
    })
  }
}

// @desc    Analyze adherence to nutrition plan
// @route   GET /api/nutritionists/adherence/:patientId
// @access  Private (Nutritionist)
export const analyzeAdherence = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId } = req.params
    const { startDate, endDate } = req.query

    // Buscar plano ativo do paciente
    const activePlan = await NutritionPlan.findOne({
      patientId,
      nutritionistId: req.user?._id,
      status: "active",
    })

    if (!activePlan) {
      return res.status(404).json({
        success: false,
        message: "Nenhum plano ativo encontrado para este paciente",
      })
    }

    // Buscar entradas do diário alimentar no período
    const dateQuery: any = {}
    if (startDate) dateQuery.$gte = new Date(startDate as string)
    if (endDate) dateQuery.$lte = new Date(endDate as string)

    const diaryEntries = await FoodDiary.find({
      patientId,
      nutritionistId: req.user?._id,
      date: Object.keys(dateQuery).length > 0 ? dateQuery : undefined,
    }).sort({ date: -1 })

    // Calcular adesão
    const analysis = calculateAdherenceMetrics(activePlan, diaryEntries)

    return res.status(200).json({
      success: true,
      data: { analysis },
    })
  } catch (error) {
    console.error("❌ Erro ao analisar adesão:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao analisar adesão",
    })
  }
}

// Função auxiliar para calcular métricas de adesão
function calculateAdherenceMetrics(plan: any, diaryEntries: any[]) {
  if (!diaryEntries || diaryEntries.length === 0) {
    return {
      overallAdherence: 0,
      caloriesAdherence: 0,
      proteinsAdherence: 0,
      carbsAdherence: 0,
      fatsAdherence: 0,
      mealAdherence: {},
      daysAnalyzed: 0,
      recommendations: [],
    }
  }

  // Calcular totais do plano
  const planCalories = plan.totalCalories || 0
  const planProteins = plan.totalProteins || 0
  const planCarbs = plan.totalCarbs || 0
  const planFats = plan.totalFats || 0

  // Calcular médias do diário
  let totalCalories = 0
  let totalProteins = 0
  let totalCarbs = 0
  let totalFats = 0
  const mealCounts: any = {}

  diaryEntries.forEach((entry) => {
    totalCalories += entry.totalCalories || 0
    totalProteins += entry.totalProteins || 0
    totalCarbs += entry.totalCarbs || 0
    totalFats += entry.totalFats || 0

    // Contar refeições por tipo
    if (entry.meals) {
      entry.meals.forEach((meal: any) => {
        if (!mealCounts[meal.mealType]) {
          mealCounts[meal.mealType] = { consumed: 0, prescribed: 0 }
        }
        mealCounts[meal.mealType].consumed++
      })
    }
  })

  const daysAnalyzed = diaryEntries.length
  const avgCalories = totalCalories / daysAnalyzed
  const avgProteins = totalProteins / daysAnalyzed
  const avgCarbs = totalCarbs / daysAnalyzed
  const avgFats = totalFats / daysAnalyzed

  // Contar refeições prescritas
  if (plan.meals) {
    plan.meals.forEach((meal: any) => {
      if (!mealCounts[meal.mealType]) {
        mealCounts[meal.mealType] = { consumed: 0, prescribed: 0 }
      }
      mealCounts[meal.mealType].prescribed++
    })
  }

  // Calcular percentuais de adesão
  const caloriesAdherence = planCalories > 0 
    ? Math.min(100, Math.round((avgCalories / planCalories) * 100))
    : 0
  const proteinsAdherence = planProteins > 0
    ? Math.min(100, Math.round((avgProteins / planProteins) * 100))
    : 0
  const carbsAdherence = planCarbs > 0
    ? Math.min(100, Math.round((avgCarbs / planCarbs) * 100))
    : 0
  const fatsAdherence = planFats > 0
    ? Math.min(100, Math.round((avgFats / planFats) * 100))
    : 0

  // Adesão geral (média dos macronutrientes)
  const overallAdherence = Math.round(
    (caloriesAdherence + proteinsAdherence + carbsAdherence + fatsAdherence) / 4
  )

  // Calcular adesão por refeição
  const mealAdherence: any = {}
  Object.keys(mealCounts).forEach((mealType) => {
    const counts = mealCounts[mealType]
    if (counts.prescribed > 0) {
      mealAdherence[mealType] = Math.min(100, Math.round((counts.consumed / counts.prescribed) * 100))
    }
  })

  // Gerar recomendações
  const recommendations: string[] = []
  if (caloriesAdherence < 70) {
    recommendations.push("Consumo calórico abaixo do prescrito. Verifique se todas as refeições estão sendo realizadas.")
  }
  if (proteinsAdherence < 70) {
    recommendations.push("Consumo de proteínas abaixo do recomendado. Considere aumentar fontes proteicas.")
  }
  if (overallAdherence < 60) {
    recommendations.push("Adesão geral ao plano está baixa. Considere revisar o plano ou oferecer mais suporte ao paciente.")
  }

  return {
    overallAdherence,
    caloriesAdherence,
    proteinsAdherence,
    carbsAdherence,
    fatsAdherence,
    mealAdherence,
    daysAnalyzed,
    planTotals: {
      calories: planCalories,
      proteins: planProteins,
      carbs: planCarbs,
      fats: planFats,
    },
    consumedAverages: {
      calories: Math.round(avgCalories),
      proteins: Math.round(avgProteins * 10) / 10,
      carbs: Math.round(avgCarbs * 10) / 10,
      fats: Math.round(avgFats * 10) / 10,
    },
    recommendations,
  }
}

