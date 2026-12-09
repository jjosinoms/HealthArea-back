import mongoose, { type Document, Schema } from "mongoose"
import { EncryptionService, SENSITIVE_FIELDS } from "../services/encryptionService"

export interface IMedicalRecord extends Document {
  patientId: mongoose.Types.ObjectId
  // Support for all professional types
  psychologistId?: mongoose.Types.ObjectId // Legacy field
  doctorId?: mongoose.Types.ObjectId
  professionalId: mongoose.Types.ObjectId // Generic field
  professionalType: "psychologist" | "doctor"
  sessionId?: mongoose.Types.ObjectId
  date: Date
  // Fields for psychologists
  sessionNotes?: string
  evolution?: string
  diagnosis?: string
  treatmentPlan?: string
  // Fields for doctors (CFM compliant)
  chiefComplaint?: string // Queixa principal
  medicalHistory?: string
  physicalExamination?: string
  clinicalConduct?: string
  medicalEvolution?: string
  medicalDiagnosis?: string
  medicalPrescription?: string
  observations?: string
  createdAt: Date
  updatedAt: Date
}

const medicalRecordSchema = new Schema<IMedicalRecord>(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Paciente é obrigatório"],
    },
    // Legacy field for backward compatibility
    psychologistId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    doctorId: {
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
      enum: ["psychologist", "doctor"],
      required: [true, "Tipo de profissional é obrigatório"],
    },
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: "Session",
    },
    date: {
      type: Date,
      required: [true, "Data é obrigatória"],
    },
    sessionNotes: {
      type: String,
      maxlength: [4000, "Anotações da sessão não podem ter mais de 4000 caracteres"], // Aumentado para acomodar criptografia
    },
    evolution: {
      type: String,
      maxlength: [4000, "Evolução não pode ter mais de 4000 caracteres"], // Aumentado para acomodar criptografia
    },
    diagnosis: {
      type: String,
      maxlength: [1000, "Diagnóstico não pode ter mais de 1000 caracteres"], // Aumentado para acomodar criptografia
    },
    treatmentPlan: {
      type: String,
      maxlength: [4000, "Plano de tratamento não pode ter mais de 4000 caracteres"], // Aumentado para acomodar criptografia
    },
    // Fields for doctors (CFM compliant)
    chiefComplaint: {
      type: String,
      maxlength: [2000, "Queixa principal não pode ter mais de 2000 caracteres"],
    },
    medicalHistory: {
      type: String,
      maxlength: [4000, "Histórico médico não pode ter mais de 4000 caracteres"],
    },
    physicalExamination: {
      type: String,
      maxlength: [4000, "Exame físico não pode ter mais de 4000 caracteres"],
    },
    clinicalConduct: {
      type: String,
      maxlength: [4000, "Conduta clínica não pode ter mais de 4000 caracteres"],
    },
    medicalEvolution: {
      type: String,
      maxlength: [4000, "Evolução médica não pode ter mais de 4000 caracteres"],
    },
    medicalDiagnosis: {
      type: String,
      maxlength: [2000, "Diagnóstico médico não pode ter mais de 2000 caracteres"],
    },
    medicalPrescription: {
      type: String,
      maxlength: [2000, "Prescrição médica não pode ter mais de 2000 caracteres"],
    },
    observations: {
      type: String,
      maxlength: [2000, "Observações não podem ter mais de 2000 caracteres"], // Aumentado para acomodar criptografia
    },
  },
  {
    timestamps: true,
  },
)

// 🔒 MIDDLEWARE DE CRIPTOGRAFIA - Criptografa antes de salvar
medicalRecordSchema.pre('save', function(next) {
  try {
    console.log('🔒 Criptografando dados sensíveis do prontuário...');
    
    // Campos sensíveis para psicólogos e médicos
    const fieldsToEncrypt = [
      ...SENSITIVE_FIELDS.MEDICAL_RECORD,
      'chiefComplaint', 'medicalHistory', 'physicalExamination',
      'clinicalConduct', 'medicalEvolution', 'medicalDiagnosis', 'medicalPrescription'
    ];
    
    for (const field of fieldsToEncrypt) {
      const value = (this as any)[field];
      if (value && typeof value === 'string' && !EncryptionService.isEncrypted(value)) {
        (this as any)[field] = EncryptionService.encrypt(value);
        console.log(`🔐 Campo ${field} criptografado`);
      }
    }
    
    next();
  } catch (error) {
    console.error('🚨 Erro na criptografia do prontuário:', error);
    next(error as Error);
  }
});

