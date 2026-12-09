import type { Response } from "express"
import type { AuthRequest } from "../middleware/auth"
import NutritionPlan from "../models/NutritionPlan"
import BodyMeasurement from "../models/BodyMeasurement"
import NutritionAssessment from "../models/NutritionAssessment"
import Patient from "../models/Patient"
import dietCalculationService, { type PatientData } from "../services/dietCalculationService"

// @desc    Get all nutrition plans
// @route   GET /api/nutritionists/plans
// @access  Private (Nutritionist or Admin)
export const getNutritionPlans = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId, status, page = 1, limit = 20 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Admins should only see their own nutrition plans (privacy/LGPD compliance)
    const query: any = { nutritionistId: req.user?._id }
    if (patientId) query.patientId = patientId
    if (status) query.status = status

    // Otimizar query: selecionar apenas campos necessários e usar lean()
    const plans = await NutritionPlan.find(query)
      .select("patientId nutritionistId planName objective startDate endDate status meals totalCalories totalProteins totalCarbs totalFats createdAt")
      .populate("patientId", "name")
      .sort({ startDate: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean() // Retornar objetos simples (mais rápido)

    const total = await NutritionPlan.countDocuments(query)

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
    console.error("❌ Erro ao buscar planos nutricionais:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar planos nutricionais",
    })
  }
}

// @desc    Create nutrition plan
// @route   POST /api/nutritionists/plans
// @access  Private (Nutritionist)
export const createNutritionPlan = async (req: AuthRequest, res: Response) => {
  try {
    const plan = await NutritionPlan.create({
      ...req.body,
      nutritionistId: req.user?._id,
    })

    return res.status(201).json({
      success: true,
      data: { plan },
    })
  } catch (error) {
    console.error("❌ Erro ao criar plano nutricional:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao criar plano nutricional",
    })
  }
}

// @desc    Update nutrition plan
// @route   PUT /api/nutritionists/plans/:id
// @access  Private (Nutritionist)
export const updateNutritionPlan = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    
    // Verificar se o plano existe e pertence ao nutricionista
    const plan = await NutritionPlan.findOne({
      _id: id,
      nutritionistId: req.user?._id,
    })

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Plano nutricional não encontrado",
      })
    }

    // Atualizar o plano
    const updatedPlan = await NutritionPlan.findByIdAndUpdate(
      id,
      req.body,
      { new: true, runValidators: true }
    ).populate("patientId", "name")

    return res.status(200).json({
      success: true,
      data: { plan: updatedPlan },
    })
  } catch (error) {
    console.error("❌ Erro ao atualizar plano nutricional:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao atualizar plano nutricional",
    })
  }
}

// @desc    Delete nutrition plan
// @route   DELETE /api/nutritionists/plans/:id
// @access  Private (Nutritionist)
export const deleteNutritionPlan = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    
    // Verificar se o plano existe e pertence ao nutricionista
    const plan = await NutritionPlan.findOne({
      _id: id,
      nutritionistId: req.user?._id,
    })

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Plano nutricional não encontrado",
      })
    }

    // Excluir o plano
    await NutritionPlan.findByIdAndDelete(id)

    return res.status(200).json({
      success: true,
      message: "Plano nutricional excluído com sucesso",
    })
  } catch (error) {
    console.error("❌ Erro ao excluir plano nutricional:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao excluir plano nutricional",
    })
  }
}

// @desc    Get body measurements
// @route   GET /api/nutritionists/measurements
// @access  Private (Nutritionist or Admin)
export const getBodyMeasurements = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId, page = 1, limit = 20 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Admins should only see their own measurements (privacy/LGPD compliance)
    const query: any = { nutritionistId: req.user?._id }
    if (patientId) query.patientId = patientId

    // Otimizar query: selecionar apenas campos necessários e usar lean()
    const measurements = await BodyMeasurement.find(query)
      .select("patientId nutritionistId date weight height bmi waist hip waistHipRatio bodyFat muscleMass visceralFat boneMass waterPercentage observations createdAt")
      .populate("patientId", "name")
      .sort({ date: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean() // Retornar objetos simples (mais rápido)

    const total = await BodyMeasurement.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        measurements,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar medidas:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar medidas",
    })
  }
}

// @desc    Create body measurement
// @route   POST /api/nutritionists/measurements
// @access  Private (Nutritionist)
export const createBodyMeasurement = async (req: AuthRequest, res: Response) => {
  try {
    const measurement = await BodyMeasurement.create({
      ...req.body,
      nutritionistId: req.user?._id,
    })

    return res.status(201).json({
      success: true,
      data: { measurement },
    })
  } catch (error) {
    console.error("❌ Erro ao criar medida:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao criar medida",
    })
  }
}

