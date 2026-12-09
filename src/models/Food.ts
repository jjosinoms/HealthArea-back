import mongoose, { type Document, Schema } from "mongoose"

export interface IFood extends Document {
  name: string
  nameVariations?: string[] // Nomes alternativos/comuns
  category: "cereals" | "legumes" | "fruits" | "vegetables" | "meat" | "dairy" | "oils" | "nuts" | "beverages" | "others"
  // Valores nutricionais por 100g (base TACO/FAO/DRI)
  calories: number // kcal
  proteins: number // g
  carbs: number // g
  fats: number // g
  fiber?: number // g
  sodium?: number // mg
  calcium?: number // mg
  iron?: number // mg
  vitaminA?: number // mcg
  vitaminC?: number // mg
  // Informações adicionais
  preparation?: string // "cru", "cozido", "grelhado", "assado", etc.
  unit: string // Unidade padrão: "g", "ml", "unidade"
  commonPortions?: Array<{
    description: string // "1 colher de sopa", "1 xícara", "1 unidade média"
    quantity: number // quantidade na unidade padrão
    unit: string
  }>
  source: "TACO" | "FAO" | "DRI" | "GUIA_ALIMENTAR" | "CUSTOM"
  isActive: boolean
  tags?: string[] // Tags para busca: "vegano", "sem glúten", "rico em proteína", etc.
  createdAt: Date
  updatedAt: Date
}

const foodSchema = new Schema<IFood>(
  {
    name: {
      type: String,
      required: [true, "Nome do alimento é obrigatório"],
      trim: true,
      index: true,
    },
    nameVariations: {
      type: [String],
      default: [],
    },
    category: {
      type: String,
      enum: ["cereals", "legumes", "fruits", "vegetables", "meat", "dairy", "oils", "nuts", "beverages", "others"],
      required: [true, "Categoria é obrigatória"],
      index: true,
    },
    calories: {
      type: Number,
      required: [true, "Calorias são obrigatórias"],
      min: 0,
    },
    proteins: {
      type: Number,
      required: [true, "Proteínas são obrigatórias"],
      min: 0,
    },
    carbs: {
      type: Number,
      required: [true, "Carboidratos são obrigatórios"],
      min: 0,
    },
    fats: {
      type: Number,
      required: [true, "Gorduras são obrigatórias"],
      min: 0,
    },
    fiber: {
      type: Number,
      min: 0,
    },
    sodium: {
      type: Number,
      min: 0,
    },
    calcium: {
      type: Number,
      min: 0,
    },
    iron: {
      type: Number,
      min: 0,
    },
    vitaminA: {
      type: Number,
      min: 0,
    },
    vitaminC: {
      type: Number,
      min: 0,
    },
    preparation: {
      type: String,
      trim: true,
    },
    unit: {
      type: String,
      default: "g",
      enum: ["g", "kg", "ml", "l", "unidade"],
    },
    commonPortions: [{
      description: {
        type: String,
        required: true,
      },
      quantity: {
        type: Number,
        required: true,
        min: 0,
      },
      unit: {
        type: String,
        required: true,
      },
    }],
    source: {
      type: String,
      enum: ["TACO", "FAO", "DRI", "GUIA_ALIMENTAR", "CUSTOM"],
      default: "TACO",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
  },
  {
    timestamps: true,
  },
)

// Índices para busca eficiente
foodSchema.index({ name: "text", nameVariations: "text", tags: "text" })
foodSchema.index({ category: 1, isActive: 1 })
foodSchema.index({ tags: 1 })

export default mongoose.model<IFood>("Food", foodSchema)

