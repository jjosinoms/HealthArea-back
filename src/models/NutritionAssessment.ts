import mongoose, { type Document, Schema } from "mongoose"
import { EncryptionService } from "../services/encryptionService"

export interface INutritionAssessment extends Document {
  patientId: mongoose.Types.ObjectId
  nutritionistId: mongoose.Types.ObjectId
  date: Date
  // Anamnese alimentar
  eatingHabits?: string
  mealFrequency?: string
  waterIntake?: number // Liters per day
  foodAllergies?: string[]
  foodIntolerances?: string[]
  // Recordatório alimentar
  foodRecall?: {
    date: Date
    meals: Array<{
      mealType: "breakfast" | "morning_snack" | "lunch" | "afternoon_snack" | "dinner" | "supper"
      time: string
      foods: Array<{
        name: string
        quantity: string
        unit: string
        preparation?: string
      }>
      observations?: string
    }>
  }[]
  // Histórico médico
  medicalHistory?: string
  medications?: string[]
  supplements?: string[] // Suplementos alimentares
  surgeries?: string[]
  familyDiseases?: string[] // Doenças na família
  // Objetivos
  goals?: string
  targetWeight?: number
  targetBodyFat?: number
  // Avaliação física
  physicalActivity?: string
  activityLevel: "sedentary" | "light" | "moderate" | "active" | "very_active"
  // Análise nutricional
  nutritionalDiagnosis?: string
  dietaryRequirements?: string
  recommendations?: string
  observations?: string
  createdAt: Date
  updatedAt: Date
}

const nutritionAssessmentSchema = new Schema<INutritionAssessment>(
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
    date: {
      type: Date,
      required: [true, "Data é obrigatória"],
      default: Date.now,
    },
    eatingHabits: {
      type: String,
      maxlength: [2000, "Hábitos alimentares não podem ter mais de 2000 caracteres"],
    },
    mealFrequency: {
      type: String,
      maxlength: [500, "Frequência de refeições não pode ter mais de 500 caracteres"],
    },
    waterIntake: {
      type: Number,
      min: 0,
    },
    foodAllergies: {
      type: [String],
      default: [],
    },
    foodIntolerances: {
      type: [String],
      default: [],
    },
    // Recordatório alimentar
    foodRecall: [{
      date: {
        type: Date,
        required: true,
      },
      meals: [{
        mealType: {
          type: String,
          enum: ["breakfast", "morning_snack", "lunch", "afternoon_snack", "dinner", "supper"],
          required: true,
        },
        time: {
          type: String,
          required: true,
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
          preparation: {
            type: String,
            trim: true,
          },
        }],
        observations: {
          type: String,
          maxlength: [500, "Observações não podem ter mais de 500 caracteres"],
        },
      }],
    }],
    medicalHistory: {
      type: String,
      maxlength: [2000, "Histórico médico não pode ter mais de 2000 caracteres"],
    },
    medications: {
      type: [String],
      default: [],
    },
    supplements: {
      type: [String],
      default: [],
    },
    surgeries: {
      type: [String],
      default: [],
    },
    familyDiseases: {
      type: [String],
      default: [],
    },
    goals: {
      type: String,
      maxlength: [1000, "Objetivos não podem ter mais de 1000 caracteres"],
    },
    targetWeight: {
      type: Number,
      min: 0,
    },
    targetBodyFat: {
      type: Number,
      min: 0,
      max: 100,
    },
    physicalActivity: {
      type: String,
      maxlength: [1000, "Atividade física não pode ter mais de 1000 caracteres"],
    },
    activityLevel: {
      type: String,
      enum: ["sedentary", "light", "moderate", "active", "very_active"],
      default: "sedentary",
    },
    nutritionalDiagnosis: {
      type: String,
      maxlength: [2000, "Diagnóstico nutricional não pode ter mais de 2000 caracteres"],
    },
    dietaryRequirements: {
      type: String,
      maxlength: [2000, "Requisitos dietéticos não podem ter mais de 2000 caracteres"],
    },
    recommendations: {
      type: String,
      maxlength: [2000, "Recomendações não podem ter mais de 2000 caracteres"],
    },
    observations: {
      type: String,
      maxlength: [2000, "Observações não podem ter mais de 2000 caracteres"],
    },
  },
  {
    timestamps: true,
  },
)

