import mongoose, { type Document, Schema } from "mongoose"
import type { IFood } from "./Food"

export interface IRecipe extends Document {
  name: string
  description?: string
  category: "breakfast" | "morning_snack" | "lunch" | "afternoon_snack" | "dinner" | "supper"
  // Perfis de pacientes para os quais a receita é recomendada
  patientProfiles: Array<{
    objective?: "weight_loss" | "weight_gain" | "maintenance" | "muscle_gain"
    restrictions?: string[] // "diabetes", "hipertensão", "celíaco", "lactose", "vegano", etc.
    minCalories?: number
    maxCalories?: number
  }>
  // Ingredientes
  ingredients: Array<{
    foodId: mongoose.Types.ObjectId | IFood
    foodName: string // Nome do alimento (para referência rápida)
    quantity: number
    unit: string
    preparation?: string // "picado", "ralado", "cortado em cubos", etc.
  }>
  // Instruções de preparo
  instructions: string[]
  // Porções
  servings: number // Quantas porções rende
  // Valores nutricionais totais (calculados automaticamente)
  totalCalories?: number
  totalProteins?: number
  totalCarbs?: number
  totalFats?: number
  totalFiber?: number
  // Valores por porção (calculados automaticamente)
  caloriesPerServing?: number
  proteinsPerServing?: number
  carbsPerServing?: number
  fatsPerServing?: number
  fiberPerServing?: number
  // Informações adicionais
  prepTime?: number // Tempo de preparo em minutos
  cookTime?: number // Tempo de cozimento em minutos
  difficulty?: "easy" | "medium" | "hard"
  tags?: string[] // "rápido", "saudável", "vegano", "sem glúten", etc.
  imageUrl?: string
  isActive: boolean
  createdBy?: mongoose.Types.ObjectId // Nutricionista que criou (opcional)
  createdAt: Date
  updatedAt: Date
}

const recipeSchema = new Schema<IRecipe>(
  {
    name: {
      type: String,
      required: [true, "Nome da receita é obrigatório"],
      trim: true,
      index: true,
    },
    description: {
      type: String,
      maxlength: [500, "Descrição não pode ter mais de 500 caracteres"],
    },
    category: {
      type: String,
      enum: ["breakfast", "morning_snack", "lunch", "afternoon_snack", "dinner", "supper"],
      required: [true, "Categoria é obrigatória"],
      index: true,
    },
    patientProfiles: [{
      objective: {
        type: String,
        enum: ["weight_loss", "weight_gain", "maintenance", "muscle_gain"],
      },
      restrictions: {
        type: [String],
        default: [],
      },
      minCalories: {
        type: Number,
        min: 0,
      },
      maxCalories: {
        type: Number,
        min: 0,
      },
    }],
    ingredients: [{
      foodId: {
        type: Schema.Types.ObjectId,
        ref: "Food",
        required: true,
      },
      foodName: {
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
      preparation: {
        type: String,
        trim: true,
      },
    }],
    instructions: [{
      type: String,
      required: true,
      trim: true,
    }],
    servings: {
      type: Number,
      required: [true, "Número de porções é obrigatório"],
      min: 1,
    },
    totalCalories: {
      type: Number,
      min: 0,
    },
    totalProteins: {
      type: Number,
      min: 0,
    },
    totalCarbs: {
      type: Number,
      min: 0,
    },
    totalFats: {
      type: Number,
      min: 0,
    },
    totalFiber: {
      type: Number,
      min: 0,
    },
    caloriesPerServing: {
      type: Number,
      min: 0,
    },
    proteinsPerServing: {
      type: Number,
      min: 0,
    },
    carbsPerServing: {
      type: Number,
      min: 0,
    },
    fatsPerServing: {
      type: Number,
      min: 0,
    },
    fiberPerServing: {
      type: Number,
      min: 0,
    },
    prepTime: {
      type: Number,
      min: 0,
    },
    cookTime: {
      type: Number,
      min: 0,
    },
    difficulty: {
      type: String,
      enum: ["easy", "medium", "hard"],
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    imageUrl: {
      type: String,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  },
)

// Calcular valores nutricionais automaticamente ao salvar
recipeSchema.pre('save', async function(next) {
  try {
    if (this.ingredients && this.ingredients.length > 0) {
      const Food = mongoose.model('Food');
      
      let totalCalories = 0;
      let totalProteins = 0;
      let totalCarbs = 0;
      let totalFats = 0;
      let totalFiber = 0;

      for (const ingredient of this.ingredients) {
        const food = await Food.findById(ingredient.foodId);
        if (food) {
          // Converter quantidade para gramas se necessário
          let quantityInGrams = ingredient.quantity;
          if (ingredient.unit === 'kg') {
            quantityInGrams = ingredient.quantity * 1000;
          } else if (ingredient.unit === 'ml' || ingredient.unit === 'l') {
            // Para líquidos, assumir densidade similar à água (1ml = 1g)
            quantityInGrams = ingredient.unit === 'l' ? ingredient.quantity * 1000 : ingredient.quantity;
          }

          const factor = quantityInGrams / 100; // Valores são por 100g

          totalCalories += (food.calories || 0) * factor;
          totalProteins += (food.proteins || 0) * factor;
          totalCarbs += (food.carbs || 0) * factor;
          totalFats += (food.fats || 0) * factor;
          totalFiber += (food.fiber || 0) * factor;
        }
      }

      this.totalCalories = Math.round(totalCalories);
      this.totalProteins = Math.round(totalProteins * 10) / 10;
      this.totalCarbs = Math.round(totalCarbs * 10) / 10;
      this.totalFats = Math.round(totalFats * 10) / 10;
      this.totalFiber = totalFiber ? Math.round(totalFiber * 10) / 10 : undefined;

      // Calcular por porção
      if (this.servings && this.servings > 0) {
        this.caloriesPerServing = Math.round(this.totalCalories / this.servings);
        this.proteinsPerServing = Math.round((this.totalProteins / this.servings) * 10) / 10;
        this.carbsPerServing = Math.round((this.totalCarbs / this.servings) * 10) / 10;
        this.fatsPerServing = Math.round((this.totalFats / this.servings) * 10) / 10;
        this.fiberPerServing = this.totalFiber ? Math.round((this.totalFiber / this.servings) * 10) / 10 : undefined;
      }
    }
    next();
  } catch (error) {
    console.error('Erro ao calcular valores nutricionais da receita:', error);
    next(error as Error);
  }
});

// Índices
recipeSchema.index({ name: "text", description: "text", tags: "text" })
recipeSchema.index({ category: 1, isActive: 1 })
recipeSchema.index({ tags: 1 })
recipeSchema.index({ "patientProfiles.objective": 1 })

export default mongoose.model<IRecipe>("Recipe", recipeSchema)

