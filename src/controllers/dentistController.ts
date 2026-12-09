import type { Response } from "express"
import type { AuthRequest } from "../middleware/auth"
import DentalRecord from "../models/DentalRecord"
import DentalTreatment from "../models/DentalTreatment"
import DentalMaterial from "../models/DentalMaterial"
import MaterialUsageLog from "../models/MaterialUsageLog"
import Patient from "../models/Patient"
import Finance from "../models/Finance"

// @desc    Get dental records
// @route   GET /api/dentists/records
// @access  Private (Dentist or Admin)
export const getDentalRecords = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId, page = 1, limit = 20 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Admins should only see their own dental records (privacy/LGPD compliance)
    const query: any = { dentistId: req.user?._id }
    if (patientId) query.patientId = patientId

    const records = await DentalRecord.find(query)
      .populate("patientId", "name")
      .sort({ date: -1 })
      .skip(skip)
      .limit(Number(limit))

    const total = await DentalRecord.countDocuments(query)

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
    console.error("❌ Erro ao buscar prontuários odontológicos:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar prontuários odontológicos",
    })
  }
}

// @desc    Create dental record
// @route   POST /api/dentists/records
// @access  Private (Dentist)
export const createDentalRecord = async (req: AuthRequest, res: Response) => {
  try {
    const record = await DentalRecord.create({
      ...req.body,
      dentistId: req.user?._id,
    })

    return res.status(201).json({
      success: true,
      data: { record },
    })
  } catch (error) {
    console.error("❌ Erro ao criar prontuário odontológico:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao criar prontuário odontológico",
    })
  }
}

// @desc    Get dental treatments
// @route   GET /api/dentists/treatments
// @access  Private (Dentist or Admin)
export const getDentalTreatments = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId, status, page = 1, limit = 20 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Admins should only see their own treatments (privacy/LGPD compliance)
    const query: any = { dentistId: req.user?._id }
    if (patientId) query.patientId = patientId
    if (status) query.status = status

    const treatments = await DentalTreatment.find(query)
      .populate("patientId", "name")
      .populate("dentalRecordId")
      .sort({ startDate: -1 })
      .skip(skip)
      .limit(Number(limit))

    const total = await DentalTreatment.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        treatments,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar tratamentos:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar tratamentos",
    })
  }
}

// @desc    Update dental treatment
// @route   PUT /api/dentists/treatments/:id
// @access  Private (Dentist)
export const updateDentalTreatment = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    // Buscar tratamento existente
    const existingTreatment = await DentalTreatment.findOne({
      _id: id,
      dentistId: req.user?._id,
    })

    if (!existingTreatment) {
      return res.status(404).json({
        success: false,
        message: "Tratamento não encontrado",
      })
    }

    // Processar novos materiais se houver sessões com materiais
    if (req.body.sessions && Array.isArray(req.body.sessions)) {
      let totalMaterialCost = 0
      const materialUpdates: Array<{ materialId: string; quantity: number; name: string }> = []

      for (const session of req.body.sessions) {
        if (session.materials && Array.isArray(session.materials)) {
          for (const materialUsage of session.materials) {
            const material = await DentalMaterial.findOne({
              _id: materialUsage.materialId,
              dentistId: req.user?._id,
            })

            if (material) {
              // Verificar estoque disponível
              if (material.currentStock < materialUsage.quantity) {
                return res.status(400).json({
                  success: false,
                  message: `Estoque insuficiente de ${material.name}. Disponível: ${material.currentStock} ${material.unit}, necessário: ${materialUsage.quantity} ${materialUsage.unit}`,
                })
              }

              // Subtrair do estoque
              material.currentStock -= materialUsage.quantity
              await material.save()

              // Calcular custo do material
              if (material.costPrice) {
                totalMaterialCost += material.costPrice * materialUsage.quantity
              }

              materialUpdates.push({
                materialId: String(material._id),
                quantity: materialUsage.quantity,
                name: material.name
              })
            }
          }
        }
      }

      // Criar despesa financeira com o custo total dos materiais usados
      if (totalMaterialCost > 0) {
        try {
          const patient = await Patient.findById(existingTreatment.patientId)
          const patientName = patient ? patient.name : 'Não informado'

          await Finance.create({
            description: `Materiais usados no tratamento: ${req.body.treatmentName || existingTreatment.treatmentName}`,
            value: totalMaterialCost,
            tipo: "despesa",
            status: "pago",
            date: req.body.startDate || existingTreatment.startDate || new Date(),
            category: "materiais_dentista",
            client: existingTreatment.patientId,
            userId: req.user?._id,
            observacoes: `Tratamento: ${req.body.treatmentName || existingTreatment.treatmentName} | Paciente: ${patientName} | Materiais: ${materialUpdates.map(m => `${m.quantity}x ${m.name}`).join(', ')}`
          })
          console.log(`✅ Despesa financeira criada automaticamente para materiais do tratamento atualizado`)
        } catch (financeError) {
          console.error("⚠️ Erro ao criar despesa financeira (tratamento atualizado mesmo assim):", financeError)
          // Não falha a atualização do tratamento se houver erro na criação da despesa
        }
      }
    }

    // Atualizar tratamento
    const treatment = await DentalTreatment.findByIdAndUpdate(
      id,
      req.body,
      { new: true, runValidators: true }
    )
      .populate("patientId", "name")
      .populate("dentalRecordId")

    return res.status(200).json({
      success: true,
      data: { treatment },
    })
  } catch (error) {
    console.error("❌ Erro ao atualizar tratamento:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao atualizar tratamento",
    })
  }
}

