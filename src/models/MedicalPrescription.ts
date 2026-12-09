import mongoose, { type Document, Schema } from "mongoose"
import { EncryptionService, SENSITIVE_FIELDS } from "../services/encryptionService"

export interface IMedicalPrescription extends Document {
  patientId: mongoose.Types.ObjectId
  doctorId: mongoose.Types.ObjectId
  date: Date
  prescriptionNumber?: string
  medications: Array<{
    name: string
    dosage: string
    frequency: string
    duration: string
    instructions?: string
  }>
  observations?: string
  validity?: Date
  createdAt: Date
  updatedAt: Date
}

const medicalPrescriptionSchema = new Schema<IMedicalPrescription>(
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
    prescriptionNumber: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    medications: [
      {
        name: {
          type: String,
          required: [true, "Nome do medicamento é obrigatório"],
          trim: true,
        },
        dosage: {
          type: String,
          required: [true, "Dosagem é obrigatória"],
          trim: true,
        },
        frequency: {
          type: String,
          required: [true, "Frequência é obrigatória"],
          trim: true,
        },
        duration: {
          type: String,
          required: [true, "Duração é obrigatória"],
          trim: true,
        },
        instructions: {
          type: String,
          trim: true,
          maxlength: [500, "Instruções não podem ter mais de 500 caracteres"],
        },
      },
    ],
    observations: {
      type: String,
      maxlength: [2000, "Observações não podem ter mais de 2000 caracteres"],
    },
    validity: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
)

// 🔒 MIDDLEWARE DE CRIPTOGRAFIA
medicalPrescriptionSchema.pre('save', function(next) {
  try {
    console.log('🔒 Criptografando dados sensíveis da prescrição...');
    
    // Criptografar campos sensíveis
    if (this.observations && typeof this.observations === 'string' && !EncryptionService.isEncrypted(this.observations)) {
      const encrypted = EncryptionService.encrypt(this.observations);
      if (encrypted) {
        this.observations = encrypted;
      }
    }
    
    // Criptografar instruções dos medicamentos
    if (this.medications && Array.isArray(this.medications)) {
      this.medications.forEach((med: any) => {
        if (med.instructions && typeof med.instructions === 'string' && !EncryptionService.isEncrypted(med.instructions)) {
          const encrypted = EncryptionService.encrypt(med.instructions);
          if (encrypted) {
            med.instructions = encrypted;
          }
        }
      });
    }
    
    next();
  } catch (error) {
    console.error('🚨 Erro na criptografia da prescrição:', error);
    next(error as Error);
  }
});

// 🔓 MIDDLEWARE DE DESCRIPTOGRAFIA
medicalPrescriptionSchema.post(['find', 'findOne', 'findOneAndUpdate'], function(docs) {
  try {
    if (!docs) return;
    
    const documents = Array.isArray(docs) ? docs : [docs];
    
    documents.forEach(doc => {
      if (doc && typeof doc === 'object') {
        if (doc.observations && typeof doc.observations === 'string' && EncryptionService.isEncrypted(doc.observations)) {
          doc.observations = EncryptionService.decrypt(doc.observations);
        }
        
        if (doc.medications && Array.isArray(doc.medications)) {
          doc.medications.forEach((med: any) => {
            if (med.instructions && typeof med.instructions === 'string' && EncryptionService.isEncrypted(med.instructions)) {
              med.instructions = EncryptionService.decrypt(med.instructions);
            }
          });
        }
      }
    });
  } catch (error) {
    console.error('🚨 Erro na descriptografia da prescrição:', error);
  }
});

// Indexes
medicalPrescriptionSchema.index({ patientId: 1, date: -1 })
medicalPrescriptionSchema.index({ doctorId: 1, date: -1 })
medicalPrescriptionSchema.index({ prescriptionNumber: 1 })

export default mongoose.model<IMedicalPrescription>("MedicalPrescription", medicalPrescriptionSchema)

