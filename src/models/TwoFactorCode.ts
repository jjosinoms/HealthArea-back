import mongoose, { Schema, Document } from "mongoose"

export interface ITwoFactorCode extends Document {
  userId: mongoose.Types.ObjectId
  email: string
  code: string
  expiresAt: Date
  attempts: number
  isUsed: boolean
  createdAt: Date
}

const twoFactorCodeSchema = new Schema<ITwoFactorCode>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      length: 6,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 }, // TTL index para limpeza automática
    },
    attempts: {
      type: Number,
      default: 0,
      max: 5, // Máximo de 5 tentativas
    },
    isUsed: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
)

// Índice composto para busca rápida
twoFactorCodeSchema.index({ userId: 1, isUsed: 1, expiresAt: 1 })

// Limpar códigos expirados periodicamente (backup do TTL)
twoFactorCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

const TwoFactorCode = mongoose.model<ITwoFactorCode>("TwoFactorCode", twoFactorCodeSchema)

export default TwoFactorCode

