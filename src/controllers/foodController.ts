import type { Response } from "express"
import type { AuthRequest } from "../middleware/auth"
import Food from "../models/Food"
import externalFoodApiService from "../services/externalFoodApiService"

// @desc    Get all foods (with search and filters)
// @route   GET /api/foods
// @access  Private (Nutritionist or Admin)
export const getFoods = async (req: AuthRequest, res: Response) => {
  try {
    const { search, category, tag, page = 1, limit = 50 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    const query: any = { isActive: true }

    // Busca por texto (nome, variações, tags)
    if (search && typeof search === "string") {
      query.$text = { $search: search }
    }

    // Filtro por categoria
    if (category) {
      query.category = category
    }

    // Filtro por tag
    if (tag) {
      query.tags = tag
    }

    // Otimizar query: selecionar apenas campos necessários e usar lean()
    const foods = await Food.find(query)
      .select("name nameVariations category calories proteins carbs fats fiber sodium calcium iron tags isActive")
      .sort(search ? { score: { $meta: "textScore" } } : { name: 1 })
      .skip(skip)
      .limit(Number(limit))
      .lean() // Retornar objetos simples (mais rápido)

    const total = await Food.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        foods,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar alimentos:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar alimentos",
    })
  }
}

// @desc    Get food by ID
// @route   GET /api/foods/:id
// @access  Private (Nutritionist or Admin)
export const getFoodById = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    // Otimizar query: usar lean() para melhor performance
    const food = await Food.findById(id).lean()

    if (!food) {
      return res.status(404).json({
        success: false,
        message: "Alimento não encontrado",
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

// @desc    Create food
// @route   POST /api/foods
// @access  Private (Nutritionist or Admin)
export const createFood = async (req: AuthRequest, res: Response) => {
  try {
    const food = await Food.create({
      ...req.body,
      createdBy: req.user?._id,
    })

    return res.status(201).json({
      success: true,
      data: { food },
    })
  } catch (error) {
    console.error("❌ Erro ao criar alimento:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao criar alimento",
    })
  }
}

// @desc    Update food
// @route   PUT /api/foods/:id
// @access  Private (Nutritionist or Admin)
export const updateFood = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    const food = await Food.findByIdAndUpdate(id, req.body, {
      new: true,
      runValidators: true,
    })

    if (!food) {
      return res.status(404).json({
        success: false,
        message: "Alimento não encontrado",
      })
    }

    return res.status(200).json({
      success: true,
      data: { food },
    })
  } catch (error) {
    console.error("❌ Erro ao atualizar alimento:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao atualizar alimento",
    })
  }
}

// @desc    Delete food (soft delete)
// @route   DELETE /api/foods/:id
// @access  Private (Nutritionist or Admin)
export const deleteFood = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    const food = await Food.findByIdAndUpdate(
      id,
      { isActive: false },
      { new: true }
    )

    if (!food) {
      return res.status(404).json({
        success: false,
        message: "Alimento não encontrado",
      })
    }

    return res.status(200).json({
      success: true,
      message: "Alimento desativado com sucesso",
    })
  } catch (error) {
    console.error("❌ Erro ao deletar alimento:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao deletar alimento",
    })
  }
}

// @desc    Search foods in external APIs (USDA, Open Food Facts)
// @route   GET /api/foods/external/search
// @access  Private (Nutritionist or Admin)
export const searchExternalFoods = async (req: AuthRequest, res: Response) => {
  try {
    const { query } = req.query

    if (!query || typeof query !== "string") {
      return res.status(400).json({
        success: false,
        message: "Query de busca é obrigatória",
      })
    }

    const foods = await externalFoodApiService.searchMultipleSources(query)

    return res.status(200).json({
      success: true,
      data: { foods },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar alimentos externos:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar alimentos externos",
    })
  }
}

// @desc    Calculate nutrition for food quantity
// @route   POST /api/foods/:id/calculate
// @access  Private (Nutritionist or Admin)
export const calculateFoodNutrition = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { quantity, unit } = req.body

    if (!quantity || !unit) {
      return res.status(400).json({
        success: false,
        message: "Quantidade e unidade são obrigatórias",
      })
    }

    const food = await Food.findById(id)

    if (!food) {
      return res.status(404).json({
        success: false,
        message: "Alimento não encontrado",
      })
    }

    // Converter quantidade para gramas
    let quantityInGrams = quantity
    if (unit === "kg") {
      quantityInGrams = quantity * 1000
    } else if (unit === "ml" || unit === "l") {
      // Para líquidos, assumir densidade similar à água
      quantityInGrams = unit === "l" ? quantity * 1000 : quantity
    }

    const factor = quantityInGrams / 100 // Valores são por 100g

    const nutrition = {
      calories: Math.round(food.calories * factor),
      proteins: Math.round(food.proteins * factor * 10) / 10,
      carbs: Math.round(food.carbs * factor * 10) / 10,
      fats: Math.round(food.fats * factor * 10) / 10,
      fiber: food.fiber ? Math.round(food.fiber * factor * 10) / 10 : undefined,
      sodium: food.sodium ? Math.round(food.sodium * factor * 10) / 10 : undefined,
    }

    return res.status(200).json({
      success: true,
      data: { nutrition, food: food.name },
    })
  } catch (error) {
    console.error("❌ Erro ao calcular valores nutricionais:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao calcular valores nutricionais",
    })
  }
}

