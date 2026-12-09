import mongoose, { Schema, Document } from "mongoose"

export interface IDevice extends Document {
  userId: mongoose.Types.ObjectId
  deviceId: string // Identificador único do dispositivo (hash de userAgent + IP)
  deviceName?: string // Nome amigável do dispositivo (ex: "Chrome no Windows")
  userAgent: string
  ipAddress: string
  location?: string // Localização aproximada (opcional, pode usar API de geolocalização)
  isTrusted: boolean // Se o dispositivo é confiável
  lastUsed: Date
  firstSeen: Date
  createdAt: Date
  updatedAt: Date
}

const deviceSchema = new Schema<IDevice>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    deviceId: {
      type: String,
      required: true,
      index: true,
    },
    deviceName: {
      type: String,
    },
    userAgent: {
      type: String,
      required: true,
    },
    ipAddress: {
      type: String,
      required: true,
    },
    location: {
      type: String,
    },
    isTrusted: {
      type: Boolean,
      default: false,
    },
    lastUsed: {
      type: Date,
      default: Date.now,
    },
    firstSeen: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
)

// Índice composto para busca rápida
deviceSchema.index({ userId: 1, deviceId: 1 }, { unique: true })

// Função para gerar deviceId único
export function generateDeviceId(userAgent: string, ipAddress: string): string {
  const crypto = require('crypto');
  const hash = crypto.createHash('sha256');
  hash.update(userAgent + ipAddress);
  return hash.digest('hex').substring(0, 32);
}

// Função para extrair nome do dispositivo do userAgent
export function extractDeviceName(userAgent: string): string {
  // Extrair informações básicas do userAgent
  let deviceName = 'Dispositivo Desconhecido';
  
  // Detectar navegador
  if (userAgent.includes('Chrome')) {
    deviceName = 'Chrome';
  } else if (userAgent.includes('Firefox')) {
    deviceName = 'Firefox';
  } else if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) {
    deviceName = 'Safari';
  } else if (userAgent.includes('Edge')) {
    deviceName = 'Edge';
  } else if (userAgent.includes('Opera')) {
    deviceName = 'Opera';
  }
  
  // Detectar sistema operacional
  if (userAgent.includes('Windows')) {
    deviceName += ' no Windows';
  } else if (userAgent.includes('Mac OS X') || userAgent.includes('Macintosh')) {
    deviceName += ' no macOS';
  } else if (userAgent.includes('Linux')) {
    deviceName += ' no Linux';
  } else if (userAgent.includes('Android')) {
    deviceName += ' no Android';
  } else if (userAgent.includes('iPhone') || userAgent.includes('iPad')) {
    deviceName += ' no iOS';
  }
  
  return deviceName;
}

const Device = mongoose.model<IDevice>("Device", deviceSchema)

export default Device

