import mongoose, { type Document, Schema } from "mongoose"

export interface IBlogLike extends Document {
  post: mongoose.Types.ObjectId
  visitorId: string // ID único do visitante (fingerprint ou cookie)
  ipAddress?: string
  userAgent?: string
  createdAt: Date
}

const blogLikeSchema = new Schema<IBlogLike>(
  {
    post: {
      type: Schema.Types.ObjectId,
      ref: "BlogPost",
      required: [true, "Post é obrigatório"],
      index: true,
    },
    visitorId: {
      type: String,
      required: [true, "ID do visitante é obrigatório"],
      trim: true,
    },
    ipAddress: {
      type: String,
      trim: true,
    },
    userAgent: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
)

// Índice único para garantir um like por visitante por post
blogLikeSchema.index({ post: 1, visitorId: 1 }, { unique: true })

export const BlogLike = mongoose.model<IBlogLike>("BlogLike", blogLikeSchema)
