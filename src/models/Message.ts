import mongoose, { type Document, Schema } from "mongoose";

export interface IMessageAttachment {
  fileName: string;
  fileType: string; // MIME type
  fileSize: number; // Em bytes
  fileUrl: string;
  thumbnailUrl?: string;
  uploadedAt?: Date;
}

export interface IMessage extends Document {
  conversationId: mongoose.Types.ObjectId;
  senderId: mongoose.Types.ObjectId;
  senderType: "professional" | "patient";
  senderName: string;
  content: string;
  type: "text" | "file" | "image" | "system" | "form_request" | "form_response";
  attachments?: IMessageAttachment[];
  isRead: boolean;
  readAt?: Date;
  readBy?: mongoose.Types.ObjectId;
  // Sistema de prioridade (apenas para mensagens do paciente)
  priority?: "green" | "yellow" | "red";
  priorityLabel?: string; // Ex: "Dúvida sobre dosagem", "Reação adversa", etc.
  responseDeadline?: Date; // Prazo de resposta baseado na prioridade
  respondedAt?: Date;
  respondedBy?: mongoose.Types.ObjectId;
  // Referência a formulário (se for mensagem de formulário)
  formId?: mongoose.Types.ObjectId;
  formResponseId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const messageAttachmentSchema = new Schema<IMessageAttachment>(
  {
    fileName: {
      type: String,
      required: true,
    },
    fileType: {
      type: String,
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    fileUrl: {
      type: String,
      required: true,
    },
    thumbnailUrl: {
      type: String,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const messageSchema = new Schema<IMessage>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
      required: [true, "ID da conversa é obrigatório"],
      index: true,
    },
    senderId: {
      type: Schema.Types.ObjectId,
      required: [true, "ID do remetente é obrigatório"],
      index: true,
    },
    senderType: {
      type: String,
      enum: ["professional", "patient"],
      required: true,
      index: true,
    },
    senderName: {
      type: String,
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: [5000, "Mensagem não pode ter mais de 5000 caracteres"],
    },
    type: {
      type: String,
      enum: ["text", "file", "image", "system", "form_request", "form_response"],
      default: "text",
    },
    attachments: {
      type: [messageAttachmentSchema],
      default: [],
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
    },
    readBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    // Sistema de prioridade
    priority: {
      type: String,
      enum: ["green", "yellow", "red"],
      index: true,
    },
    priorityLabel: {
      type: String,
      maxlength: 100,
    },
    responseDeadline: {
      type: Date,
      index: true,
    },
    respondedAt: {
      type: Date,
    },
    respondedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    // Referência a formulário
    formId: {
      type: Schema.Types.ObjectId,
      ref: "ChatForm",
    },
    formResponseId: {
      type: Schema.Types.ObjectId,
      ref: "FormResponse",
    },
  },
  {
    timestamps: true,
  }
);

// Índices para busca rápida
messageSchema.index({ conversationId: 1, createdAt: -1 });
messageSchema.index({ senderId: 1, createdAt: -1 });
messageSchema.index({ content: "text" }); // Índice de texto para busca

const Message = mongoose.model<IMessage>("Message", messageSchema);

export default Message;