// 🔒 MIDDLEWARE DE CRIPTOGRAFIA
nutritionAssessmentSchema.pre('save', function(next) {
  try {
    const fieldsToEncrypt = [
      'eatingHabits', 'mealFrequency', 'medicalHistory', 'goals', 
      'physicalActivity', 'nutritionalDiagnosis', 'dietaryRequirements', 
      'recommendations', 'observations'
    ];
    
    // Encrypt food recall data
    if (this.foodRecall && Array.isArray(this.foodRecall)) {
      this.foodRecall.forEach((recall: any) => {
        if (recall.meals && Array.isArray(recall.meals)) {
          recall.meals.forEach((meal: any) => {
            if (meal.observations && typeof meal.observations === 'string' && !EncryptionService.isEncrypted(meal.observations)) {
              meal.observations = EncryptionService.encrypt(meal.observations);
            }
            if (meal.foods && Array.isArray(meal.foods)) {
              meal.foods.forEach((food: any) => {
                if (food.preparation && typeof food.preparation === 'string' && !EncryptionService.isEncrypted(food.preparation)) {
                  food.preparation = EncryptionService.encrypt(food.preparation);
                }
              });
            }
          });
        }
      });
    }
    
    for (const field of fieldsToEncrypt) {
      const value = (this as any)[field];
      if (value && typeof value === 'string' && !EncryptionService.isEncrypted(value)) {
        (this as any)[field] = EncryptionService.encrypt(value);
      }
    }
    
    next();
  } catch (error) {
    console.error('🚨 Erro na criptografia da avaliação nutricional:', error);
    next(error as Error);
  }
});

// 🔓 MIDDLEWARE DE DESCRIPTOGRAFIA
nutritionAssessmentSchema.post(['find', 'findOne', 'findOneAndUpdate'], function(docs) {
  try {
    if (!docs) return;
    
    const documents = Array.isArray(docs) ? docs : [docs];
    const fieldsToDecrypt = [
      'eatingHabits', 'mealFrequency', 'medicalHistory', 'goals', 
      'physicalActivity', 'nutritionalDiagnosis', 'dietaryRequirements', 
      'recommendations', 'observations'
    ];
    
    documents.forEach(doc => {
      if (doc && typeof doc === 'object') {
        for (const field of fieldsToDecrypt) {
          if (doc[field] && typeof doc[field] === 'string' && EncryptionService.isEncrypted(doc[field])) {
            doc[field] = EncryptionService.decrypt(doc[field]);
          }
        }
        
        // Decrypt food recall data
        if (doc.foodRecall && Array.isArray(doc.foodRecall)) {
          doc.foodRecall.forEach((recall: any) => {
            if (recall.meals && Array.isArray(recall.meals)) {
              recall.meals.forEach((meal: any) => {
                if (meal.observations && typeof meal.observations === 'string' && EncryptionService.isEncrypted(meal.observations)) {
                  meal.observations = EncryptionService.decrypt(meal.observations);
                }
                if (meal.foods && Array.isArray(meal.foods)) {
                  meal.foods.forEach((food: any) => {
                    if (food.preparation && typeof food.preparation === 'string' && EncryptionService.isEncrypted(food.preparation)) {
                      food.preparation = EncryptionService.decrypt(food.preparation);
                    }
                  });
                }
              });
            }
          });
        }
      }
    });
  } catch (error) {
    console.error('🚨 Erro na descriptografia da avaliação nutricional:', error);
  }
});

// Indexes
nutritionAssessmentSchema.index({ patientId: 1, date: -1 })
nutritionAssessmentSchema.index({ nutritionistId: 1, date: -1 })

export default mongoose.model<INutritionAssessment>("NutritionAssessment", nutritionAssessmentSchema)