// @desc    Create dental treatment
// @route   POST /api/dentists/treatments
// @access  Private (Dentist)
export const createDentalTreatment = async (req: AuthRequest, res: Response) => {
  try {
    const treatment = await DentalTreatment.create({
      ...req.body,
      dentistId: req.user?._id,
    })

    // Processar materiais usados nas sessões e atualizar estoque
    if (treatment.sessions && Array.isArray(treatment.sessions)) {
      let totalMaterialCost = 0
      const materialUpdates: Array<{ materialId: string; quantity: number; name: string }> = []

      for (const session of treatment.sessions) {
        if (session.materials && Array.isArray(session.materials)) {
          for (const materialUsage of session.materials) {
            const material = await DentalMaterial.findOne({
              _id: materialUsage.materialId,
              dentistId: req.user?._id,
            })

            if (material) {
              // Verificar estoque disponível
              if (material.currentStock < materialUsage.quantity) {
                return res.status(400).json({
                  success: false,
                  message: `Estoque insuficiente de ${material.name}. Disponível: ${material.currentStock} ${material.unit}, necessário: ${materialUsage.quantity} ${materialUsage.unit}`,
                })
              }

              // Subtrair do estoque
              material.currentStock -= materialUsage.quantity
              await material.save()

              // Calcular custo do material
              if (material.costPrice) {
                totalMaterialCost += material.costPrice * materialUsage.quantity
              }

              materialUpdates.push({
                materialId: String(material._id),
                quantity: materialUsage.quantity,
                name: material.name
              })
            }
          }
        }
      }

      // Criar despesa financeira com o custo total dos materiais usados
      if (totalMaterialCost > 0) {
        try {
          const patient = await Patient.findById(treatment.patientId)
          const patientName = patient ? patient.name : 'Não informado'

          await Finance.create({
            description: `Materiais usados no tratamento: ${treatment.treatmentName}`,
            value: totalMaterialCost,
            tipo: "despesa",
            status: "pago",
            date: treatment.startDate || new Date(),
            category: "materiais_dentista",
            client: treatment.patientId,
            userId: req.user?._id,
            observacoes: `Tratamento: ${treatment.treatmentName} | Paciente: ${patientName} | Materiais: ${materialUpdates.map(m => `${m.quantity}x ${m.name}`).join(', ')}`
          })
          console.log(`✅ Despesa financeira criada automaticamente para materiais do tratamento ${treatment.treatmentName}`)
        } catch (financeError) {
          console.error("⚠️ Erro ao criar despesa financeira (tratamento criado mesmo assim):", financeError)
          // Não falha a criação do tratamento se houver erro na criação da despesa
        }
      }
    }

    return res.status(201).json({
      success: true,
      data: { treatment },
    })
  } catch (error) {
    console.error("❌ Erro ao criar tratamento:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao criar tratamento",
    })
  }
}

