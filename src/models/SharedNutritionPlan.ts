import mongoose, { type Document, Schema } from "mongoose"

export interface ISharedNutritionPlan extends Document {
  planId: mongoose.Types.ObjectId // ID do plano original
  nutritionistId: mongoose.Types.ObjectId
  patientId: mongoose.Types.ObjectId
  shareToken: string // Token único para compartilhamento
  shareUrl: string // URL de compartilhamento
  expiresAt?: Date // Data de expiração do link (opcional)
  isActive: boolean
  accessCount: number // Quantas vezes foi acessado
  lastAccessedAt?: Date
  createdAt: Date
  updatedAt: Date
}

const sharedNutritionPlanSchema = new Schema<ISharedNutritionPlan>(
  {
    planId: {
      type: Schema.Types.ObjectId,
      ref: "NutritionPlan",
      required: [true, "ID do plano é obrigatório"],
      index: true,
    },
    nutritionistId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Nutricionista é obrigatório"],
      index: true,
    },
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Paciente é obrigatório"],
      index: true,
    },
    shareToken: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    shareUrl: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    accessCount: {
      type: Number,
      default: 0,
    },
    lastAccessedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
)

// Gerar token único antes de salvar
sharedNutritionPlanSchema.pre('save', function(next) {
  if (!this.shareToken) {
    // Gerar token único (32 caracteres aleatórios)
    const crypto = require('crypto');
    this.shareToken = crypto.randomBytes(16).toString('hex');
    this.shareUrl = `${process.env.FRONTEND_URL || 'http://localhost:4200'}/shared/plan/${this.shareToken}`;
  }
  next();
});

// Índices
sharedNutritionPlanSchema.index({ shareToken: 1, isActive: 1 })
sharedNutritionPlanSchema.index({ planId: 1, patientId: 1 })

export default mongoose.model<ISharedNutritionPlan>("SharedNutritionPlan", sharedNutritionPlanSchema)

