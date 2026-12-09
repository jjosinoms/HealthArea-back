import mongoose, { type Document, Schema } from "mongoose"

export interface IReminder extends Document {
  professionalId: mongoose.Types.ObjectId
  title: string
  content: string
  color: string // Cor do post-it (amarelo, azul, rosa, verde, etc)
  position: {
    x: number // Posição X na tela
    y: number // Posição Y na tela
    zIndex: number // Para sobreposição
  }
  isMinimized: boolean
  isPinned: boolean // Fixado no topo
  dueDate?: Date // Data de vencimento (opcional)
  priority: "low" | "medium" | "high"
  tags?: string[]
  createdAt: Date
  updatedAt: Date
}

const reminderSchema = new Schema<IReminder>(
  {
    professionalId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Profissional é obrigatório"],
      index: true,
    },
    title: {
      type: String,
      required: [true, "Título é obrigatório"],
      trim: true,
      maxlength: [100, "Título não pode ter mais de 100 caracteres"],
    },
    content: {
      type: String,
      required: [true, "Conteúdo é obrigatório"],
      trim: true,
      maxlength: [2000, "Conteúdo não pode ter mais de 2000 caracteres"],
    },
    color: {
      type: String,
      enum: ["yellow", "blue", "pink", "green", "orange", "purple"],
      default: "yellow",
    },
    position: {
      x: {
        type: Number,
        default: 100,
        min: 0,
      },
      y: {
        type: Number,
        default: 100,
        min: 0,
      },
      zIndex: {
        type: Number,
        default: 1000,
      },
    },
    isMinimized: {
      type: Boolean,
      default: false,
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
    dueDate: {
      type: Date,
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
    },
    tags: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  },
)

// Indexes
reminderSchema.index({ professionalId: 1, createdAt: -1 })
reminderSchema.index({ professionalId: 1, dueDate: 1 })
reminderSchema.index({ professionalId: 1, isPinned: 1 })

export default mongoose.model<IReminder>("Reminder", reminderSchema)

