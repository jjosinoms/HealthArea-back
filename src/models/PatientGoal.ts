import mongoose, { type Document, Schema } from "mongoose"

export interface IPatientGoal extends Document {
  patientId: mongoose.Types.ObjectId
  nutritionistId: mongoose.Types.ObjectId
  goalType: "weight" | "body_fat" | "muscle_mass" | "waist" | "custom"
  targetValue: number
  currentValue?: number
  unit: string
  description?: string
  startDate: Date
  targetDate?: Date
  status: "active" | "completed" | "paused" | "cancelled"
  progress?: number // Percentual de progresso (0-100)
  createdAt: Date
  updatedAt: Date
}

const patientGoalSchema = new Schema<IPatientGoal>(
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
    goalType: {
      type: String,
      enum: ["weight", "body_fat", "muscle_mass", "waist", "custom"],
      required: true,
    },
    targetValue: {
      type: Number,
      required: true,
    },
    currentValue: {
      type: Number,
    },
    unit: {
      type: String,
      required: true,
      default: "kg",
    },
    description: {
      type: String,
      maxlength: [500, "Descrição não pode ter mais de 500 caracteres"],
    },
    startDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    targetDate: {
      type: Date,
    },
    status: {
      type: String,
      enum: ["active", "completed", "paused", "cancelled"],
      default: "active",
      index: true,
    },
    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
)

// Calcular progresso automaticamente
patientGoalSchema.pre("save", function (next) {
  if (this.currentValue !== undefined && this.targetValue) {
    const difference = this.targetValue - (this.currentValue || 0)
    const totalDifference = Math.abs(this.targetValue - (this.startDate ? 0 : this.currentValue || 0))
    
    if (totalDifference > 0) {
      // Progresso baseado na diferença
      if (this.goalType === "weight" || this.goalType === "body_fat" || this.goalType === "waist") {
        // Para metas de redução
        const startValue = this.currentValue || this.targetValue
        const progress = ((startValue - this.currentValue!) / (startValue - this.targetValue)) * 100
        this.progress = Math.max(0, Math.min(100, Math.round(progress)))
      } else {
        // Para metas de aumento (muscle_mass)
        const startValue = this.currentValue || 0
        const progress = ((this.currentValue! - startValue) / (this.targetValue - startValue)) * 100
        this.progress = Math.max(0, Math.min(100, Math.round(progress)))
      }
    }
  }
  next()
})

// Índices
patientGoalSchema.index({ patientId: 1, status: 1 })
patientGoalSchema.index({ nutritionistId: 1, status: 1 })
patientGoalSchema.index({ patientId: 1, goalType: 1 })

export default mongoose.model<IPatientGoal>("PatientGoal", patientGoalSchema)

