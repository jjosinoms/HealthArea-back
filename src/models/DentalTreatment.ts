import mongoose, { type Document, Schema } from "mongoose"
import { EncryptionService } from "../services/encryptionService"

export interface IDentalTreatment extends Document {
  patientId: mongoose.Types.ObjectId
  dentistId: mongoose.Types.ObjectId
  dentalRecordId?: mongoose.Types.ObjectId
  treatmentName: string
  treatmentCode?: string // Código TUSS se aplicável
  startDate: Date
  endDate?: Date
  status: "planned" | "in_progress" | "completed" | "cancelled"
  sessions?: Array<{
    date: Date
    procedures: Array<{
      procedureName: string
      procedureCode?: string
      tooth?: string
      observations?: string
    }>
    materials?: Array<{
      materialId: mongoose.Types.ObjectId
      quantity: number
      unit: string
    }>
    observations?: string
  }>
  totalValue?: number
  paidValue?: number
  observations?: string
  createdAt: Date
  updatedAt: Date
}

const dentalTreatmentSchema = new Schema<IDentalTreatment>(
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
    dentalRecordId: {
      type: Schema.Types.ObjectId,
      ref: "DentalRecord",
    },
    treatmentName: {
      type: String,
      required: [true, "Nome do tratamento é obrigatório"],
      trim: true,
      maxlength: [200, "Nome do tratamento não pode ter mais de 200 caracteres"],
    },
    treatmentCode: {
      type: String,
      trim: true,
    },
    startDate: {
      type: Date,
      required: [true, "Data de início é obrigatória"],
      default: Date.now,
    },
    endDate: {
      type: Date,
    },
    status: {
      type: String,
      enum: ["planned", "in_progress", "completed", "cancelled"],
      default: "planned",
    },
    sessions: [
      {
        date: {
          type: Date,
          required: [true, "Data da sessão é obrigatória"],
        },
        procedures: [
          {
            procedureName: {
              type: String,
              required: [true, "Nome do procedimento é obrigatório"],
              trim: true,
            },
            procedureCode: {
              type: String,
              trim: true,
            },
            tooth: {
              type: String,
              trim: true,
            },
            observations: {
              type: String,
              maxlength: [500, "Observações não podem ter mais de 500 caracteres"],
            },
          },
        ],
        materials: [
          {
            materialId: {
              type: Schema.Types.ObjectId,
              ref: "DentalMaterial",
            },
            quantity: {
              type: Number,
              required: [true, "Quantidade é obrigatória"],
              min: 0,
            },
            unit: {
              type: String,
              required: [true, "Unidade é obrigatória"],
              trim: true,
            },
          },
        ],
        observations: {
          type: String,
          maxlength: [1000, "Observações não podem ter mais de 1000 caracteres"],
        },
      },
    ],
    totalValue: {
      type: Number,
      min: 0,
    },
    paidValue: {
      type: Number,
      min: 0,
    },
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
dentalTreatmentSchema.pre('save', function(next) {
  try {
    if (this.observations && typeof this.observations === 'string' && !EncryptionService.isEncrypted(this.observations)) {
      const encrypted = EncryptionService.encrypt(this.observations);
      this.observations = encrypted ?? undefined;
    }
    
    if (this.sessions && Array.isArray(this.sessions)) {
      this.sessions.forEach((session: any) => {
        if (session.observations && typeof session.observations === 'string' && !EncryptionService.isEncrypted(session.observations)) {
          const encrypted = EncryptionService.encrypt(session.observations);
          session.observations = encrypted ?? undefined;
        }
        
        if (session.procedures && Array.isArray(session.procedures)) {
          session.procedures.forEach((proc: any) => {
            if (proc.observations && typeof proc.observations === 'string' && !EncryptionService.isEncrypted(proc.observations)) {
              const encrypted = EncryptionService.encrypt(proc.observations);
              proc.observations = encrypted ?? undefined;
            }
          });
        }
      });
    }
    
    next();
  } catch (error) {
    console.error('🚨 Erro na criptografia do tratamento odontológico:', error);
    next(error as Error);
  }
});

// 🔓 MIDDLEWARE DE DESCRIPTOGRAFIA
dentalTreatmentSchema.post(['find', 'findOne', 'findOneAndUpdate'], function(docs) {
  try {
    if (!docs) return;
    
    const documents = Array.isArray(docs) ? docs : [docs];
    
    documents.forEach(doc => {
      if (doc && typeof doc === 'object') {
        if (doc.observations && typeof doc.observations === 'string' && EncryptionService.isEncrypted(doc.observations)) {
          doc.observations = EncryptionService.decrypt(doc.observations);
        }
        
        if (doc.sessions && Array.isArray(doc.sessions)) {
          doc.sessions.forEach((session: any) => {
            if (session.observations && typeof session.observations === 'string' && EncryptionService.isEncrypted(session.observations)) {
              session.observations = EncryptionService.decrypt(session.observations);
            }
            
            if (session.procedures && Array.isArray(session.procedures)) {
              session.procedures.forEach((proc: any) => {
                if (proc.observations && typeof proc.observations === 'string' && EncryptionService.isEncrypted(proc.observations)) {
                  proc.observations = EncryptionService.decrypt(proc.observations);
                }
              });
            }
          });
        }
      }
    });
  } catch (error) {
    console.error('🚨 Erro na descriptografia do tratamento odontológico:', error);
  }
});

// Indexes
dentalTreatmentSchema.index({ patientId: 1, startDate: -1 })
dentalTreatmentSchema.index({ dentistId: 1, status: 1 })
dentalTreatmentSchema.index({ dentalRecordId: 1 })

export default mongoose.model<IDentalTreatment>("DentalTreatment", dentalTreatmentSchema)

