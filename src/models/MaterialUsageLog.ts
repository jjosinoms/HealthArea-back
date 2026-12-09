import mongoose, { type Document, Schema } from "mongoose"

export interface IMaterialUsageLog extends Document {
  materialId: mongoose.Types.ObjectId
  patientId: mongoose.Types.ObjectId
  dentistId: mongoose.Types.ObjectId
  treatmentId?: mongoose.Types.ObjectId
  sessionId?: string // ID da sessão dentro do tratamento
  quantity: number
  unit: string
  costPrice?: number
  totalCost?: number
  usedAt: Date
  observations?: string
  createdAt: Date
  updatedAt: Date
}

const materialUsageLogSchema = new Schema<IMaterialUsageLog>(
  {
    materialId: {
      type: Schema.Types.ObjectId,
      ref: "DentalMaterial",
      required: [true, "Material é obrigatório"],
    },
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Paciente é obrigatório"],
    },
    dentistId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Dentista é obrigatório"],
    },
    treatmentId: {
      type: Schema.Types.ObjectId,
      ref: "DentalTreatment",
    },
    sessionId: {
      type: String,
      trim: true,
    },
    quantity: {
      type: Number,
      required: [true, "Quantidade é obrigatória"],
      min: [0, "Quantidade não pode ser negativa"],
    },
    unit: {
      type: String,
      required: [true, "Unidade é obrigatória"],
      trim: true,
    },
    costPrice: {
      type: Number,
      min: 0,
    },
    totalCost: {
      type: Number,
      min: 0,
    },
    usedAt: {
      type: Date,
      required: [true, "Data de uso é obrigatória"],
      default: Date.now,
    },
    observations: {
      type: String,
      maxlength: [500, "Observações não podem ter mais de 500 caracteres"],
    },
  },
  {
    timestamps: true,
  },
)

// Auto-calculate total cost before saving
materialUsageLogSchema.pre('save', function(next) {
  if (this.costPrice && this.quantity) {
    this.totalCost = this.costPrice * this.quantity;
  }
  next();
});

// Indexes
materialUsageLogSchema.index({ materialId: 1, usedAt: -1 })
materialUsageLogSchema.index({ patientId: 1, usedAt: -1 })
materialUsageLogSchema.index({ dentistId: 1, usedAt: -1 })
materialUsageLogSchema.index({ treatmentId: 1 })
materialUsageLogSchema.index({ usedAt: -1 })

export default mongoose.model<IMaterialUsageLog>("MaterialUsageLog", materialUsageLogSchema)
