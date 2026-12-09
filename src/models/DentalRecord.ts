import mongoose, { type Document, Schema } from "mongoose"
import { EncryptionService } from "../services/encryptionService"

export interface IDentalRecord extends Document {
  patientId: mongoose.Types.ObjectId
  dentistId: mongoose.Types.ObjectId
  date: Date
  // Anamnese odontológica
  chiefComplaint?: string // Queixa principal
  medicalHistory?: string
  medications?: string[]
  allergies?: string[]
  // Exame clínico
  extraoralExamination?: string
  intraoralExamination?: string
  periodontalExamination?: string
  occlusionExamination?: string
  // Radiografias
  radiographs?: Array<{
    type: string // Ex: "Periapical", "Oclusal", "Panorâmica", etc.
    date: Date
    file?: string // URL ou path do arquivo
    observations?: string
  }>
  // Diagnóstico
  diagnosis?: string
  treatmentPlan?: string
  // Procedimentos realizados
  procedures?: Array<{
    procedureCode?: string // Código TUSS se aplicável
    procedureName: string
    tooth?: string // Dente (ex: "18", "21", "32-37")
    date: Date
    observations?: string
  }>
  observations?: string
  createdAt: Date
  updatedAt: Date
}

const dentalRecordSchema = new Schema<IDentalRecord>(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Paciente é obrigatório"],
    },
    dentistId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Dentista é obrigatório"],
    },
    date: {
      type: Date,
      required: [true, "Data é obrigatória"],
      default: Date.now,
    },
    chiefComplaint: {
      type: String,
      maxlength: [1000, "Queixa principal não pode ter mais de 1000 caracteres"],
    },
    medicalHistory: {
      type: String,
      maxlength: [2000, "Histórico médico não pode ter mais de 2000 caracteres"],
    },
    medications: {
      type: [String],
      default: [],
    },
    allergies: {
      type: [String],
      default: [],
    },
    extraoralExamination: {
      type: String,
      maxlength: [2000, "Exame extraoral não pode ter mais de 2000 caracteres"],
    },
    intraoralExamination: {
      type: String,
      maxlength: [2000, "Exame intraoral não pode ter mais de 2000 caracteres"],
    },
    periodontalExamination: {
      type: String,
      maxlength: [2000, "Exame periodontal não pode ter mais de 2000 caracteres"],
    },
    occlusionExamination: {
      type: String,
      maxlength: [2000, "Exame de oclusão não pode ter mais de 2000 caracteres"],
    },
    radiographs: [
      {
        type: {
          type: String,
          required: [true, "Tipo de radiografia é obrigatório"],
          trim: true,
        },
        date: {
          type: Date,
          required: [true, "Data da radiografia é obrigatória"],
        },
        file: {
          type: String,
          trim: true,
        },
        observations: {
          type: String,
          maxlength: [500, "Observações não podem ter mais de 500 caracteres"],
        },
      },
    ],
    diagnosis: {
      type: String,
      maxlength: [2000, "Diagnóstico não pode ter mais de 2000 caracteres"],
    },
    treatmentPlan: {
      type: String,
      maxlength: [3000, "Plano de tratamento não pode ter mais de 3000 caracteres"],
    },
    procedures: [
      {
        procedureCode: {
          type: String,
          trim: true,
        },
        procedureName: {
          type: String,
          required: [true, "Nome do procedimento é obrigatório"],
          trim: true,
        },
        tooth: {
          type: String,
          trim: true,
        },
        date: {
          type: Date,
          required: [true, "Data do procedimento é obrigatória"],
        },
        observations: {
          type: String,
          maxlength: [1000, "Observações não podem ter mais de 1000 caracteres"],
        },
      },
    ],
    observations: {
      type: String,
      maxlength: [2000, "Observações não podem ter mais de 2000 caracteres"],
    },
  },
  {
    timestamps: true,
  },
)

// 🔒 MIDDLEWARE DE CRIPTOGRAFIA
dentalRecordSchema.pre('save', function(next) {
  try {
    const fieldsToEncrypt = [
      'chiefComplaint', 'medicalHistory', 'extraoralExamination', 
      'intraoralExamination', 'periodontalExamination', 'occlusionExamination',
      'diagnosis', 'treatmentPlan', 'observations'
    ];
    
    for (const field of fieldsToEncrypt) {
      const value = (this as any)[field];
      if (value && typeof value === 'string' && !EncryptionService.isEncrypted(value)) {
        (this as any)[field] = EncryptionService.encrypt(value);
      }
    }
    
    // Criptografar observações de radiografias e procedimentos
    if (this.radiographs && Array.isArray(this.radiographs)) {
      this.radiographs.forEach((radio: any) => {
        if (radio.observations && typeof radio.observations === 'string' && !EncryptionService.isEncrypted(radio.observations)) {
          radio.observations = EncryptionService.encrypt(radio.observations);
        }
      });
    }
    
    if (this.procedures && Array.isArray(this.procedures)) {
      this.procedures.forEach((proc: any) => {
        if (proc.observations && typeof proc.observations === 'string' && !EncryptionService.isEncrypted(proc.observations)) {
          proc.observations = EncryptionService.encrypt(proc.observations);
        }
      });
    }
    
    next();
  } catch (error) {
    console.error('🚨 Erro na criptografia do prontuário odontológico:', error);
    next(error as Error);
  }
});

// 🔓 MIDDLEWARE DE DESCRIPTOGRAFIA
dentalRecordSchema.post(['find', 'findOne', 'findOneAndUpdate'], function(docs) {
  try {
    if (!docs) return;
    
    const documents = Array.isArray(docs) ? docs : [docs];
    const fieldsToDecrypt = [
      'chiefComplaint', 'medicalHistory', 'extraoralExamination', 
      'intraoralExamination', 'periodontalExamination', 'occlusionExamination',
      'diagnosis', 'treatmentPlan', 'observations'
    ];
    
    documents.forEach(doc => {
      if (doc && typeof doc === 'object') {
        for (const field of fieldsToDecrypt) {
          if (doc[field] && typeof doc[field] === 'string' && EncryptionService.isEncrypted(doc[field])) {
            doc[field] = EncryptionService.decrypt(doc[field]);
          }
        }
        
        if (doc.radiographs && Array.isArray(doc.radiographs)) {
          doc.radiographs.forEach((radio: any) => {
            if (radio.observations && typeof radio.observations === 'string' && EncryptionService.isEncrypted(radio.observations)) {
              radio.observations = EncryptionService.decrypt(radio.observations);
            }
          });
        }
        
        if (doc.procedures && Array.isArray(doc.procedures)) {
          doc.procedures.forEach((proc: any) => {
            if (proc.observations && typeof proc.observations === 'string' && EncryptionService.isEncrypted(proc.observations)) {
              proc.observations = EncryptionService.decrypt(proc.observations);
            }
          });
        }
      }
    });
  } catch (error) {
    console.error('🚨 Erro na descriptografia do prontuário odontológico:', error);
  }
});

// Indexes
dentalRecordSchema.index({ patientId: 1, date: -1 })
dentalRecordSchema.index({ dentistId: 1, date: -1 })

export default mongoose.model<IDentalRecord>("DentalRecord", dentalRecordSchema)

