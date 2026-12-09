import mongoose, { type Document, Schema } from "mongoose";

export interface IFileData {
  name: string;
  type: string; // MIME type
  size: number;
  data: string; // Base64 string
}

export interface IQuestionAnswer {
  questionId: mongoose.Types.ObjectId;
  questionText: string; // Cópia da pergunta no momento da resposta
  type: string;
  answer: string | string[] | number | boolean | null;
  fileData?: IFileData; // Dados do arquivo em base64
  answeredAt: Date;
}

export interface IFormResponse extends Document {
  formId: mongoose.Types.ObjectId;
  conversationId: mongoose.Types.ObjectId;
  patientId: mongoose.Types.ObjectId;
  professionalId: mongoose.Types.ObjectId;
  formName: string; // Cópia do nome do formulário
  answers: IQuestionAnswer[];
  status: "pending" | "partial" | "completed" | "expired";
  sentAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  expiresAt?: Date; // Prazo para responder
  viewedByProfessional: boolean;
  viewedAt?: Date;
  notes?: string; // Anotações do profissional sobre a resposta
  createdAt: Date;
  updatedAt: Date;
}

const fileDataSchema = new Schema(
  {
    name: { type: String, required: true },
    type: { type: String, required: true }, // MIME type
    size: { type: Number, required: true },
    data: { type: String, required: true }, // Base64 string
  },
  { _id: false }
);

const questionAnswerSchema = new Schema<IQuestionAnswer>(
  {
    questionId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    questionText: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      required: true,
    },
    answer: {
      type: Schema.Types.Mixed,
    },
    fileData: {
      type: fileDataSchema,
    },
    answeredAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const formResponseSchema = new Schema<IFormResponse>(
  {
    formId: {
      type: Schema.Types.ObjectId,
      ref: "ChatForm",
      required: [true, "ID do formulário é obrigatório"],
      index: true,
    },
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
      required: [true, "ID da conversa é obrigatório"],
      index: true,
    },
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
    formName: {
      type: String,
      required: true,
    },
    answers: {
      type: [questionAnswerSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ["pending", "partial", "completed", "expired"],
      default: "pending",
      index: true,
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
    startedAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
    expiresAt: {
      type: Date,
      index: true,
    },
    viewedByProfessional: {
      type: Boolean,
      default: false,
    },
    viewedAt: {
      type: Date,
    },
    notes: {
      type: String,
      maxlength: 2000,
    },
  },
  {
    timestamps: true,
  }
);

// Índices compostos
formResponseSchema.index({ professionalId: 1, status: 1, sentAt: -1 });
formResponseSchema.index({ patientId: 1, status: 1 });
formResponseSchema.index({ conversationId: 1, sentAt: -1 });

const FormResponse = mongoose.model<IFormResponse>("FormResponse", formResponseSchema);

export default FormResponse;

