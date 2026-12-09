import mongoose, { type Document, Schema } from "mongoose"
import { EncryptionService, SENSITIVE_FIELDS } from "../services/encryptionService"

export interface IPatient extends Document {
  name: string
  email?: string
  phone?: string
  birthDate?: Date
  address?: string
  emergencyContact?: string
  status: "active" | "inactive"
  // Support for all professional types
  psychologistId?: mongoose.Types.ObjectId // Legacy field for backward compatibility
  professionalId: mongoose.Types.ObjectId // Generic field for all professionals
  professionalType: "psychologist" | "doctor" | "dentist" | "nutritionist"
  notes?: string
  tags?: string[]
  createdAt: Date
  updatedAt: Date
}

const patientSchema = new Schema<IPatient>(
  {
    name: {
      type: String,
      required: [true, "Nome é obrigatório"],
      trim: true,
      maxlength: [200, "Nome não pode ter mais de 200 caracteres"], // Aumentado para acomodar criptografia
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      // Removida validação de email aqui pois será validada antes da criptografia
    },
    phone: {
      type: String,
      trim: true,
      // Removida validação de telefone aqui pois será validada antes da criptografia
    },
    birthDate: {
      type: Date,
      validate: {
        validator: (v: Date) => !v || v <= new Date(),
        message: "Data de nascimento não pode ser no futuro",
      },
    },
    address: {
      type: String,
      trim: true,
      maxlength: [600, "Endereço não pode ter mais de 600 caracteres"], // Aumentado para acomodar criptografia
    },
    emergencyContact: {
      type: String,
      trim: true,
      maxlength: [400, "Contato de emergência não pode ter mais de 400 caracteres"], // Aumentado para acomodar criptografia
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
    // Legacy field for backward compatibility
    psychologistId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    // Generic fields for all professionals
    professionalId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Profissional é obrigatório"],
    },
    professionalType: {
      type: String,
      enum: ["psychologist", "doctor", "dentist", "nutritionist"],
      required: [true, "Tipo de profissional é obrigatório"],
    },
    notes: {
      type: String,
      maxlength: [2000, "Observações não podem ter mais de 2000 caracteres"], // Aumentado para acomodar criptografia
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

// 🔒 MIDDLEWARE DE CRIPTOGRAFIA - Criptografa antes de salvar
patientSchema.pre('save', function(next) {
  try {
    console.log('🔒 Criptografando dados sensíveis do paciente...');
    
    // Validar campos antes da criptografia
    if (this.email && this.email.trim() !== '') {
      const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;
      if (!emailRegex.test(this.email)) {
        throw new Error('Email inválido');
      }
    }
    
    if (this.phone && this.phone.trim() !== '') {
      const phoneRegex = /^\(\d{2}\) \d{4,5}-\d{4}$/;
      if (!phoneRegex.test(this.phone)) {
        throw new Error('Telefone deve estar no formato (XX) XXXXX-XXXX');
      }
    }
    
    // Criptografar campos sensíveis apenas se ainda não estiverem criptografados
    for (const field of [...SENSITIVE_FIELDS.PATIENT]) {
      const value = (this as any)[field];
      if (value && typeof value === 'string' && !EncryptionService.isEncrypted(value)) {
        (this as any)[field] = EncryptionService.encrypt(value);
        console.log(`🔐 Campo ${field} criptografado`);
      }
    }
    
    next();
  } catch (error) {
    console.error('🚨 Erro na criptografia:', error);
    next(error as Error);
  }
});

// 🔒 MIDDLEWARE DE CRIPTOGRAFIA - Para findOneAndUpdate
patientSchema.pre(['findOneAndUpdate', 'updateOne', 'updateMany'], function(next) {
  try {
    const update = this.getUpdate() as any;
    
    if (update && typeof update === 'object') {
      // Tratar tanto update direto quanto $set
      const updateData = update.$set || update;
      
      // Otimização: Se só está atualizando status, não precisa processar criptografia
      const isStatusOnlyUpdate = Object.keys(updateData).length === 1 && updateData.status !== undefined;
      if (isStatusOnlyUpdate) {
        return next(); // Pular processamento de criptografia para atualizações de status apenas
      }
      
      // Validar email se está sendo atualizado
      if (updateData.email && updateData.email.trim() !== '') {
        const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;
        if (!emailRegex.test(updateData.email)) {
          throw new Error('Email inválido');
        }
      }
      
      // Validar telefone se está sendo atualizado
      if (updateData.phone && updateData.phone.trim() !== '') {
        const phoneRegex = /^\(\d{2}\) \d{4,5}-\d{4}$/;
        if (!phoneRegex.test(updateData.phone)) {
          throw new Error('Telefone deve estar no formato (XX) XXXXX-XXXX');
        }
      }
      
      // Criptografar campos sensíveis apenas se estiverem sendo atualizados
      for (const field of [...SENSITIVE_FIELDS.PATIENT]) {
        if (updateData[field] && typeof updateData[field] === 'string' && !EncryptionService.isEncrypted(updateData[field])) {
          updateData[field] = EncryptionService.encrypt(updateData[field]);
        }
      }
    }
    
    next();
  } catch (error) {
    console.error('🚨 Erro na criptografia durante update:', error);
    next(error as Error);
  }
});

// 🔓 MIDDLEWARE DE DESCRIPTOGRAFIA - Descriptografa após buscar
patientSchema.post(['find', 'findOne', 'findOneAndUpdate'], function(docs) {
  try {
    if (!docs) return;
    
    const documents = Array.isArray(docs) ? docs : [docs];
    
    documents.forEach(doc => {
      if (doc && typeof doc === 'object') {
        console.log('🔓 Descriptografando dados sensíveis do paciente...');
        
        for (const field of [...SENSITIVE_FIELDS.PATIENT]) {
          if (doc[field] && typeof doc[field] === 'string' && EncryptionService.isEncrypted(doc[field])) {
            doc[field] = EncryptionService.decrypt(doc[field]);
            console.log(`🔑 Campo ${field} descriptografado`);
          }
        }
      }
    });
  } catch (error) {
    console.error('🚨 Erro na descriptografia:', error);
    // Não lançar erro para não quebrar a consulta
  }
});

// 🔓 MÉTODO PARA DESCRIPTOGRAFAR MANUALMENTE
patientSchema.methods.decrypt = function() {
  const decrypted = this.toObject();
  return EncryptionService.decryptSensitiveFields(decrypted, [...SENSITIVE_FIELDS.PATIENT]);
};

// 🔒 MÉTODO PARA VERIFICAR SE ESTÁ CRIPTOGRAFADO
patientSchema.methods.isEncrypted = function(field: string) {
  return EncryptionService.isEncrypted((this as any)[field]);
};

// Indexes for better query performance
patientSchema.index({ psychologistId: 1, status: 1 }) // Legacy index
patientSchema.index({ professionalId: 1, professionalType: 1, status: 1 }) // New index for all professionals
// Nota: Removemos índices em campos criptografados pois não são eficientes para busca
patientSchema.index({ createdAt: -1 })
patientSchema.index({ updatedAt: -1 })

export default mongoose.model<IPatient>("Patient", patientSchema)
