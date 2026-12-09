import mongoose, { type Document, Schema } from "mongoose";

// Tipos de perguntas disponíveis
export type QuestionType = 
  | "text"           // Resposta curta
  | "textarea"       // Resposta longa
  | "number"         // Número
  | "date"           // Data
  | "select"         // Seleção única
  | "multiselect"    // Múltipla escolha
  | "scale"          // Escala (1-10, 1-5, etc.)
  | "yesno"          // Sim/Não
  | "file";          // Upload de arquivo/exame

export interface IFormQuestion {
  _id?: mongoose.Types.ObjectId;
  order: number;
  question: string;
  description?: string;
  type: QuestionType;
  required: boolean;
  options?: string[]; // Para select/multiselect
  scaleMin?: number;  // Para scale
  scaleMax?: number;  // Para scale
  scaleLabels?: { min: string; max: string }; // Labels para escala
  placeholder?: string;
  maxLength?: number;
  acceptedFileTypes?: string[]; // Para file: ["pdf", "jpg", "png"]
}

export interface IChatForm extends Document {
  professionalId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  questions: IFormQuestion[];
  isTemplate: boolean; // Se é um template reutilizável
  isActive: boolean;
  category?: string; // Ex: "Pré-consulta", "Acompanhamento", "Exames"
  estimatedTime?: number; // Tempo estimado em minutos
  createdAt: Date;
  updatedAt: Date;
}

const formQuestionSchema = new Schema<IFormQuestion>(
  {
    order: {
      type: Number,
      required: true,
    },
    question: {
      type: String,
      required: true,
      maxlength: 500,
    },
    description: {
      type: String,
      maxlength: 1000,
    },
    type: {
      type: String,
      enum: ["text", "textarea", "number", "date", "select", "multiselect", "scale", "yesno", "file"],
      required: true,
    },
    required: {
      type: Boolean,
      default: false,
    },
    options: [{
      type: String,
    }],
    scaleMin: {
      type: Number,
      default: 1,
    },
    scaleMax: {
      type: Number,
      default: 10,
    },
    scaleLabels: {
      min: String,
      max: String,
    },
    placeholder: {
      type: String,
    },
    maxLength: {
      type: Number,
    },
    acceptedFileTypes: [{
      type: String,
    }],
  },
  { _id: true }
);

const chatFormSchema = new Schema<IChatForm>(
  {
    professionalId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "ID do profissional é obrigatório"],
      index: true,
    },
    name: {
      type: String,
      required: [true, "Nome do formulário é obrigatório"],
      maxlength: 200,
    },
    description: {
      type: String,
      maxlength: 1000,
    },
    questions: {
      type: [formQuestionSchema],
      required: true,
      validate: {
        validator: function(v: IFormQuestion[]) {
          return v && v.length > 0;
        },
        message: "Formulário deve ter pelo menos uma pergunta",
      },
    },
    isTemplate: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    category: {
      type: String,
      maxlength: 100,
    },
    estimatedTime: {
      type: Number, // em minutos
    },
  },
  {
    timestamps: true,
  }
);

// Índices
chatFormSchema.index({ professionalId: 1, isActive: 1 });
chatFormSchema.index({ professionalId: 1, category: 1 });
chatFormSchema.index({ professionalId: 1, isTemplate: 1 });

const ChatForm = mongoose.model<IChatForm>("ChatForm", chatFormSchema);

export default ChatForm;

