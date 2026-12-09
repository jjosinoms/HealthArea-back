import mongoose, { type Document, Schema } from "mongoose"
// (import duplicado removido)
import * as bcrypt from "bcryptjs"

export interface IUser extends Document {
  gender?: "M" | "F";
  name: string
  email: string
  password: string
  role: "psychologist" | "doctor" | "dentist" | "nutritionist" | "admin"
  profession?: "psychologist" | "doctor" | "dentist" | "nutritionist"
  // Payment and subscription fields
  subscriptionStatus: "active" | "inactive" | "suspended" | "trial"
  subscriptionExpiry: Date
  lastPaymentDate?: Date
  paymentAmount: number
  paymentMethod: "credit_card" | "pix" | "bank_transfer" | ""
  // Mercado Pago fields
  mercadoPagoPreferenceId?: string
  mercadoPagoPaymentId?: string
  mercadoPagoExternalReference?: string
  mercadoPagoPaymentLink?: string
  // Professional registration (CRM, CRP, CRO, CRN)
  professionalRegistration?: string
  // Legacy field for backward compatibility
  crp?: string
  specialization?: string
  phone?: string
  isActive: boolean
  // LGPD Consent fields
  lgpdConsent?: {
    dataProcessingConsent: boolean
    marketingConsent: boolean
    improvementConsent: boolean
    consentDate: Date
    ipAddress: string
  }
  // Password reset fields
  resetPasswordToken?: string
  resetPasswordExpires?: Date
  createdAt: Date
  updatedAt: Date
  comparePassword(candidatePassword: string): Promise<boolean>
}

const userSchema = new Schema<IUser>({
    gender: {
      type: String,
      enum: ["M", "F"],
      required: false,
      default: undefined,
      description: "Gênero do usuário para exibir Dr./Dra. no dashboard (M = masculino, F = feminino)",
    },
    name: {
      type: String,
      required: [true, "Nome é obrigatório"],
      trim: true,
      maxlength: [100, "Nome não pode ter mais de 100 caracteres"],
    },
    email: {
      type: String,
      required: [true, "Email é obrigatório"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, "Email inválido"],
    },
    password: {
      type: String,
      required: [true, "Senha é obrigatória"],
      minlength: [6, "Senha deve ter pelo menos 6 caracteres"],
      select: false,
    },
    role: {
      type: String,
      enum: ["psychologist", "doctor", "dentist", "nutritionist", "admin"],
      default: "psychologist",
    },
    profession: {
      type: String,
      enum: ["psychologist", "doctor", "dentist", "nutritionist"],
      required: function (this: IUser) {
        return this.role !== "admin";
      },
    },
    // Payment and subscription fields
    subscriptionStatus: {
      type: String,
      enum: ["active", "inactive", "suspended", "trial"],
      default: "trial",
    },
    subscriptionExpiry: {
      type: Date,
      default: function() {
        // 30 days trial for new users
        return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      }
    },
    lastPaymentDate: {
      type: Date,
    },
    paymentAmount: {
      type: Number,
      default: 0,
    },
    paymentMethod: {
      type: String,
      enum: ["credit_card", "pix", "bank_transfer", ""],
      default: "",
    },
    // Mercado Pago fields
    mercadoPagoPreferenceId: {
      type: String,
      required: false,
    },
    mercadoPagoPaymentId: {
      type: String,
      required: false,
    },
    mercadoPagoExternalReference: {
      type: String,
      required: false,
    },
    mercadoPagoPaymentLink: {
      type: String,
      required: false,
    },
    professionalRegistration: {
      type: String,
      required: false, // Não é mais obrigatório
      validate: {
        validator: function (this: IUser, v: string) {
          if (!v) return this.role === "admin";
          
          // Validação baseada na profissão
          if (this.profession === "psychologist" || this.role === "psychologist") {
            // CRP: Aceita "XX/XXXXX" ou "CRP XX/XXXXX" (ex: 12/22222 ou CRP 05/53313)
            return /^(CRP\s?)?\d{2}\/\d{5}$/.test(v);
          } else if (this.profession === "doctor") {
            // CRM: UF + números (formato varia por estado)
            return /^(CRM\s?)?[A-Z]{2}\s?\d{4,6}$/.test(v.toUpperCase());
          } else if (this.profession === "dentist") {
            // CRO: UF + números (formato varia por estado)
            return /^(CRO\s?)?[A-Z]{2}\s?\d{4,6}$/.test(v.toUpperCase());
          } else if (this.profession === "nutritionist") {
            // CRN: X XXXXXXXX (região + números)
            return /^(CRN\s?)?\d{1}\s?\d{6,8}$/.test(v);
          }
          return true;
        },
        message: "Registro profissional inválido para a profissão selecionada",
      },
    },
    // Legacy field for backward compatibility
    crp: {
      type: String,
      required: false,
      validate: {
        validator: function (this: IUser, v: string) {
          if (!v) return true;
          if (this.role === "psychologist" || this.profession === "psychologist") {
            // Aceita "CRP XX/XXXXX" ou "XX/XXXXX"
            return /^(CRP\s?)?\d{2}\/\d{5}$/.test(v)
          }
          return true
        },
        message: "CRP deve estar no formato: XX/XXXXX ou CRP XX/XXXXX (ex: 12/22222 ou CRP 05/53313)",
      },
    },
    specialization: {
      type: String,
      maxlength: [200, "Especialização não pode ter mais de 200 caracteres"],
    },
    phone: {
      type: String,
      trim: true,
      maxlength: [20, "Telefone não pode ter mais de 20 caracteres"],
    },
    // LGPD Consent
    lgpdConsent: {
      dataProcessingConsent: {
        type: Boolean,
        required: [true, "Consentimento para tratamento de dados é obrigatório"],
      },
      marketingConsent: {
        type: Boolean,
        default: false,
      },
      improvementConsent: {
        type: Boolean,
        default: false,
      },
      consentDate: {
        type: Date,
        required: [true, "Data do consentimento é obrigatória"],
      },
      ipAddress: {
        type: String,
        required: [true, "IP de origem é obrigatório para auditoria"],
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Password reset fields
    resetPasswordToken: {
      type: String,
      select: false,
    },
    resetPasswordExpires: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete (ret as any).password
        return ret
      },
    },
  },
)

// Index for better query performance - email já tem unique: true, não precisa duplicar
userSchema.index({ role: 1, isActive: 1 })

// Hash password before saving
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next()

  try {
    console.log("[DEBUG] Valor da senha ANTES do hash (pre-save):", this.password)
    const rounds = Number.parseInt(process.env.BCRYPT_ROUNDS || "12")
    this.password = await bcrypt.hash(this.password, rounds)
    next()
  } catch (error) {
    next(error as Error)
  }
})

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password)
}

export default mongoose.model<IUser>("User", userSchema)
