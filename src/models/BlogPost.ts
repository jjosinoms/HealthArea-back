import mongoose, { type Document, Schema } from "mongoose"

export interface IBlogPost extends Document {
  title: string
  slug: string
  excerpt: string
  content: string
  featuredImage?: string
  thumbnailPositionX?: number // 0-100% posição horizontal
  thumbnailPositionY?: number // 0-100% posição vertical
  thumbnailZoom?: number // 100-300% zoom da imagem
  author: mongoose.Types.ObjectId
  category: string
  tags: string[]
  status: "draft" | "published" | "archived"
  publishedAt?: Date
  views: number
  likesCount: number
  commentsCount: number
  seoTitle?: string
  seoDescription?: string
  seoKeywords?: string[]
  createdAt: Date
  updatedAt: Date
}

const blogPostSchema = new Schema<IBlogPost>(
  {
    title: {
      type: String,
      required: [true, "Título é obrigatório"],
      trim: true,
      maxlength: [200, "Título não pode ter mais de 200 caracteres"],
    },
    slug: {
      type: String,
      required: [true, "Slug é obrigatório"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug inválido. Use apenas letras, números e hífens"],
    },
    excerpt: {
      type: String,
      required: [true, "Resumo é obrigatório"],
      trim: true,
      maxlength: [500, "Resumo não pode ter mais de 500 caracteres"],
    },
    content: {
      type: String,
      required: [true, "Conteúdo é obrigatório"],
    },
    featuredImage: {
      type: String,
      trim: true,
    },
    thumbnailPositionX: {
      type: Number,
      default: 50,
      min: 0,
      max: 100,
    },
    thumbnailPositionY: {
      type: Number,
      default: 50,
      min: 0,
      max: 100,
    },
    thumbnailZoom: {
      type: Number,
      default: 100,
      min: 100,
      max: 300,
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Autor é obrigatório"],
      index: true,
    },
    category: {
      type: String,
      required: [true, "Categoria é obrigatória"],
      trim: true,
      enum: [
        "psicologia",
        "nutricao",
        "medicina",
        "odontologia",
        "gestao",
        "tecnologia",
        "dicas",
        "noticias",
        "geral"
      ],
      default: "geral",
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (tags: string[]) => tags.length <= 10,
        message: "Máximo de 10 tags permitidas",
      },
    },
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
      index: true,
    },
    publishedAt: {
      type: Date,
      index: true,
    },
    views: {
      type: Number,
      default: 0,
      min: 0,
    },
    likesCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    commentsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    seoTitle: {
      type: String,
      trim: true,
      maxlength: [60, "SEO Title não pode ter mais de 60 caracteres"],
    },
    seoDescription: {
      type: String,
      trim: true,
      maxlength: [160, "SEO Description não pode ter mais de 160 caracteres"],
    },
    seoKeywords: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  },
)

// Índices para otimização de buscas
blogPostSchema.index({ slug: 1 }, { unique: true })
blogPostSchema.index({ status: 1, publishedAt: -1 })
blogPostSchema.index({ author: 1, createdAt: -1 })
blogPostSchema.index({ category: 1, status: 1 })
blogPostSchema.index({ tags: 1 })
blogPostSchema.index({ createdAt: -1 })

// Middleware para gerar slug automaticamente se não fornecido
blogPostSchema.pre("save", function (next) {
  if (this.isModified("title") && !this.slug) {
    this.slug = this.title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "") // Remove acentos
      .replace(/[^a-z0-9]+/g, "-") // Substitui espaços e caracteres especiais por hífen
      .replace(/^-+|-+$/g, "") // Remove hífens do início e fim
  }
  
  // Se status mudou para published e não tem publishedAt, definir agora
  if (this.isModified("status") && this.status === "published" && !this.publishedAt) {
    this.publishedAt = new Date()
  }
  
  next()
})

export const BlogPost = mongoose.model<IBlogPost>("BlogPost", blogPostSchema)