// @desc    Get dental materials
// @route   GET /api/dentists/materials
// @access  Private (Dentist or Admin)
export const getDentalMaterials = async (req: AuthRequest, res: Response) => {
  try {
    const { status, category, page = 1, limit = 20 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Todos os usuários (admin, dentista, etc) só veem seus próprios materiais
    const query: any = { dentistId: req.user?._id }
    if (status) query.status = status
    if (category) query.category = category

    console.log('🔍 getDentalMaterials - User ID:', req.user?._id)
    console.log('🔍 getDentalMaterials - Query:', JSON.stringify(query))

    const materials = await DentalMaterial.find(query)
      .sort({ name: 1 })
      .skip(skip)
      .limit(Number(limit))

    console.log('📦 getDentalMaterials - Materiais encontrados:', materials.length)

    const total = await DentalMaterial.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        materials,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar materiais:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar materiais",
    })
  }
}

// @desc    Create dental material
// @route   POST /api/dentists/materials
// @access  Private (Dentist)
export const createDentalMaterial = async (req: AuthRequest, res: Response) => {
  try {
    const material = await DentalMaterial.create({
      ...req.body,
      dentistId: req.user?._id,
    })

    // Se material foi criado com estoque inicial e preço de custo, criar despesa financeira
    if (material.currentStock > 0 && material.costPrice && material.costPrice > 0) {
      const totalCost = material.currentStock * material.costPrice
      
      try {
        await Finance.create({
          description: `Compra de ${material.name} - ${material.currentStock} ${material.unit}`,
          value: totalCost,
          tipo: "despesa",
          status: "pago",
          date: new Date(),
          category: "materiais_dentista",
          userId: req.user?._id,
          observacoes: `Material: ${material.name} | Fornecedor: ${material.supplier || 'Não informado'} | Lote: ${material.batch || 'N/A'}`
        })
        console.log(`✅ Despesa financeira criada automaticamente para compra de ${material.name}`)
      } catch (financeError) {
        console.error("⚠️ Erro ao criar despesa financeira (material criado mesmo assim):", financeError)
        // Não falha a criação do material se houver erro na criação da despesa
      }
    }

    return res.status(201).json({
      success: true,
      data: { material },
    })
  } catch (error) {
    console.error("❌ Erro ao criar material:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao criar material",
    })
  }
}

// @desc    Update dental material
// @route   PUT /api/dentists/materials/:id
// @access  Private (Dentist)
export const updateDentalMaterial = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    const material = await DentalMaterial.findOne({
      _id: id,
      dentistId: req.user?._id,
    })

    if (!material) {
      return res.status(404).json({
        success: false,
        message: "Material não encontrado",
      })
    }

    // Atualizar campos permitidos
    const allowedFields = [
      'name',
      'description',
      'category',
      'unit',
      'minStock',
      'maxStock',
      'costPrice',
      'salePrice',
      'supplier',
      'batch',
      'expirationDate',
      'location',
      'status'
    ]

    const updateData: any = {}
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field]
      }
    })

    // Atualizar material
    const updatedMaterial = await DentalMaterial.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    )

    return res.status(200).json({
      success: true,
      data: { material: updatedMaterial },
    })
  } catch (error) {
    console.error("❌ Erro ao atualizar material:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao atualizar material",
    })
  }
}

// @desc    Update dental material stock
// @route   PUT /api/dentists/materials/:id/stock
// @access  Private (Dentist)
export const updateMaterialStock = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { quantity, operation, createFinanceRecord = true } = req.body // operation: 'add' | 'subtract' | 'set'

    const material = await DentalMaterial.findOne({
      _id: id,
      dentistId: req.user?._id,
    })

    if (!material) {
      return res.status(404).json({
        success: false,
        message: "Material não encontrado",
      })
    }

    const previousStock = material.currentStock

    if (operation === "add") {
      material.currentStock += quantity
      
      // Se adicionando estoque com preço de custo, criar despesa financeira
      if (createFinanceRecord && material.costPrice && material.costPrice > 0) {
        const totalCost = quantity * material.costPrice
        
        try {
          await Finance.create({
            description: `Compra de ${material.name} - ${quantity} ${material.unit}`,
            value: totalCost,
            tipo: "despesa",
            status: "pago",
            date: new Date(),
            category: "materiais_dentista",
            userId: req.user?._id,
            observacoes: `Material: ${material.name} | Fornecedor: ${material.supplier || 'Não informado'} | Lote: ${material.batch || 'N/A'}`
          })
          console.log(`✅ Despesa financeira criada automaticamente para compra de ${quantity} ${material.unit} de ${material.name}`)
        } catch (financeError) {
          console.error("⚠️ Erro ao criar despesa financeira (estoque atualizado mesmo assim):", financeError)
          // Não falha a atualização do estoque se houver erro na criação da despesa
        }
      }
    } else if (operation === "subtract") {
      if (material.currentStock < quantity) {
        return res.status(400).json({
          success: false,
          message: `Estoque insuficiente. Disponível: ${material.currentStock} ${material.unit}`,
        })
      }
      material.currentStock = Math.max(0, material.currentStock - quantity)
    } else if (operation === "set") {
      material.currentStock = quantity
    }

    await material.save()

    return res.status(200).json({
      success: true,
      data: { 
        material,
        previousStock,
        newStock: material.currentStock
      },
    })
  } catch (error) {
    console.error("❌ Erro ao atualizar estoque:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao atualizar estoque",
    })
  }
}

