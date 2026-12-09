import mongoose from 'mongoose';
import { INotification } from '../interfaces/notification.interface';

const notificationSchema = new mongoose.Schema<INotification>(
  {
    userId: {
      type: String,
      required: true,
      index: true
    },
    type: {
      type: String,
      required: true,
      enum: ['session_scheduled', 'session_updated', 'session_cancelled', 'payment_received', 'system', 'admin_message']
    },
    title: {
      type: String,
      required: true
    },
    message: {
      type: String,
      required: true
    },
    read: {
      type: Boolean,
      default: false
    },
    data: {
      sessionId: String,
      patientId: String,
      date: Date,
      time: String,
      paymentStatus: String
    }
  },
  {
    timestamps: true
  }
);

// Índice composto para consultas comuns
notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });

export default mongoose.model<INotification>('Notification', notificationSchema);