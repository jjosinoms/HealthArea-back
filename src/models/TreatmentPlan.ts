import mongoose, { type Document, Schema } from "mongoose"
import { EncryptionService } from "../services/encryptionService"

export interface ITreatmentPlan extends Document {
  patientId: mongoose.Types.ObjectId
  psychologistId: mongoose.Types.ObjectId
  startDate: Date
  endDate?: Date
  planName: string
  objectives: Array<{
    objective: string
    status: "pending" | "in_progress" | "completed" | "cancelled"
    targetDate?: Date
    completedDate?: Date
  }>
  interventions: Array<{
    intervention: string
    frequency: string
    duration?: string
    status: "pending" | "in_progress" | "completed" | "cancelled"
    notes?: string
  }>
  techniques?: string[] // Técnicas utilizadas (ex: TCC, Psicanálise, etc.)
  approach?: string // Abordagem terapêutica
  goals?: string
  progressNotes?: string
  status: "active" | "completed" | "cancelled" | "paused" | "inactive"
  observations?: string
  createdAt: Date
  updatedAt: Date
}

const treatmentPlanSchema = new Schema<ITreatmentPlan>(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Paciente é obrigatório"],
    },
    psychologistId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Psicólogo é obrigatório"],
    },
    startDate: {
      type: Date,
      required: [true, "Data de início é obrigatória"],
      default: Date.now,
    },
    endDate: {
      type: Date,
    },
    planName: {
      type: String,
      required: [true, "Nome do plano é obrigatório"],
      trim: true,
      maxlength: [200, "Nome do plano não pode ter mais de 200 caracteres"],
    },
    objectives: [
      {
        objective: {
          type: String,
          required: [true, "Objetivo é obrigatório"],
          trim: true,
          maxlength: [500, "Objetivo não pode ter mais de 500 caracteres"],
        },
        status: {
          type: String,
          enum: ["pending", "in_progress", "completed", "cancelled"],
          default: "pending",
        },
        targetDate: {
          type: Date,
        },
        completedDate: {
          type: Date,
        },
      },
    ],
    interventions: [
      {
        intervention: {
          type: String,
          required: [true, "Intervenção é obrigatória"],
          trim: true,
          maxlength: [500, "Intervenção não pode ter mais de 500 caracteres"],
        },
        frequency: {
          type: String,
          required: [true, "Frequência é obrigatória"],
          trim: true,
        },
        duration: {
          type: String,
          trim: true,
        },
        status: {
          type: String,
          enum: ["pending", "in_progress", "completed", "cancelled"],
          default: "pending",
        },
        notes: {
          type: String,
          maxlength: [1000, "Observações não podem ter mais de 1000 caracteres"],
        },
      },
    ],
    techniques: {
      type: [String],
      default: [],
    },
    approach: {
      type: String,
      trim: true,
      maxlength: [200, "Abordagem não pode ter mais de 200 caracteres"],
    },
    goals: {
      type: String,
      maxlength: [2000, "Metas não podem ter mais de 2000 caracteres"],
    },
    progressNotes: {
      type: String,
      maxlength: [4000, "Notas de progresso não podem ter mais de 4000 caracteres"],
    },
    status: {
      type: String,
      enum: ["active", "completed", "cancelled", "paused", "inactive"],
      default: "active",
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
treatmentPlanSchema.pre('save', function(next) {
  try {
    const fieldsToEncrypt = ['goals', 'progressNotes', 'observations'];
    
    for (const field of fieldsToEncrypt) {
      const value = (this as any)[field];
      if (value && typeof value === 'string' && !EncryptionService.isEncrypted(value)) {
        (this as any)[field] = EncryptionService.encrypt(value);
      }
    }
    
    if (this.interventions && Array.isArray(this.interventions)) {
      this.interventions.forEach((intervention: any) => {
        if (intervention.notes && typeof intervention.notes === 'string' && !EncryptionService.isEncrypted(intervention.notes)) {
          intervention.notes = EncryptionService.encrypt(intervention.notes);
        }
      });
    }
    
    next();
  } catch (error) {
    console.error('🚨 Erro na criptografia do plano de tratamento:', error);
    next(error as Error);
  }
});

// 🔓 MIDDLEWARE DE DESCRIPTOGRAFIA
treatmentPlanSchema.post(['find', 'findOne', 'findOneAndUpdate'], function(docs) {
  try {
    if (!docs) return;
    
    const documents = Array.isArray(docs) ? docs : [docs];
    const fieldsToDecrypt = ['goals', 'progressNotes', 'observations'];
    
    documents.forEach(doc => {
      if (doc && typeof doc === 'object') {
        for (const field of fieldsToDecrypt) {
          if (doc[field] && typeof doc[field] === 'string' && EncryptionService.isEncrypted(doc[field])) {
            doc[field] = EncryptionService.decrypt(doc[field]);
          }
        }
        
        if (doc.interventions && Array.isArray(doc.interventions)) {
          doc.interventions.forEach((intervention: any) => {
            if (intervention.notes && typeof intervention.notes === 'string' && EncryptionService.isEncrypted(intervention.notes)) {
              intervention.notes = EncryptionService.decrypt(intervention.notes);
            }
          });
        }
      }
    });
  } catch (error) {
    console.error('🚨 Erro na descriptografia do plano de tratamento:', error);
  }
});

// Indexes
treatmentPlanSchema.index({ patientId: 1, startDate: -1 })
treatmentPlanSchema.index({ psychologistId: 1, status: 1 })

export default mongoose.model<ITreatmentPlan>("TreatmentPlan", treatmentPlanSchema)