// @desc    Sync existing materials and treatments with finances
// @route   POST /api/dentists/materials/sync-finances
// @access  Private (Dentist)
export const syncMaterialsWithFinances = async (req: AuthRequest, res: Response) => {
  try {
    const dentistId = req.user?._id
    let stats = {
      materialsProcessed: 0,
      materialsCreated: 0,
      treatmentsProcessed: 0,
      treatmentsCreated: 0,
      errors: [] as string[]
    }

    // 1. Sincronizar materiais existentes
    try {
      const materials = await DentalMaterial.find({ dentistId })
      
      for (const material of materials) {
        // Verificar se já existe despesa financeira para este material
        const existingFinance = await Finance.findOne({
          userId: dentistId,
          category: "materiais_dentista",
          description: { $regex: material.name, $options: 'i' },
          tipo: "despesa"
        })

        // Se material tem estoque e preço de custo, mas não tem despesa financeira
        if (material.currentStock > 0 && material.costPrice && material.costPrice > 0 && !existingFinance) {
          const totalCost = material.currentStock * material.costPrice
          
          try {
            await Finance.create({
              description: `Compra de ${material.name} - ${material.currentStock} ${material.unit} (sincronizado)`,
              value: totalCost,
              tipo: "despesa",
              status: "pago",
              date: material.createdAt || new Date(),
              category: "materiais_dentista",
              userId: dentistId,
              observacoes: `Material: ${material.name} | Fornecedor: ${material.supplier || 'Não informado'} | Lote: ${material.batch || 'N/A'} | Sincronização automática de dados existentes`
            })
            stats.materialsCreated++
            console.log(`✅ Despesa financeira criada para material existente: ${material.name}`)
          } catch (error) {
            stats.errors.push(`Erro ao criar despesa para material ${material.name}: ${error}`)
          }
        }
        stats.materialsProcessed++
      }
    } catch (error) {
      stats.errors.push(`Erro ao processar materiais: ${error}`)
    }

    // 2. Sincronizar tratamentos existentes com materiais usados
    try {
      const treatments = await DentalTreatment.find({ dentistId })
        .populate("patientId", "name")
      
      for (const treatment of treatments) {
        if (treatment.sessions && Array.isArray(treatment.sessions)) {
          let totalMaterialCost = 0
          const materialUpdates: Array<{ materialId: string; quantity: number; name: string }> = []

          for (const session of treatment.sessions) {
            if (session.materials && Array.isArray(session.materials)) {
              for (const materialUsage of session.materials) {
                const material = await DentalMaterial.findOne({
                  _id: materialUsage.materialId,
                  dentistId: dentistId,
                })

                if (material && material.costPrice) {
                  totalMaterialCost += material.costPrice * materialUsage.quantity
                  materialUpdates.push({
                    materialId: String(material._id),
                    quantity: materialUsage.quantity,
                    name: material.name
                  })
                }
              }
            }
          }

          // Verificar se já existe despesa financeira para este tratamento
          if (totalMaterialCost > 0) {
            const patientName = (treatment.patientId as any)?.name || 'Não informado'
            const existingFinance = await Finance.findOne({
              userId: dentistId,
              category: "materiais_dentista",
              description: { $regex: treatment.treatmentName, $options: 'i' },
              client: treatment.patientId,
              tipo: "despesa"
            })

            if (!existingFinance) {
              try {
                await Finance.create({
                  description: `Materiais usados no tratamento: ${treatment.treatmentName} (sincronizado)`,
                  value: totalMaterialCost,
                  tipo: "despesa",
                  status: "pago",
                  date: treatment.startDate || treatment.createdAt || new Date(),
                  category: "materiais_dentista",
                  client: treatment.patientId,
                  userId: dentistId,
                  observacoes: `Tratamento: ${treatment.treatmentName} | Paciente: ${patientName} | Materiais: ${materialUpdates.map(m => `${m.quantity}x ${m.name}`).join(', ')} | Sincronização automática de dados existentes`
                })
                stats.treatmentsCreated++
                console.log(`✅ Despesa financeira criada para tratamento existente: ${treatment.treatmentName}`)
              } catch (error) {
                stats.errors.push(`Erro ao criar despesa para tratamento ${treatment.treatmentName}: ${error}`)
              }
            }
          }
        }
        stats.treatmentsProcessed++
      }
    } catch (error) {
      stats.errors.push(`Erro ao processar tratamentos: ${error}`)
    }

    return res.status(200).json({
      success: true,
      message: "Sincronização concluída",
      data: stats
    })
  } catch (error) {
    console.error("❌ Erro ao sincronizar dados com finanças:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao sincronizar dados com finanças",
      error: error instanceof Error ? error.message : String(error)
    })
  }
}

