import type { Request, Response, NextFunction } from "express"
import Joi from "joi"

export const validate = (schema: Joi.ObjectSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const { error, value } = schema.validate(req.body, { 
      abortEarly: false,
      allowUnknown: false, // Não permite campos desconhecidos
      stripUnknown: false  // Não remove campos desconhecidos
    })

    // Atualizar req.body com os valores validados (importante para valores default)
    if (!error) {
      req.body = value
    }

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join("."),
        message: detail.message,
      }))

      return res.status(400).json({
        success: false,
        message: "Dados inválidos",
        errors,
      })
    }

    return next()
  }
}

// Validation schemas
export const loginSchema = Joi.object({
  email: Joi.string().email().required().messages({
    "string.email": "Email deve ser válido",
    "any.required": "Email é obrigatório",
  }),
  password: Joi.string().min(6).required().messages({
    "string.min": "Senha deve ter pelo menos 6 caracteres",
    "any.required": "Senha é obrigatória",
  }),
})

export const patientSchema = Joi.object({
  name: Joi.string().min(3).max(100).required().messages({
    "string.min": "Nome deve ter pelo menos 3 caracteres",
    "string.max": "Nome não pode ter mais de 100 caracteres",
    "any.required": "Nome é obrigatório",
  }),
  email: Joi.string().email().optional().allow("").messages({
    "string.email": "Email deve ser válido",
  }),
  phone: Joi.string()
    .pattern(/^\(\d{2}\) \d{4,5}-\d{4}$/)
    .optional()
    .allow("")
    .messages({
      "string.pattern.base": "Telefone deve estar no formato (XX) XXXXX-XXXX",
    }),
  birthDate: Joi.alternatives()
    .try(
      Joi.date().max("now"),
      Joi.string().allow("").length(0),
      Joi.valid(null)
    )
    .optional()
    .messages({
      "date.max": "Data de nascimento não pode ser no futuro",
    }),
  address: Joi.string().max(300).optional().allow("").messages({
    "string.max": "Endereço não pode ter mais de 300 caracteres",
  }),
  emergencyContact: Joi.string().max(200).optional().allow("").messages({
    "string.max": "Contato de emergência não pode ter mais de 200 caracteres",
  }),
  notes: Joi.string().max(1000).optional().allow("").messages({
    "string.max": "Observações não podem ter mais de 1000 caracteres",
  }),
  status: Joi.string().valid("active", "inactive").optional(),
  tags: Joi.array().items(Joi.string()).optional().default([]),
}).unknown(false);

export const patientUpdateSchema = Joi.object({
  name: Joi.string().min(3).max(100).optional(),
  email: Joi.string().email().allow("").optional(),
  phone: Joi.string().pattern(/^\(\d{2}\) \d{4,5}-\d{4}$/).allow("").optional(),
  birthDate: Joi.alternatives()
    .try(
      Joi.date().max("now"),
      Joi.string().allow("").length(0),
      Joi.valid(null)
    )
    .optional(),
  address: Joi.string().max(300).allow("").optional(),
  emergencyContact: Joi.string().max(200).allow("").optional(),
  notes: Joi.string().max(1000).allow("").optional(),
  status: Joi.string().valid("active", "inactive").optional(),
  tags: Joi.array().items(Joi.string()).optional().default([]),
}).unknown(false);

