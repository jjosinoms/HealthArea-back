import mongoose, { type Document, Schema } from "mongoose"

export interface IBlogComment extends Document {
  post: mongoose.Types.ObjectId
  authorName: string
  authorEmail: string
  content: string
  status: "pending" | "approved" | "rejected"
  parentComment?: mongoose.Types.ObjectId
  replies?: mongoose.Types.ObjectId[]
  createdAt: Date
  updatedAt: Date
}

const blogCommentSchema = new Schema<IBlogComment>(
  {
    post: {
      type: Schema.Types.ObjectId,
      ref: "BlogPost",
      required: [true, "Post é obrigatório"],
      index: true,
    },
    authorName: {
      type: String,
      required: [true, "Nome é obrigatório"],
      trim: true,
      maxlength: [100, "Nome não pode ter mais de 100 caracteres"],
    },
    authorEmail: {
      type: String,
      required: [true, "Email é obrigatório"],
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, "Email inválido"],
    },
    content: {
      type: String,
      required: [true, "Conteúdo é obrigatório"],
      trim: true,
      maxlength: [2000, "Comentário não pode ter mais de 2000 caracteres"],
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    parentComment: {
      type: Schema.Types.ObjectId,
      ref: "BlogComment",
      default: null,
    },
    replies: [{
      type: Schema.Types.ObjectId,
      ref: "BlogComment",
    }],
  },
  {
    timestamps: true,
  },
)

// Índices para otimização
blogCommentSchema.index({ post: 1, status: 1, createdAt: -1 })
blogCommentSchema.index({ authorEmail: 1 })

export const BlogComment = mongoose.model<IBlogComment>("BlogComment", blogCommentSchema)
