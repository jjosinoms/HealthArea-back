import mongoose, { type Document, Schema } from "mongoose"
import { EncryptionService } from "../services/encryptionService"

export interface INutritionPlan extends Document {
  patientId: mongoose.Types.ObjectId
  nutritionistId: mongoose.Types.ObjectId
  startDate: Date
  endDate?: Date
  planName: string
  objective: string
  meals: Array<{
    mealType: "breakfast" | "morning_snack" | "lunch" | "afternoon_snack" | "dinner" | "supper"
    time: string
    foods: Array<{
      name: string
      quantity: string
      unit: string
      calories?: number
      proteins?: number
      carbs?: number
      fats?: number
    }>
    notes?: string
  }>
  totalCalories?: number
  totalProteins?: number
  totalCarbs?: number
  totalFats?: number
  observations?: string
  status: "active" | "inactive" | "completed"
  createdAt: Date
  updatedAt: Date
}

const nutritionPlanSchema = new Schema<INutritionPlan>(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Paciente é obrigatório"],
    },
    nutritionistId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Nutricionista é obrigatório"],
    },
    startDate: {
      type: Date,
      required: [true, "Data de início é obrigatória"],
      default: Date.now,
    },
    endDate: {
      type: Date,
    },
    planName: {
      type: String,
      required: [true, "Nome do plano é obrigatório"],
      trim: true,
      maxlength: [200, "Nome do plano não pode ter mais de 200 caracteres"],
    },
    objective: {
      type: String,
      required: [true, "Objetivo é obrigatório"],
      trim: true,
      maxlength: [500, "Objetivo não pode ter mais de 500 caracteres"],
    },
    meals: [
      {
        mealType: {
          type: String,
          enum: ["breakfast", "morning_snack", "lunch", "afternoon_snack", "dinner", "supper"],
          required: [true, "Tipo de refeição é obrigatório"],
        },
        time: {
          type: String,
          required: [true, "Horário é obrigatório"],
          validate: {
            validator: (v: string) => /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(v),
            message: "Horário deve estar no formato HH:MM",
          },
        },
        foods: [
          {
            name: {
              type: String,
              required: [true, "Nome do alimento é obrigatório"],
              trim: true,
            },
            quantity: {
              type: String,
              required: [true, "Quantidade é obrigatória"],
              trim: true,
            },
            unit: {
              type: String,
              required: [true, "Unidade é obrigatória"],
              trim: true,
            },
            calories: {
              type: Number,
              min: 0,
            },
            proteins: {
              type: Number,
              min: 0,
            },
            carbs: {
              type: Number,
              min: 0,
            },
            fats: {
              type: Number,
              min: 0,
            },
          },
        ],
        notes: {
          type: String,
          maxlength: [500, "Observações não podem ter mais de 500 caracteres"],
        },
      },
    ],
    totalCalories: {
      type: Number,
      min: 0,
    },
    totalProteins: {
      type: Number,
      min: 0,
    },
    totalCarbs: {
      type: Number,
      min: 0,
    },
    totalFats: {
      type: Number,
      min: 0,
    },
    observations: {
      type: String,
      maxlength: [2000, "Observações não podem ter mais de 2000 caracteres"],
    },
    status: {
      type: String,
      enum: ["active", "inactive", "completed"],
      default: "active",
    },
  },
  {
    timestamps: true,
  },
)

// 🔒 MIDDLEWARE DE CRIPTOGRAFIA
nutritionPlanSchema.pre('save', function(next) {
  try {
    if (this.observations && typeof this.observations === 'string' && !EncryptionService.isEncrypted(this.observations)) {
      const encrypted = EncryptionService.encrypt(this.observations);
      this.observations = encrypted ?? undefined;
    }
    
    if (this.meals && Array.isArray(this.meals)) {
      this.meals.forEach((meal: any) => {
        if (meal.notes && typeof meal.notes === 'string' && !EncryptionService.isEncrypted(meal.notes)) {
          const encrypted = EncryptionService.encrypt(meal.notes);
          meal.notes = encrypted ?? undefined;
        }
      });
    }
    
    next();
  } catch (error) {
    console.error('🚨 Erro na criptografia do plano nutricional:', error);
    next(error as Error);
  }
});

// 🔓 MIDDLEWARE DE DESCRIPTOGRAFIA
nutritionPlanSchema.post(['find', 'findOne', 'findOneAndUpdate'], function(docs) {
  try {
    if (!docs) return;
    
    const documents = Array.isArray(docs) ? docs : [docs];
    
    documents.forEach(doc => {
      if (doc && typeof doc === 'object') {
        if (doc.observations && typeof doc.observations === 'string' && EncryptionService.isEncrypted(doc.observations)) {
          doc.observations = EncryptionService.decrypt(doc.observations);
        }
        
        if (doc.meals && Array.isArray(doc.meals)) {
          doc.meals.forEach((meal: any) => {
            if (meal.notes && typeof meal.notes === 'string' && EncryptionService.isEncrypted(meal.notes)) {
              meal.notes = EncryptionService.decrypt(meal.notes);
            }
          });
        }
      }
    });
  } catch (error) {
    console.error('🚨 Erro na descriptografia do plano nutricional:', error);
  }
});

// Indexes
nutritionPlanSchema.index({ patientId: 1, startDate: -1 })
nutritionPlanSchema.index({ nutritionistId: 1, status: 1 })

export default mongoose.model<INutritionPlan>("NutritionPlan", nutritionPlanSchema)