export const sessionSchema = Joi.object({
  patientId: Joi.string().required().messages({
    "any.required": "Paciente é obrigatório",
  }),
  date: Joi.date().required().messages({
    "any.required": "Data é obrigatória",
    "date.min": "Data não pode ser no passado",
  }),
  time: Joi.string()
    .pattern(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .required()
    .messages({
      "string.pattern.base": "Horário deve estar no formato HH:MM",
      "any.required": "Horário é obrigatório",
    }),
  duration: Joi.number().min(15).max(240).required().messages({
    "number.min": "Duração mínima é de 15 minutos",
    "number.max": "Duração máxima é de 240 minutos",
    "any.required": "Duração é obrigatória",
  }),
  value: Joi.number().min(0).required().messages({
    "number.min": "Valor não pode ser negativo",
    "any.required": "Valor é obrigatório",
  }),
  status: Joi.string().valid("scheduled", "completed", "cancelled", "no_show").optional().messages({
    "any.only": "Status inválido",
  }),
  paymentStatus: Joi.string().valid("pending", "paid", "overdue").optional().messages({
    "any.only": "Status de pagamento inválido",
  }),
  notes: Joi.string().max(1000).optional().allow("").messages({
    "string.max": "Observações não podem ter mais de 1000 caracteres",
  }),
  // Video call fields
  isVideoCall: Joi.boolean().optional(),
  sessionType: Joi.string().valid("presential", "online").optional(),
  allowPastEdit: Joi.boolean().optional(),
}).custom((value, helpers) => {
  // TEMPORARIAMENTE DESABILITADO - problemas de timezone
  // Se allowPastEdit for true, não validar data no passado
  if (false && !value.allowPastEdit && value.date) {
    // Compare apenas as datas, ignorando horário para evitar problemas de timezone
    const now = new Date();
    // Considerar horário local brasileiro (UTC-3)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const dateValue = new Date(value.date);
    const sessionDate = new Date(dateValue);
    sessionDate.setHours(0, 0, 0, 0);
    
    // Permitir data de hoje e futuras
    if (sessionDate < today) {
      return helpers.error("custom.dateMin");
    }
  }
  return value;
}).messages({
  "custom.dateMin": "Data não pode ser no passado",
})

export const sessionUpdateSchema = Joi.object({
  patientId: Joi.string().required().messages({
    "any.required": "Paciente é obrigatório",
  }),
  date: Joi.date().required().messages({
    "any.required": "Data é obrigatória",
  }),
  time: Joi.string()
    .pattern(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .required()
    .messages({
      "string.pattern.base": "Horário deve estar no formato HH:MM",
      "any.required": "Horário é obrigatório",
    }),
  duration: Joi.number().min(15).max(240).required().messages({
    "number.min": "Duração mínima é de 15 minutos",
    "number.max": "Duração máxima é de 240 minutos",
    "any.required": "Duração é obrigatória",
  }),
  value: Joi.number().min(0).required().messages({
    "number.min": "Valor não pode ser negativo",
    "any.required": "Valor é obrigatório",
  }),
  status: Joi.string().valid("scheduled", "completed", "cancelled", "no_show").optional().messages({
    "any.only": "Status inválido",
  }),
  paymentStatus: Joi.string().valid("pending", "paid", "overdue").optional().messages({
    "any.only": "Status de pagamento inválido",
  }),
  notes: Joi.string().max(1000).optional().allow("").messages({
    "string.max": "Observações não podem ter mais de 1000 caracteres",
  }),
  // Video call fields
  isVideoCall: Joi.boolean().optional(),
  sessionType: Joi.string().valid("presential", "online").optional(),
  allowPastEdit: Joi.boolean().optional(),
})

export const medicalRecordSchema = Joi.object({
  patientId: Joi.string().required().messages({
    "any.required": "Paciente é obrigatório",
  }),
  sessionId: Joi.string().optional().allow(""),
  date: Joi.date().required().messages({
    "any.required": "Data é obrigatória",
  }),
  sessionNotes: Joi.string().max(2000).optional().allow("").messages({
    "string.max": "Anotações da sessão não podem ter mais de 2000 caracteres",
  }),
  evolution: Joi.string().max(2000).optional().allow("").messages({
    "string.max": "Evolução não pode ter mais de 2000 caracteres",
  }),
  diagnosis: Joi.string().max(500).optional().allow("").messages({
    "string.max": "Diagnóstico não pode ter mais de 500 caracteres",
  }),
  treatmentPlan: Joi.string().max(2000).optional().allow("").messages({
    "string.max": "Plano de tratamento não pode ter mais de 2000 caracteres",
  }),
  observations: Joi.string().max(1000).optional().allow("").messages({
    "string.max": "Observações não podem ter mais de 1000 caracteres",
  }),
})
