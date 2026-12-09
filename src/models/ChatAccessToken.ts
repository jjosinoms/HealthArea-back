import mongoose, { type Document, Schema } from "mongoose";
import crypto from "crypto";

export interface IChatAccessToken extends Document {
  patientId: mongoose.Types.ObjectId;
  professionalId: mongoose.Types.ObjectId;
  token: string;
  expiresAt: Date;
  isUsed: boolean;
  usedAt?: Date;
  maxUses?: number;
  currentUses: number;
  createdAt: Date;
  updatedAt: Date;
}

const chatAccessTokenSchema = new Schema<IChatAccessToken>(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "ID do paciente é obrigatório"],
      index: true,
    },
    professionalId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "ID do profissional é obrigatório"],
      index: true,
    },
    token: {
      type: String,
      required: true,
      unique: true,
      index: true,
      default: () => crypto.randomBytes(32).toString("hex"),
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    isUsed: {
      type: Boolean,
      default: false,
    },
    usedAt: {
      type: Date,
    },
    maxUses: {
      type: Number,
      default: null, // null = ilimitado
    },
    currentUses: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Índices compostos
chatAccessTokenSchema.index({ patientId: 1, professionalId: 1 });
chatAccessTokenSchema.index({ token: 1, expiresAt: 1 });

// Método para verificar se token é válido
chatAccessTokenSchema.methods.isValid = function (): boolean {
  if (this.isUsed) return false;
  if (new Date() > this.expiresAt) return false;
  if (this.maxUses && this.currentUses >= this.maxUses) return false;
  return true;
};

// Método para marcar como usado
chatAccessTokenSchema.methods.markAsUsed = function (): void {
  this.isUsed = true;
  this.usedAt = new Date();
  this.currentUses += 1;
};

const ChatAccessToken = mongoose.model<IChatAccessToken>(
  "ChatAccessToken",
  chatAccessTokenSchema
);

export default ChatAccessToken;

