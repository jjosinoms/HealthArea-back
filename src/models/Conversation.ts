import mongoose, { type Document, Schema } from "mongoose";

export interface IConversation extends Document {
  professionalId: mongoose.Types.ObjectId;
  patientId: mongoose.Types.ObjectId;
  patientName: string;
  professionalName: string;
  lastMessage?: mongoose.Types.ObjectId;
  lastMessageAt?: Date;
  unreadCount: number;
  unreadByProfessional: number;
  unreadByPatient: number;
  isArchived: boolean;
  status: "active" | "archived" | "closed";
  // Controle de fechamento
  closedAt?: Date;
  closedBy?: mongoose.Types.ObjectId;
  closedReason?: string;
  reopenedAt?: Date;
  canPatientSend: boolean; // Se paciente pode enviar mensagens
  // Formulário ativo para resposta
  activeFormId?: mongoose.Types.ObjectId;
  formSentAt?: Date;
  formRespondedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<IConversation>(
  {
    professionalId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "ID do profissional é obrigatório"],
      index: true,
    },
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "ID do paciente é obrigatório"],
      index: true,
    },
    patientName: {
      type: String,
      required: true,
    },
    professionalName: {
      type: String,
      required: true,
    },
    lastMessage: {
      type: Schema.Types.ObjectId,
      ref: "Message",
    },
    lastMessageAt: {
      type: Date,
      index: true,
    },
    unreadCount: {
      type: Number,
      default: 0,
    },
    unreadByProfessional: {
      type: Number,
      default: 0,
    },
    unreadByPatient: {
      type: Number,
      default: 0,
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
    status: {
      type: String,
      enum: ["active", "archived", "closed"],
      default: "active",
      index: true,
    },
    // Controle de fechamento
    closedAt: {
      type: Date,
    },
    closedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    closedReason: {
      type: String,
      maxlength: 500,
    },
    reopenedAt: {
      type: Date,
    },
    canPatientSend: {
      type: Boolean,
      default: true,
    },
    // Formulário ativo
    activeFormId: {
      type: Schema.Types.ObjectId,
      ref: "ChatForm",
    },
    formSentAt: {
      type: Date,
    },
    formRespondedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Índice único para garantir uma conversa por par profissional-paciente
conversationSchema.index(
  { professionalId: 1, patientId: 1 },
  { unique: true }
);

// Índice para busca rápida
conversationSchema.index({ professionalId: 1, status: 1, lastMessageAt: -1 });
conversationSchema.index({ patientId: 1, status: 1 });

const Conversation = mongoose.model<IConversation>(
  "Conversation",
  conversationSchema
);

export default Conversation;