// ========== MATERIAL USAGE LOGS ==========

// @desc    Get material usage logs
// @route   GET /api/dentists/material-usage
// @access  Private (Dentist or Admin)
export const getMaterialUsageLogs = async (req: AuthRequest, res: Response) => {
  try {
    const { materialId, patientId, treatmentId, startDate, endDate, page = 1, limit = 50 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    const query: any = { dentistId: req.user?._id }
    if (materialId) query.materialId = materialId
    if (patientId) query.patientId = patientId
    if (treatmentId) query.treatmentId = treatmentId
    
    // Filter by date range
    if (startDate || endDate) {
      query.usedAt = {}
      if (startDate) query.usedAt.$gte = new Date(startDate as string)
      if (endDate) query.usedAt.$lte = new Date(endDate as string)
    }

    const logs = await MaterialUsageLog.find(query)
      .populate("materialId", "name unit category")
      .populate("patientId", "name")
      .populate("treatmentId", "treatmentName treatmentCode")
      .sort({ usedAt: -1 })
      .skip(skip)
      .limit(Number(limit))

    const total = await MaterialUsageLog.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        logs,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar logs de uso de materiais:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar logs de uso de materiais",
    })
  }
}

// @desc    Create material usage log
// @route   POST /api/dentists/material-usage
// @access  Private (Dentist)
export const createMaterialUsageLog = async (req: AuthRequest, res: Response) => {
  try {
    const { materialId, patientId, treatmentId, sessionId, quantity, observations } = req.body

    // Validations
    if (!materialId || !patientId || !quantity) {
      return res.status(400).json({
        success: false,
        message: "Material, paciente e quantidade são obrigatórios",
      })
    }

    // Get material info
    const material = await DentalMaterial.findById(materialId)
    if (!material) {
      return res.status(404).json({
        success: false,
        message: "Material não encontrado",
      })
    }

    // Check if dentist owns this material
    if (material.dentistId.toString() !== (req.user!._id as any).toString()) {
      return res.status(403).json({
        success: false,
        message: "Você não tem permissão para usar este material",
      })
    }

    // Check if there's enough stock
    if (material.currentStock < quantity) {
      return res.status(400).json({
        success: false,
        message: `Estoque insuficiente. Disponível: ${material.currentStock} ${material.unit}`,
      })
    }

    // Verify patient exists
    const patient = await Patient.findById(patientId)
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Paciente não encontrado",
      })
    }

    // If treatmentId provided, verify it exists
    if (treatmentId) {
      const treatment = await DentalTreatment.findById(treatmentId)
      if (!treatment) {
        return res.status(404).json({
          success: false,
          message: "Tratamento não encontrado",
        })
      }
    }

    // Create usage log
    const usageLog = await MaterialUsageLog.create({
      materialId,
      patientId,
      dentistId: req.user?._id,
      treatmentId: treatmentId || undefined,
      sessionId: sessionId || undefined,
      quantity,
      unit: material.unit,
      costPrice: material.costPrice,
      totalCost: material.costPrice ? material.costPrice * quantity : undefined,
      observations,
    })

    // Update material stock
    material.currentStock -= quantity
    await material.save()

    // Populate the log before returning
    const populatedLog = await MaterialUsageLog.findById(usageLog._id)
      .populate("materialId", "name unit category")
      .populate("patientId", "name")
      .populate("treatmentId", "treatmentName treatmentCode")

    return res.status(201).json({
      success: true,
      data: populatedLog,
      message: "Uso de material registrado com sucesso",
    })
  } catch (error) {
    console.error("❌ Erro ao registrar uso de material:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao registrar uso de material",
    })
  }
}

