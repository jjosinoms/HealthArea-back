import mongoose, { type Document, Schema } from "mongoose"

export interface IActiveSession extends Document {
  userId: mongoose.Types.ObjectId
  token: string
  loginTime: Date
  lastActivity: Date
  logoutTime?: Date
  sessionDuration?: number // em segundos
  terminationReason?: string // 'logout' | 'admin' | 'timeout' | 'unknown'
  ipAddress?: string
  userAgent?: string
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

const activeSessionSchema = new Schema<IActiveSession>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    token: {
      type: String,
      required: true,
      unique: true,
    },
    loginTime: {
      type: Date,
      required: true,
      default: Date.now,
    },
    lastActivity: {
      type: Date,
      required: true,
      default: Date.now,
    },
    ipAddress: {
      type: String,
    },
    userAgent: {
      type: String,
    },
    logoutTime: {
      type: Date,
      default: null,
    },
    sessionDuration: {
      type: Number,
      default: null,
    },
    terminationReason: {
      type: String,
      enum: ['logout', 'admin', 'timeout', 'unknown', null],
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
)

// Index for better query performance
activeSessionSchema.index({ userId: 1, isActive: 1 })

// TTL index to auto-delete inactive sessions after 7 days
activeSessionSchema.index(
  { lastActivity: 1 },
  { expireAfterSeconds: 7 * 24 * 60 * 60 }
)

export default mongoose.model<IActiveSession>("ActiveSession", activeSessionSchema)
