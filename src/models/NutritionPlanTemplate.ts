import mongoose, { type Document, Schema } from "mongoose"

export interface INutritionPlanTemplate extends Document {
  name: string
  description?: string
  // Perfis de pacientes para os quais o template é recomendado
  patientProfiles: Array<{
    objective?: "weight_loss" | "weight_gain" | "maintenance" | "muscle_gain"
    restrictions?: string[] // "diabetes", "hipertensão", "celíaco", "lactose", "vegano", etc.
    minCalories?: number
    maxCalories?: number
    activityLevel?: "sedentary" | "light" | "moderate" | "active" | "very_active"
  }>
  // Plano alimentar completo com horários
  meals: Array<{
    mealType: "breakfast" | "morning_snack" | "lunch" | "afternoon_snack" | "dinner" | "supper"
    time: string // Horário da refeição (ex: "08:00")
    foods: Array<{
      name: string
      quantity: string
      unit: string
      calories?: number
      proteins?: number
      carbs?: number
      fats?: number
      notes?: string // Ex: "preferencialmente integral", "sem açúcar"
    }>
    notes?: string
  }>
  // Valores nutricionais totais do dia
  totalCalories?: number
  totalProteins?: number
  totalCarbs?: number
  totalFats?: number
  totalFiber?: number
  // Informações adicionais
  duration?: number // Duração do plano em dias
  tags?: string[] // "rápido", "econômico", "vegano", etc.
  isActive: boolean
  createdBy?: mongoose.Types.ObjectId // Nutricionista que criou (opcional)
  isPublic: boolean // Se pode ser usado por outros nutricionistas
  createdAt: Date
  updatedAt: Date
}

const nutritionPlanTemplateSchema = new Schema<INutritionPlanTemplate>(
  {
    name: {
      type: String,
      required: [true, "Nome do template é obrigatório"],
      trim: true,
      index: true,
    },
    description: {
      type: String,
      maxlength: [1000, "Descrição não pode ter mais de 1000 caracteres"],
    },
    patientProfiles: [{
      objective: {
        type: String,
        enum: ["weight_loss", "weight_gain", "maintenance", "muscle_gain"],
      },
      restrictions: {
        type: [String],
        default: [],
      },
      minCalories: {
        type: Number,
        min: 0,
      },
      maxCalories: {
        type: Number,
        min: 0,
      },
      activityLevel: {
        type: String,
        enum: ["sedentary", "light", "moderate", "active", "very_active"],
      },
    }],
    meals: [{
      mealType: {
        type: String,
        enum: ["breakfast", "morning_snack", "lunch", "afternoon_snack", "dinner", "supper"],
        required: true,
      },
      time: {
        type: String,
        required: true,
        validate: {
          validator: (v: string) => /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(v),
          message: "Horário deve estar no formato HH:MM",
        },
      },
      foods: [{
        name: {
          type: String,
          required: true,
          trim: true,
        },
        quantity: {
          type: String,
          required: true,
          trim: true,
        },
        unit: {
          type: String,
          required: true,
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
        notes: {
          type: String,
          maxlength: [200, "Observações não podem ter mais de 200 caracteres"],
        },
      }],
      notes: {
        type: String,
        maxlength: [500, "Observações não podem ter mais de 500 caracteres"],
      },
    }],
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
    totalFiber: {
      type: Number,
      min: 0,
    },
    duration: {
      type: Number,
      min: 1,
      default: 7, // 7 dias por padrão
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    isPublic: {
      type: Boolean,
      default: false, // Por padrão, templates são privados
    },
  },
  {
    timestamps: true,
  },
)

// Calcular totais nutricionais automaticamente
nutritionPlanTemplateSchema.pre('save', function(next) {
  if (this.meals && this.meals.length > 0) {
    let totalCalories = 0;
    let totalProteins = 0;
    let totalCarbs = 0;
    let totalFats = 0;
    let totalFiber = 0;

    this.meals.forEach((meal: any) => {
      if (meal.foods && Array.isArray(meal.foods)) {
        meal.foods.forEach((food: any) => {
          totalCalories += food.calories || 0;
          totalProteins += food.proteins || 0;
          totalCarbs += food.carbs || 0;
          totalFats += food.fats || 0;
          totalFiber += food.fiber || 0;
        });
      }
    });

    this.totalCalories = Math.round(totalCalories);
    this.totalProteins = Math.round(totalProteins * 10) / 10;
    this.totalCarbs = Math.round(totalCarbs * 10) / 10;
    this.totalFats = Math.round(totalFats * 10) / 10;
    this.totalFiber = totalFiber ? Math.round(totalFiber * 10) / 10 : undefined;
  }
  next();
});

// Índices
nutritionPlanTemplateSchema.index({ name: "text", description: "text", tags: "text" })
nutritionPlanTemplateSchema.index({ "patientProfiles.objective": 1 })
nutritionPlanTemplateSchema.index({ isPublic: 1, isActive: 1 })
nutritionPlanTemplateSchema.index({ createdBy: 1 })

export default mongoose.model<INutritionPlanTemplate>("NutritionPlanTemplate", nutritionPlanTemplateSchema)

