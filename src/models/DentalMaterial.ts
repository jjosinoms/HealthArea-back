import mongoose, { type Document, Schema } from "mongoose"

export interface IDentalMaterial extends Document {
  dentistId: mongoose.Types.ObjectId
  name: string
  description?: string
  category?: string // Ex: "Restauração", "Endodontia", "Ortodontia", etc.
  unit: string // Ex: "unidade", "kg", "litro", etc.
  currentStock: number
  minStock?: number // Estoque mínimo para alerta
  maxStock?: number
  costPrice?: number
  salePrice?: number
  supplier?: string
  batch?: string // Lote
  expirationDate?: Date
  location?: string // Localização no estoque
  status: "active" | "inactive" | "low_stock" | "out_of_stock"
  createdAt: Date
  updatedAt: Date
}

const dentalMaterialSchema = new Schema<IDentalMaterial>(
  {
    dentistId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Dentista é obrigatório"],
    },
    name: {
      type: String,
      required: [true, "Nome do material é obrigatório"],
      trim: true,
      maxlength: [200, "Nome não pode ter mais de 200 caracteres"],
    },
    description: {
      type: String,
      maxlength: [1000, "Descrição não pode ter mais de 1000 caracteres"],
    },
    category: {
      type: String,
      trim: true,
      maxlength: [100, "Categoria não pode ter mais de 100 caracteres"],
    },
    unit: {
      type: String,
      required: [true, "Unidade é obrigatória"],
      trim: true,
      maxlength: [50, "Unidade não pode ter mais de 50 caracteres"],
    },
    currentStock: {
      type: Number,
      required: [true, "Estoque atual é obrigatório"],
      min: 0,
      default: 0,
    },
    minStock: {
      type: Number,
      min: 0,
    },
    maxStock: {
      type: Number,
      min: 0,
    },
    costPrice: {
      type: Number,
      min: 0,
    },
    salePrice: {
      type: Number,
      min: 0,
    },
    supplier: {
      type: String,
      trim: true,
      maxlength: [200, "Fornecedor não pode ter mais de 200 caracteres"],
    },
    batch: {
      type: String,
      trim: true,
      maxlength: [100, "Lote não pode ter mais de 100 caracteres"],
    },
    expirationDate: {
      type: Date,
    },
    location: {
      type: String,
      trim: true,
      maxlength: [200, "Localização não pode ter mais de 200 caracteres"],
    },
    status: {
      type: String,
      enum: ["active", "inactive", "low_stock", "out_of_stock"],
      default: "active",
    },
  },
  {
    timestamps: true,
  },
)

// Auto-update status based on stock
dentalMaterialSchema.pre('save', function(next) {
  if (this.currentStock !== undefined) {
    if (this.currentStock === 0) {
      this.status = "out_of_stock";
    } else if (this.minStock && this.currentStock <= this.minStock) {
      this.status = "low_stock";
    } else if (this.status === "out_of_stock" || this.status === "low_stock") {
      this.status = "active";
    }
  }
  next();
});

// Indexes
dentalMaterialSchema.index({ dentistId: 1, status: 1 })
dentalMaterialSchema.index({ dentistId: 1, category: 1 })
dentalMaterialSchema.index({ name: 1 })

export default mongoose.model<IDentalMaterial>("DentalMaterial", dentalMaterialSchema)