// @desc    Get material usage by patient
// @route   GET /api/dentists/material-usage/patient/:patientId
// @access  Private (Dentist or Admin)
export const getMaterialUsageByPatient = async (req: AuthRequest, res: Response) => {
  try {
    const { patientId } = req.params
    const { startDate, endDate } = req.query

    const query: any = {
      dentistId: req.user?._id,
      patientId,
    }

    if (startDate || endDate) {
      query.usedAt = {}
      if (startDate) query.usedAt.$gte = new Date(startDate as string)
      if (endDate) query.usedAt.$lte = new Date(endDate as string)
    }

    const logs = await MaterialUsageLog.find(query)
      .populate("materialId", "name unit category costPrice")
      .populate("treatmentId", "treatmentName treatmentCode")
      .sort({ usedAt: -1 })

    // Calculate totals
    const totalCost = logs.reduce((sum, log) => sum + (log.totalCost || 0), 0)
    const materialsSummary = logs.reduce((acc: any, log) => {
      const material = log.materialId as any
      const materialName = material?.name || "Não identificado"
      
      if (!acc[materialName]) {
        acc[materialName] = {
          name: materialName,
          totalQuantity: 0,
          unit: log.unit,
          totalCost: 0,
          usageCount: 0,
        }
      }
      
      acc[materialName].totalQuantity += log.quantity
      acc[materialName].totalCost += log.totalCost || 0
      acc[materialName].usageCount += 1
      
      return acc
    }, {})

    return res.status(200).json({
      success: true,
      data: {
        logs,
        summary: {
          totalCost,
          totalUsages: logs.length,
          materials: Object.values(materialsSummary),
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao buscar uso de materiais por paciente:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar uso de materiais por paciente",
    })
  }
}

// @desc    Get material usage summary
// @route   GET /api/dentists/material-usage/summary
// @access  Private (Dentist or Admin)
export const getMaterialUsageSummary = async (req: AuthRequest, res: Response) => {
  try {
    const { startDate, endDate, groupBy = 'material' } = req.query

    const matchStage: any = { dentistId: req.user?._id }

    if (startDate || endDate) {
      matchStage.usedAt = {}
      if (startDate) matchStage.usedAt.$gte = new Date(startDate as string)
      if (endDate) matchStage.usedAt.$lte = new Date(endDate as string)
    }

    let groupByField
    let lookupCollection
    let lookupField
    
    switch (groupBy) {
      case 'patient':
        groupByField = '$patientId'
        lookupCollection = 'patients'
        lookupField = 'patientId'
        break
      case 'treatment':
        groupByField = '$treatmentId'
        lookupCollection = 'dentaltreatments'
        lookupField = 'treatmentId'
        break
      default: // 'material'
        groupByField = '$materialId'
        lookupCollection = 'dentalmaterials'
        lookupField = 'materialId'
    }

    const summary = await MaterialUsageLog.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: groupByField,
          totalQuantity: { $sum: '$quantity' },
          totalCost: { $sum: '$totalCost' },
          usageCount: { $sum: 1 },
          averageCost: { $avg: '$totalCost' },
        },
      },
      {
        $lookup: {
          from: lookupCollection,
          localField: '_id',
          foreignField: '_id',
          as: 'details',
        },
      },
      {
        $unwind: { path: '$details', preserveNullAndEmptyArrays: true },
      },
      {
        $project: {
          _id: 1,
          name: groupBy === 'material' 
            ? '$details.name' 
            : groupBy === 'patient' 
            ? '$details.name' 
            : '$details.treatmentName',
          totalQuantity: 1,
          totalCost: 1,
          usageCount: 1,
          averageCost: 1,
        },
      },
      { $sort: { totalCost: -1 } },
    ])

    const overallTotal = summary.reduce((sum, item) => sum + (item.totalCost || 0), 0)
    const overallUsages = summary.reduce((sum, item) => sum + (item.usageCount || 0), 0)

    return res.status(200).json({
      success: true,
      data: {
        summary,
        totals: {
          overallCost: overallTotal,
          overallUsages,
          averageCostPerUsage: overallUsages > 0 ? overallTotal / overallUsages : 0,
        },
      },
    })
  } catch (error) {
    console.error("❌ Erro ao gerar resumo de uso de materiais:", error)
    return res.status(500).json({
      success: false,
      message: "Erro ao gerar resumo de uso de materiais",
    })
  }
}

