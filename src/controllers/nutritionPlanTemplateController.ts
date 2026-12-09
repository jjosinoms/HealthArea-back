import type { Response } from "express"
import type { AuthRequest } from "../middleware/auth"
import NutritionPlanTemplate from "../models/NutritionPlanTemplate"
import Patient from "../models/Patient"
import memoryCache from "../utils/cache"

// @desc    Get all templates (with filters)
// @route   GET /api/nutrition-plan-templates
// @access  Private (Nutritionist or Admin)
export const getTemplates = async (req: AuthRequest, res: Response) => {
  try {
    const {
      search,
      objective,
      restrictions,
      tag,
      isPublic,
      page = 1,
      limit = 20,
    } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    const query: any = { isActive: true }

    // Busca por texto
    if (search && typeof search === "string") {
      query.$text = { $search: search }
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

    // Filtro por público/privado
    if (isPublic !== undefined) {
      query.isPublic = isPublic === "true"
    } else {
      // Por padrão, mostrar públicos + do próprio nutricionista
      query.$or = [
        { isPublic: true },
        { createdBy: req.user?._id },
      ]
    }

    // Cache key baseado nos parâmetros da query
    const cacheKey = `templates:${JSON.stringify(query)}:${page}:${limit}`
    const cached = memoryCache.get<any>(cacheKey)
    
    if (cached) {
      return res.status(200).json({
        success: true,
        data: cached,
        cached: true,
      })
    }

    // Otimizar query: selecionar apenas campos necessários
    const templates = await NutritionPlanTemplate.find(query)
      .select("name description patientProfiles meals totalCalories totalProteins totalCarbs totalFats duration tags isPublic createdBy createdAt")
      .populate("createdBy", "name")
      .sort(search ? { score: { $meta: "textScore" } } : { name: 1 })
      .skip(skip)
      .limit(Number(limit))
      .lean() // Retornar objetos simples (mais rápido que documentos Mongoose)

    const total = await NutritionPlanTemplate.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        templates,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar templates:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar templates",
    })
  }
}

// @desc    Get templates by patient profile
// @route   GET /api/nutrition-plan-templates/by-patient/:patientId
// @access  Private (Nutritionist or Admin)
export const getTemplatesByPatient = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId } = req.params
    const { page = 1, limit = 20 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Buscar dados do paciente
    const patient = await Patient.findById(patientId)
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Paciente não encontrado",
      })
    }

    // Buscar avaliação nutricional mais recente
    const NutritionAssessment = (await import("../models/NutritionAssessment")).default
    const assessment = await NutritionAssessment.findOne({
      patientId: patientId,
    }).sort({ date: -1 })

    // Construir query baseado no perfil
    // SEMPRE mostrar TODOS os templates públicos, independente do perfil do paciente
    // O nutricionista pode escolher o template mais adequado
    const query: any = {
      isActive: true,
      $or: [
        { isPublic: true }, // Todos os templates públicos aparecem
        { createdBy: req.user?._id }, // Templates privados do próprio nutricionista
      ],
    }

    // Não filtrar por restrições ou objetivos
    // Mostrar todos os templates públicos para o nutricionista escolher
    // A filtragem pode ser feita no frontend se necessário

    // Cache para templates por paciente
    const cacheKey = `templates:patient:${patientId}:${page}:${limit}`
    const cached = memoryCache.get<any>(cacheKey)
    
    if (cached) {
      return res.status(200).json({
        success: true,
        data: cached,
        cached: true,
      })
    }

    // Otimizar query: selecionar apenas campos necessários
    const templates = await NutritionPlanTemplate.find(query)
      .select("name description patientProfiles meals totalCalories totalProteins totalCarbs totalFats duration tags isPublic createdBy createdAt")
      .populate("createdBy", "name")
      .sort({ name: 1 })
      .skip(skip)
      .limit(Number(limit))
      .lean() // Retornar objetos simples (mais rápido)

    const total = await NutritionPlanTemplate.countDocuments(query)

    const responseData = {
      templates,
      pagination: {
        current: Number(page),
        pages: Math.ceil(total / Number(limit)),
        total,
      },
    }

    // Cache por 5 minutos (dados podem mudar com novas avaliações)
    memoryCache.set(cacheKey, responseData, 5 * 60 * 1000)

    return res.status(200).json({
      success: true,
      data: responseData,
    })
  } catch (error) {
    console.error("❌ Erro ao buscar templates por paciente:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar templates por paciente",
    })
  }
}

// @desc    Get template by ID
// @route   GET /api/nutrition-plan-templates/:id
// @access  Private (Nutritionist or Admin)
export const getTemplateById = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    const template = await NutritionPlanTemplate.findById(id)
      .populate("createdBy", "name")

    if (!template) {
      return res.status(404).json({
        success: false,
        message: "Template não encontrado",
      })
    }

    return res.status(200).json({
      success: true,
      data: { template },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar template:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar template",
    })
  }
}

// @desc    Create template
// @route   POST /api/nutrition-plan-templates
// @access  Private (Nutritionist or Admin)
export const createTemplate = async (req: AuthRequest, res: Response) => {
  try {
    const template = await NutritionPlanTemplate.create({
      ...req.body,
      createdBy: req.user?._id,
    })

    await template.populate("createdBy", "name")

    return res.status(201).json({
      success: true,
      data: { template },
    })
  } catch (error) {
    console.error("❌ Erro ao criar template:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao criar template",
    })
  }
}

// @desc    Update template
// @route   PUT /api/nutrition-plan-templates/:id
// @access  Private (Nutritionist or Admin)
export const updateTemplate = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    // Verificar se o template pertence ao nutricionista ou é público
    const template = await NutritionPlanTemplate.findById(id)
    if (!template) {
      return res.status(404).json({
        success: false,
        message: "Template não encontrado",
      })
    }

    // Só pode editar se for o criador
    if (template.createdBy?.toString() !== req.user?._id?.toString()) {
      return res.status(403).json({
        success: false,
        message: "Você não tem permissão para editar este template",
      })
    }

    const updatedTemplate = await NutritionPlanTemplate.findByIdAndUpdate(
      id,
      req.body,
      { new: true, runValidators: true }
    ).populate("createdBy", "name")

    return res.status(200).json({
      success: true,
      data: { template: updatedTemplate },
    })
  } catch (error) {
    console.error("❌ Erro ao atualizar template:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao atualizar template",
    })
  }
}

// @desc    Delete template (soft delete)
// @route   DELETE /api/nutrition-plan-templates/:id
// @access  Private (Nutritionist or Admin)
export const deleteTemplate = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    const template = await NutritionPlanTemplate.findByIdAndUpdate(
      id,
      { isActive: false },
      { new: true }
    )

    if (!template) {
      return res.status(404).json({
        success: false,
        message: "Template não encontrado",
      })
    }

    return res.status(200).json({
      success: true,
      message: "Template desativado com sucesso",
    })
  } catch (error) {
    console.error("❌ Erro ao deletar template:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao deletar template",
    })
  }
}

