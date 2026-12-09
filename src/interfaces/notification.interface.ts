export interface INotification {
  _id?: string;
  userId: string;
  type: 'session_scheduled' | 'session_updated' | 'session_cancelled' | 'payment_received' | 'system' | 'admin_message';
  title: string;
  message: string;
  read: boolean;
  data?: {
    sessionId?: string;
    patientId?: string;
    date?: Date;
    time?: string;
    paymentStatus?: string;
  };
  createdAt?: Date;
  updatedAt?: Date;
}