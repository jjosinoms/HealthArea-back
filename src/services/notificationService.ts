import { INotification } from '../interfaces/notification.interface';
import Notification from '../models/Notification';

class NotificationService {
  // Criar notificação de sistema genérica
  async createSystemNotification(
    userId: string,
    title: string,
    message: string,
    data?: any
  ): Promise<INotification> {
    return await Notification.create({
      userId,
      type: 'system',
      title,
      message,
      data,
      read: false
    });
  }

  // Criar notificação para agendamento de sessão
  async createSessionScheduledNotification(
    userId: string,
    patientName: string,
    sessionId: string,
    date: Date,
    time: string
  ): Promise<INotification> {
    return await Notification.create({
      userId,
      type: 'session_scheduled',
      title: 'Nova Sessão Agendada',
      message: `Nova sessão agendada com ${patientName} para ${date.toLocaleDateString()} às ${time}`,
      data: {
        sessionId,
        date,
        time
      },
      read: false
    });
  }

  // Criar notificação para atualização de sessão
  async createSessionUpdatedNotification(
    userId: string,
    patientName: string,
    sessionId: string,
    date: Date,
    time: string
  ): Promise<INotification> {
    return await Notification.create({
      userId,
      type: 'session_updated',
      title: 'Sessão Atualizada',
      message: `Sessão com ${patientName} atualizada para ${date.toLocaleDateString()} às ${time}`,
      data: {
        sessionId,
        date,
        time
      },
      read: false
    });
  }

  // Criar notificação para cancelamento de sessão
  async createSessionCancelledNotification(
    userId: string,
    patientName: string,
    sessionId: string
  ): Promise<INotification> {
    return await Notification.create({
      userId,
      type: 'session_cancelled',
      title: 'Sessão Cancelada',
      message: `Sessão com ${patientName} foi cancelada`,
      data: {
        sessionId
      },
      read: false
    });
  }

  // Criar notificação para pagamento recebido
  async createPaymentReceivedNotification(
    userId: string,
    patientName: string,
    sessionId: string,
    value: number
  ): Promise<INotification> {
    return await Notification.create({
      userId,
      type: 'payment_received',
      title: 'Pagamento Recebido',
      message: `Pagamento de R$ ${value.toFixed(2)} recebido de ${patientName}`,
      data: {
        sessionId,
        paymentStatus: 'paid'
      },
      read: false
    });
  }

  // Buscar notificações não lidas
  async getUnreadNotifications(userId: string): Promise<INotification[]> {
    return await Notification.find({ userId, read: false })
      .sort({ createdAt: -1 })
      .limit(50);
  }

  // Marcar notificação como lida
  async markAsRead(notificationId: string, userId: string): Promise<INotification | null> {
    return await Notification.findOneAndUpdate(
      { _id: notificationId, userId },
      { read: true },
      { new: true }
    );
  }

  // Marcar todas as notificações como lidas
  async markAllAsRead(userId: string): Promise<void> {
    await Notification.updateMany(
      { userId, read: false },
      { read: true }
    );
  }

  // Criar notificação de mensagem do admin
  async createAdminMessageNotification(
    userId: string,
    message: string,
    adminName?: string
  ): Promise<INotification> {
    return await Notification.create({
      userId,
      type: 'admin_message',
      title: adminName ? `Mensagem do Administrador (${adminName})` : 'Mensagem do Administrador',
      message,
      read: false
    });
  }
}

export const notificationService = new NotificationService();