// @desc    Update body measurement
// @route   PUT /api/nutritionists/measurements/:id
// @access  Private (Nutritionist)
export const updateBodyMeasurement = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    
    // Verificar se a medida existe e pertence ao nutricionista
    const measurement = await BodyMeasurement.findOne({
      _id: id,
      nutritionistId: req.user?._id,
    })

    if (!measurement) {
      return res.status(404).json({
        success: false,
        message: "Medida corporal não encontrada",
      })
    }

    // Atualizar a medida
    const updatedMeasurement = await BodyMeasurement.findByIdAndUpdate(
      id,
      req.body,
      { new: true, runValidators: true }
    ).populate("patientId", "name")

    return res.status(200).json({
      success: true,
      data: { measurement: updatedMeasurement },
    })
  } catch (error) {
    console.error("❌ Erro ao atualizar medida:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao atualizar medida",
    })
  }
}

// @desc    Get nutrition assessments
// @route   GET /api/nutritionists/assessments
// @access  Private (Nutritionist or Admin)
export const getNutritionAssessments = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId, page = 1, limit = 20 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Admins should only see their own assessments (privacy/LGPD compliance)
    const query: any = { nutritionistId: req.user?._id }
    if (patientId) query.patientId = patientId

    // Otimizar query: selecionar apenas campos necessários e usar lean()
    const assessments = await NutritionAssessment.find(query)
      .select("patientId nutritionistId date eatingHabits mealFrequency waterIntake foodAllergies foodIntolerances medicalHistory medications supplements goals activityLevel nutritionalDiagnosis dietaryRequirements recommendations observations createdAt")
      .populate("patientId", "name")
      .sort({ date: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean() // Retornar objetos simples (mais rápido)

    const total = await NutritionAssessment.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        assessments,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar avaliações:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar avaliações",
    })
  }
}

// @desc    Create nutrition assessment
// @route   POST /api/nutritionists/assessments
// @access  Private (Nutritionist)
export const createNutritionAssessment = async (req: AuthRequest, res: Response) => {
  try {
    const assessment = await NutritionAssessment.create({
      ...req.body,
      nutritionistId: req.user?._id,
    })

    return res.status(201).json({
      success: true,
      data: { assessment },
    })
  } catch (error) {
    console.error("❌ Erro ao criar avaliação:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao criar avaliação",
    })
  }
}

// @desc    Calculate nutritional needs
// @route   POST /api/nutritionists/calculate-needs
// @access  Private (Nutritionist)
export const calculateNutritionalNeeds = async (req: AuthRequest, res: Response) => {
  try {
    const patientData: PatientData = req.body

    // Validações básicas
    if (!patientData.weight || !patientData.height || !patientData.activityLevel) {
      return res.status(400).json({
        success: false,
        message: "Peso, altura e nível de atividade são obrigatórios",
      })
    }

    const needs = dietCalculationService.calculateNutritionalNeeds(patientData)

    return res.status(200).json({
      success: true,
      data: { needs },
    })
  } catch (error) {
    console.error("❌ Erro ao calcular necessidades nutricionais:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao calcular necessidades nutricionais",
    })
  }
}

// @desc    Search food in database
// @route   GET /api/nutritionists/search-food
// @access  Private (Nutritionist)
export const searchFood = async (req: AuthRequest, res: Response) => {
  try {
    const { name } = req.query

    if (!name || typeof name !== "string") {
      return res.status(400).json({
        success: false,
        message: "Nome do alimento é obrigatório",
      })
    }

    const food = dietCalculationService.searchFood(name)

    if (!food) {
      return res.status(404).json({
        success: false,
        message: "Alimento não encontrado na base de dados",
      })
    }

    return res.status(200).json({
      success: true,
      data: { food },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar alimento:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar alimento",
    })
  }
}

// @desc    Calculate food nutrition
// @route   POST /api/nutritionists/calculate-food-nutrition
// @access  Private (Nutritionist)
export const calculateFoodNutrition = async (req: AuthRequest, res: Response) => {
  try {
    const { foodName, quantity, unit } = req.body

    if (!foodName || !quantity || !unit) {
      return res.status(400).json({
        success: false,
        message: "Nome do alimento, quantidade e unidade são obrigatórios",
      })
    }

    const nutrition = dietCalculationService.calculateFoodNutrition(
      foodName,
      Number(quantity),
      unit
    )

    if (!nutrition) {
      return res.status(404).json({
        success: false,
        message: "Alimento não encontrado na base de dados",
      })
    }

    return res.status(200).json({
      success: true,
      data: { nutrition },
    })
  } catch (error) {
    console.error("❌ Erro ao calcular valores nutricionais:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao calcular valores nutricionais",
    })
  }
}

