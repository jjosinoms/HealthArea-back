import type { Response } from "express"
import type { AuthRequest } from "../middleware/auth"
import Recipe from "../models/Recipe"
import Patient from "../models/Patient"

// @desc    Get all recipes (with filters)
// @route   GET /api/recipes
// @access  Private (Nutritionist or Admin)
export const getRecipes = async (req: AuthRequest, res: Response) => {
  try {
    const {
      search,
      category,
      objective,
      restrictions,
      tag,
      page = 1,
      limit = 20,
    } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    const query: any = { isActive: true }

    // Busca por texto
    if (search && typeof search === "string") {
      query.$text = { $search: search }
    }

    // Filtro por categoria
    if (category) {
      query.category = category
    }

    // Filtro por objetivo
    if (objective) {
      query["patientProfiles.objective"] = objective
    }

    // Filtro por restrições
    if (restrictions) {
      const restrictionArray = Array.isArray(restrictions)
        ? restrictions
        : [restrictions]
      query["patientProfiles.restrictions"] = { $in: restrictionArray }
    }

    // Filtro por tag
    if (tag) {
      query.tags = tag
    }

    // Otimizar query: selecionar apenas campos necessários e usar lean()
    const recipes = await Recipe.find(query)
      .select("name description category patientProfiles ingredients instructions servings totalCalories totalProteins totalCarbs totalFats caloriesPerServing proteinsPerServing carbsPerServing fatsPerServing tags isActive createdBy")
      .populate("ingredients.foodId", "name calories proteins carbs fats")
      .populate("createdBy", "name")
      .sort(search ? { score: { $meta: "textScore" } } : { name: 1 })
      .skip(skip)
      .limit(Number(limit))
      .lean() // Retornar objetos simples (mais rápido)

    const total = await Recipe.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        recipes,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar receitas:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar receitas",
    })
  }
}

// @desc    Get recipes by patient profile
// @route   GET /api/recipes/by-patient/:patientId
// @access  Private (Nutritionist or Admin)
export const getRecipesByPatient = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId } = req.params
    const { category, page = 1, limit = 20 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Buscar dados do paciente
    const patient = await Patient.findById(patientId)
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Paciente não encontrado",
      })
    }

    // Buscar avaliação nutricional mais recente do paciente
    const NutritionAssessment = (await import("../models/NutritionAssessment")).default
    const assessment = await NutritionAssessment.findOne({
      patientId: patientId,
    })
      .sort({ date: -1 })

    // Construir query baseado no perfil do paciente
    const query: any = { isActive: true }

    if (category) {
      query.category = category
    }

    // Filtrar receitas compatíveis com o perfil
    if (assessment) {
      const restrictions: string[] = []
      
      // Adicionar restrições baseadas em alergias e intolerâncias
      if (assessment.foodAllergies) {
        restrictions.push(...assessment.foodAllergies.map((a: string) => a.toLowerCase()))
      }
      if (assessment.foodIntolerances) {
        restrictions.push(...assessment.foodIntolerances.map((i: string) => i.toLowerCase()))
      }

      // Se houver restrições, filtrar receitas
      if (restrictions.length > 0) {
        query["patientProfiles.restrictions"] = {
          $not: { $in: restrictions },
        }
      }

      // Filtrar por objetivo se houver
      if (assessment.goals) {
        const goalLower = assessment.goals.toLowerCase()
        if (goalLower.includes("perda") || goalLower.includes("emagrec")) {
          query["patientProfiles.objective"] = "weight_loss"
        } else if (goalLower.includes("ganho") || goalLower.includes("aumento")) {
          query["patientProfiles.objective"] = "weight_gain"
        } else if (goalLower.includes("massa") || goalLower.includes("muscul")) {
          query["patientProfiles.objective"] = "muscle_gain"
        }
      }
    }

    // Otimizar query: selecionar apenas campos necessários e usar lean()
    const recipes = await Recipe.find(query)
      .select("name description category patientProfiles ingredients instructions servings totalCalories totalProteins totalCarbs totalFats caloriesPerServing proteinsPerServing carbsPerServing fatsPerServing tags isActive createdBy")
      .populate("ingredients.foodId", "name calories proteins carbs fats")
      .populate("createdBy", "name")
      .sort({ name: 1 })
      .skip(skip)
      .limit(Number(limit))
      .lean() // Retornar objetos simples (mais rápido)

    const total = await Recipe.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        recipes,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar receitas por paciente:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar receitas por paciente",
    })
  }
}

// @desc    Get recipe by ID
// @route   GET /api/recipes/:id
// @access  Private (Nutritionist or Admin)
export const getRecipeById = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    // Otimizar query: usar lean() para melhor performance
    const recipe = await Recipe.findById(id)
      .populate("ingredients.foodId", "name calories proteins carbs fats fiber")
      .populate("createdBy", "name")
      .lean() // Retornar objeto simples (mais rápido)

    if (!recipe) {
      return res.status(404).json({
        success: false,
        message: "Receita não encontrada",
      })
    }

    return res.status(200).json({
      success: true,
      data: { recipe },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar receita:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar receita",
    })
  }
}

// @desc    Create recipe
// @route   POST /api/recipes
// @access  Private (Nutritionist or Admin)
export const createRecipe = async (req: AuthRequest, res: Response) => {
  try {
    const recipe = await Recipe.create({
      ...req.body,
      createdBy: req.user?._id,
    })

    await recipe.populate("ingredients.foodId")
    await recipe.populate("createdBy", "name")

    return res.status(201).json({
      success: true,
      data: { recipe },
    })
  } catch (error) {
    console.error("❌ Erro ao criar receita:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao criar receita",
    })
  }
}

// @desc    Update recipe
// @route   PUT /api/recipes/:id
// @access  Private (Nutritionist or Admin)
export const updateRecipe = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    const recipe = await Recipe.findByIdAndUpdate(id, req.body, {
      new: true,
      runValidators: true,
    })
      .populate("ingredients.foodId")
      .populate("createdBy", "name")

    if (!recipe) {
      return res.status(404).json({
        success: false,
        message: "Receita não encontrada",
      })
    }

    return res.status(200).json({
      success: true,
      data: { recipe },
    })
  } catch (error) {
    console.error("❌ Erro ao atualizar receita:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao atualizar receita",
    })
  }
}

// @desc    Delete recipe (soft delete)
// @route   DELETE /api/recipes/:id
// @access  Private (Nutritionist or Admin)
export const deleteRecipe = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    const recipe = await Recipe.findByIdAndUpdate(
      id,
      { isActive: false },
      { new: true }
    )

    if (!recipe) {
      return res.status(404).json({
        success: false,
        message: "Receita não encontrada",
      })
    }

    return res.status(200).json({
      success: true,
      message: "Receita desativada com sucesso",
    })
  } catch (error) {
    console.error("❌ Erro ao deletar receita:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao deletar receita",
    })
  }
}