// 🔒 MIDDLEWARE DE CRIPTOGRAFIA - Para findOneAndUpdate
medicalRecordSchema.pre(['findOneAndUpdate', 'updateOne', 'updateMany'], function(next) {
  try {
    const update = this.getUpdate() as any;
    
    if (update && typeof update === 'object') {
      // Tratar tanto update direto quanto $set
      const updateData = update.$set || update;
      
      // Campos sensíveis para psicólogos e médicos
      const fieldsToEncrypt = [
        ...SENSITIVE_FIELDS.MEDICAL_RECORD,
        'chiefComplaint', 'medicalHistory', 'physicalExamination',
        'clinicalConduct', 'medicalEvolution', 'medicalDiagnosis', 'medicalPrescription'
      ];
      
      for (const field of fieldsToEncrypt) {
        if (updateData[field] && typeof updateData[field] === 'string' && !EncryptionService.isEncrypted(updateData[field])) {
          updateData[field] = EncryptionService.encrypt(updateData[field]);
          console.log(`🔐 Campo ${field} criptografado na atualização`);
        }
      }
    }
    
    next();
  } catch (error) {
    console.error('🚨 Erro na criptografia durante update do prontuário:', error);
    next(error as Error);
  }
});

// 🔓 MIDDLEWARE DE DESCRIPTOGRAFIA - Descriptografa após buscar
medicalRecordSchema.post(['find', 'findOne', 'findOneAndUpdate'], function(docs) {
  try {
    if (!docs) return;
    
    const documents = Array.isArray(docs) ? docs : [docs];
    
    documents.forEach(doc => {
      if (doc && typeof doc === 'object') {
        console.log('🔓 Descriptografando dados sensíveis do prontuário...');
        
        // Campos sensíveis para psicólogos e médicos
        const fieldsToDecrypt = [
          ...SENSITIVE_FIELDS.MEDICAL_RECORD,
          'chiefComplaint', 'medicalHistory', 'physicalExamination',
          'clinicalConduct', 'medicalEvolution', 'medicalDiagnosis', 'medicalPrescription'
        ];
        
        for (const field of fieldsToDecrypt) {
          if (doc[field] && typeof doc[field] === 'string' && EncryptionService.isEncrypted(doc[field])) {
            doc[field] = EncryptionService.decrypt(doc[field]);
            console.log(`🔑 Campo ${field} descriptografado`);
          }
        }
      }
    });
  } catch (error) {
    console.error('🚨 Erro na descriptografia do prontuário:', error);
    // Não lançar erro para não quebrar a consulta
  }
});

// 🔓 MÉTODO PARA DESCRIPTOGRAFAR MANUALMENTE
medicalRecordSchema.methods.decrypt = function() {
  const decrypted = this.toObject();
  return EncryptionService.decryptSensitiveFields(decrypted, [...SENSITIVE_FIELDS.MEDICAL_RECORD]);
};

// 🔒 MÉTODO PARA VERIFICAR SE ESTÁ CRIPTOGRAFADO
medicalRecordSchema.methods.isEncrypted = function(field: string) {
  return EncryptionService.isEncrypted((this as any)[field]);
};

// Indexes for better query performance
medicalRecordSchema.index({ patientId: 1, date: -1 })
medicalRecordSchema.index({ psychologistId: 1, date: -1 }) // Legacy index
medicalRecordSchema.index({ doctorId: 1, date: -1 })
medicalRecordSchema.index({ professionalId: 1, professionalType: 1, date: -1 }) // New index
medicalRecordSchema.index({ sessionId: 1 })
medicalRecordSchema.index({ createdAt: -1 })

export default mongoose.model<IMedicalRecord>("MedicalRecord", medicalRecordSchema)
