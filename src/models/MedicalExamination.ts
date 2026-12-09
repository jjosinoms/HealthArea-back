import mongoose, { type Document, Schema } from "mongoose"
import { EncryptionService, SENSITIVE_FIELDS } from "../services/encryptionService"

export interface IMedicalExamination extends Document {
  patientId: mongoose.Types.ObjectId
  doctorId: mongoose.Types.ObjectId
  date: Date
  examinationType: string // Ex: "Sangue", "Urina", "Raio-X", etc.
  examinationName: string
  laboratory?: string
  requestedDate?: Date
  performedDate?: Date
  results?: string
  resultsFile?: string // URL ou path do arquivo
  observations?: string
  status: "requested" | "performed" | "results_received" | "cancelled"
  createdAt: Date
  updatedAt: Date
}

const medicalExaminationSchema = new Schema<IMedicalExamination>(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Paciente é obrigatório"],
    },
    doctorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Médico é obrigatório"],
    },
    date: {
      type: Date,
      required: [true, "Data é obrigatória"],
      default: Date.now,
    },
    examinationType: {
      type: String,
      required: [true, "Tipo de exame é obrigatório"],
      trim: true,
    },
    examinationName: {
      type: String,
      required: [true, "Nome do exame é obrigatório"],
      trim: true,
    },
    laboratory: {
      type: String,
      trim: true,
    },
    requestedDate: {
      type: Date,
    },
    performedDate: {
      type: Date,
    },
    results: {
      type: String,
      maxlength: [5000, "Resultados não podem ter mais de 5000 caracteres"],
    },
    resultsFile: {
      type: String,
      trim: true,
    },
    observations: {
      type: String,
      maxlength: [2000, "Observações não podem ter mais de 2000 caracteres"],
    },
    status: {
      type: String,
      enum: ["requested", "performed", "results_received", "cancelled"],
      default: "requested",
    },
  },
  {
    timestamps: true,
  },
)

// 🔒 MIDDLEWARE DE CRIPTOGRAFIA
medicalExaminationSchema.pre('save', function(next) {
  try {
    console.log('🔒 Criptografando dados sensíveis do exame...');
    
    const fieldsToEncrypt = ['results', 'observations'];
    for (const field of fieldsToEncrypt) {
      const value = (this as any)[field];
      if (value && typeof value === 'string' && !EncryptionService.isEncrypted(value)) {
        (this as any)[field] = EncryptionService.encrypt(value);
      }
    }
    
    next();
  } catch (error) {
    console.error('🚨 Erro na criptografia do exame:', error);
    next(error as Error);
  }
});

// 🔓 MIDDLEWARE DE DESCRIPTOGRAFIA
medicalExaminationSchema.post(['find', 'findOne', 'findOneAndUpdate'], function(docs) {
  try {
    if (!docs) return;
    
    const documents = Array.isArray(docs) ? docs : [docs];
    
    documents.forEach(doc => {
      if (doc && typeof doc === 'object') {
        const fieldsToDecrypt = ['results', 'observations'];
        for (const field of fieldsToDecrypt) {
          if (doc[field] && typeof doc[field] === 'string' && EncryptionService.isEncrypted(doc[field])) {
            doc[field] = EncryptionService.decrypt(doc[field]);
          }
        }
      }
    });
  } catch (error) {
    console.error('🚨 Erro na descriptografia do exame:', error);
  }
});

// Indexes
medicalExaminationSchema.index({ patientId: 1, date: -1 })
medicalExaminationSchema.index({ doctorId: 1, date: -1 })
medicalExaminationSchema.index({ status: 1 })

export default mongoose.model<IMedicalExamination>("MedicalExamination", medicalExaminationSchema)

