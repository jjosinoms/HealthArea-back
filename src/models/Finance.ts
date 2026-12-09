
import mongoose, { Schema, Document, Types } from "mongoose";

export interface IFinance extends Document {
  description: string;
  value: number;
  tipo: "receita" | "despesa";
  status: "pago" | "pendente" | "em análise";
  date: Date;
  category?: string;
  client?: Types.ObjectId; // referência ao paciente
  sessionId?: Types.ObjectId; // referência à sessão/consulta
  userId: Types.ObjectId; // referência ao usuário que criou
  observacoes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const financeSchema = new Schema<IFinance>({
  description: { type: String, required: true },
  value: { type: Number, required: true },
  tipo: { type: String, enum: ["receita", "despesa"], required: true },
  status: { type: String, enum: ["pago", "pendente", "em análise"], default: "pendente" },
  date: { type: Date, required: true },
  category: { type: String, default: "consulta" },
  client: { type: Schema.Types.ObjectId, ref: "Patient" },
  sessionId: { type: Schema.Types.ObjectId, ref: "Session" },
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  observacoes: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },

});

// Sincroniza status de pagamento com Session ao atualizar Finance
import Session from './Session';
financeSchema.post('findOneAndUpdate', async function(doc) {
  if (doc && doc.status === 'pago' && doc.sessionId) {
    try {
      await Session.findByIdAndUpdate(doc.sessionId, {
        status: 'completed',
        paymentStatus: 'paid'
      });
    } catch (e) {
      console.error('[Finance] Erro ao sincronizar pagamento com Session:', e);
    }
  }
});

export default mongoose.models.Finance || mongoose.model<IFinance>("Finance", financeSchema);
