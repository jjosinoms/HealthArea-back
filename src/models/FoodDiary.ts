import mongoose, { type Document, Schema } from "mongoose"
import { EncryptionService } from "../services/encryptionService"

export interface IFoodDiary extends Document {
  patientId: mongoose.Types.ObjectId
  nutritionistId: mongoose.Types.ObjectId
  date: Date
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
      preparation?: string
    }>
    observations?: string
  }>
  totalCalories?: number
  totalProteins?: number
  totalCarbs?: number
  totalFats?: number
  waterIntake?: number // Litros
  observations?: string
  createdAt: Date
  updatedAt: Date
}

const foodDiarySchema = new Schema<IFoodDiary>(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Paciente é obrigatório"],
      index: true,
    },
    nutritionistId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Nutricionista é obrigatório"],
      index: true,
    },
    date: {
      type: Date,
      required: [true, "Data é obrigatória"],
      index: true,
    },
    meals: [
      {
        mealType: {
          type: String,
          enum: ["breakfast", "morning_snack", "lunch", "afternoon_snack", "dinner", "supper"],
          required: true,
        },
        time: {
          type: String,
          required: true,
        },
        foods: [
          {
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
              default: 0,
            },
            proteins: {
              type: Number,
              default: 0,
            },
            carbs: {
              type: Number,
              default: 0,
            },
            fats: {
              type: Number,
              default: 0,
            },
            preparation: {
              type: String,
              trim: true,
            },
          },
        ],
        observations: {
          type: String,
          maxlength: [500, "Observações não podem ter mais de 500 caracteres"],
        },
      },
    ],
    totalCalories: {
      type: Number,
      default: 0,
    },
    totalProteins: {
      type: Number,
      default: 0,
    },
    totalCarbs: {
      type: Number,
      default: 0,
    },
    totalFats: {
      type: Number,
      default: 0,
    },
    waterIntake: {
      type: Number,
      min: 0,
      default: 0,
    },
    observations: {
      type: String,
      maxlength: [1000, "Observações não podem ter mais de 1000 caracteres"],
    },
  },
  {
    timestamps: true,
  }
)

// Criptografar campos sensíveis antes de salvar
foodDiarySchema.pre("save", function (next) {
  const doc = this as any as IFoodDiary
  
  // Criptografar observações principais
  if (doc.observations && typeof doc.observations === 'string' && !EncryptionService.isEncrypted(doc.observations)) {
    const encrypted = EncryptionService.encrypt(doc.observations)
    if (encrypted) {
      doc.observations = encrypted
    }
  }

  // Criptografar observações das refeições
  if (this.meals && Array.isArray(this.meals)) {
    this.meals.forEach((meal: any) => {
      if (meal.observations && typeof meal.observations === 'string' && !EncryptionService.isEncrypted(meal.observations)) {
        meal.observations = EncryptionService.encrypt(meal.observations)
      }
    })
  }

  // Calcular totais nutricionais
  if (this.meals && Array.isArray(this.meals)) {
    let totalCalories = 0
    let totalProteins = 0
    let totalCarbs = 0
    let totalFats = 0

    this.meals.forEach((meal: any) => {
      if (meal.foods && Array.isArray(meal.foods)) {
        meal.foods.forEach((food: any) => {
          totalCalories += food.calories || 0
          totalProteins += food.proteins || 0
          totalCarbs += food.carbs || 0
          totalFats += food.fats || 0
        })
      }
    })

    this.totalCalories = totalCalories
    this.totalProteins = totalProteins
    this.totalCarbs = totalCarbs
    this.totalFats = totalFats
  }

  next()
})

// Descriptografar campos após buscar
foodDiarySchema.post(['find', 'findOne', 'findOneAndUpdate'], function (docs) {
  if (!docs) return
  
  const documents = Array.isArray(docs) ? docs : [docs]
  
  documents.forEach((doc: any) => {
    if (!doc) return
    
    // Descriptografar observações principais
    if (doc.observations && typeof doc.observations === 'string' && EncryptionService.isEncrypted(doc.observations)) {
      doc.observations = EncryptionService.decrypt(doc.observations)
    }

    // Descriptografar observações das refeições
    if (doc.meals && Array.isArray(doc.meals)) {
      doc.meals.forEach((meal: any) => {
        if (meal.observations && typeof meal.observations === 'string' && EncryptionService.isEncrypted(meal.observations)) {
          meal.observations = EncryptionService.decrypt(meal.observations)
        }
      })
    }
  })
})

// Índices para performance
foodDiarySchema.index({ patientId: 1, date: -1 })
foodDiarySchema.index({ nutritionistId: 1, date: -1 })
foodDiarySchema.index({ patientId: 1, nutritionistId: 1, date: -1 })

export default mongoose.model<IFoodDiary>("FoodDiary", foodDiarySchema)

