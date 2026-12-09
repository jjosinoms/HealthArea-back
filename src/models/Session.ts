import mongoose, { type Document, Schema } from "mongoose"

export interface ISession extends Document {
  patientId: mongoose.Types.ObjectId
  psychologistId: mongoose.Types.ObjectId
  date: Date
  time: string
  duration: number
  status: "scheduled" | "completed" | "cancelled" | "no_show"
  value: number
  notes?: string
  paymentStatus: "pending" | "paid" | "overdue"
  // Video call fields
  isVideoCall?: boolean
  sessionType?: "presential" | "online"
  videoCallRoomId?: string
  videoCallUrl?: string
  videoCallToken?: string
  videoCallExpiresAt?: Date
  createdAt: Date
  updatedAt: Date
}

const sessionSchema = new Schema<ISession>(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Paciente é obrigatório"],
    },
    psychologistId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Psicólogo é obrigatório"],
    },
    date: {
      type: Date,
      required: [true, "Data é obrigatória"],
    },
    time: {
      type: String,
      required: [true, "Horário é obrigatório"],
      validate: {
        validator: (v: string) => /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(v),
        message: "Horário deve estar no formato HH:MM",
      },
    },
    duration: {
      type: Number,
      required: [true, "Duração é obrigatória"],
      min: [15, "Duração mínima é de 15 minutos"],
      max: [240, "Duração máxima é de 240 minutos"],
    },
    status: {
      type: String,
      enum: ["scheduled", "completed", "cancelled", "no_show"],
      default: "scheduled",
    },
    value: {
      type: Number,
      required: [true, "Valor é obrigatório"],
      min: [0, "Valor não pode ser negativo"],
    },
    notes: {
      type: String,
      maxlength: [1000, "Observações não podem ter mais de 1000 caracteres"],
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "overdue"],
      default: "pending",
    },
    // Video call fields
    isVideoCall: {
      type: Boolean,
      default: false,
    },
    sessionType: {
      type: String,
      enum: ["presential", "online"],
      default: "presential",
    },
    videoCallRoomId: {
      type: String,
      required: false,
    },
    videoCallUrl: {
      type: String,
      required: false,
    },
    videoCallToken: {
      type: String,
      required: false,
      unique: true,
      sparse: true, // Allows multiple null values
    },
    videoCallExpiresAt: {
      type: Date,
      required: false,
    },
  },
  {
    timestamps: true,
  },
)

// Indexes for better query performance
sessionSchema.index({ psychologistId: 1, date: 1 })
sessionSchema.index({ patientId: 1, date: 1 })
sessionSchema.index({ status: 1, paymentStatus: 1 })

// Compound index to prevent double booking
sessionSchema.index(
  {
    psychologistId: 1,
    date: 1,
    time: 1,
  },
  {
    unique: true,
    partialFilterExpression: { status: { $ne: "cancelled" } },
  },
)

export default mongoose.model<ISession>("Session", sessionSchema)
