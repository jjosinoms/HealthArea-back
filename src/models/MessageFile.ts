import mongoose, { type Document, Schema } from "mongoose";

export interface IMessageFile extends Document {
  fileName: string;
  fileType: string; // MIME type
  fileSize: number; // Em bytes
  fileData: Buffer; // Dados binários do arquivo
  conversationId: mongoose.Types.ObjectId;
  uploadedBy: mongoose.Types.ObjectId; // ID do usuário que fez upload
  uploadedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const messageFileSchema = new Schema<IMessageFile>(
  {
    fileName: {
      type: String,
      required: [true, "Nome do arquivo é obrigatório"],
      trim: true,
    },
    fileType: {
      type: String,
      required: [true, "Tipo do arquivo é obrigatório"],
    },
    fileSize: {
      type: Number,
      required: [true, "Tamanho do arquivo é obrigatório"],
      min: [1, "Tamanho do arquivo deve ser maior que zero"],
      max: [10 * 1024 * 1024, "Arquivo muito grande. Máximo: 10MB"], // 10MB
    },
    fileData: {
      type: Buffer,
      required: [true, "Dados do arquivo são obrigatórios"],
    },
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
      required: [true, "ID da conversa é obrigatório"],
      index: true,
    },
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "ID do usuário é obrigatório"],
      index: true,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Índices para busca rápida e otimização
messageFileSchema.index({ conversationId: 1, uploadedAt: -1 });
messageFileSchema.index({ uploadedBy: 1, uploadedAt: -1 });
messageFileSchema.index({ fileSize: 1 }); // Para estatísticas e limpeza
messageFileSchema.index({ fileType: 1 }); // Para filtros por tipo

// Não incluir fileData por padrão em queries (economiza memória)
// fileData só será incluído quando explicitamente solicitado com .select('+fileData')
messageFileSchema.set('toJSON', {
  transform: function(doc, ret: any) {
    if (ret.fileData !== undefined) {
      delete ret.fileData; // Não incluir dados binários no JSON
    }
    return ret;
  }
});

// Configurar para que fileData não seja incluído por padrão
messageFileSchema.path('fileData').select(false);

const MessageFile = mongoose.model<IMessageFile>("MessageFile", messageFileSchema);

export default MessageFile;

