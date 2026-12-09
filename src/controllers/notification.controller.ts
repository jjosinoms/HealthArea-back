import { Request, Response } from 'express';
import { Notification } from '../models/notification.model';
import { handleError } from '../utils/error-handler.js';
import { logger } from '../utils/logger';

export const NotificationController = {
  // Buscar notificações do usuário
  async getNotifications(req: Request, res: Response) {
    try {
      const userId = req.user?._id;
      if (!userId) {
        return handleError({ status: 401, message: 'Usuário não autenticado' }, res, 'Usuário não autenticado', 401);
      }

      const notifications = await Notification.find({ userId })
        .sort({ timestamp: -1 })
        .limit(50); // Limita a 50 notificações mais recentes

      res.json({
        success: true,
        notifications
      });
      } catch (error) {
        logger.error('Erro ao buscar notificações:', error);
        handleError(error, res);
      }
  },

  // Marcar uma notificação como lida
  async markAsRead(req: Request, res: Response) {
    try {
      const userId = req.user?._id;
      const notificationId = req.params.id;

      if (!userId) {
        return handleError({ status: 401, message: 'Usuário não autenticado' }, res, 'Usuário não autenticado', 401);
      }

      const notification = await Notification.findOneAndUpdate(
        { _id: notificationId, userId },
        { $set: { read: true } },
        { new: true }
      );

      if (!notification) {
        return handleError({ status: 404, message: 'Notificação não encontrada' }, res, 'Notificação não encontrada', 404);
      }

      res.json({
        success: true,
        notification
      });
      } catch (error) {
        logger.error('Erro ao marcar notificação como lida:', error);
        handleError(error, res);
      }
  },

  // Marcar todas as notificações como lidas
  async markAllAsRead(req: Request, res: Response) {
    try {
      const userId = req.user?._id;
      if (!userId) {
        return handleError({ status: 401, message: 'Usuário não autenticado' }, res, 'Usuário não autenticado', 401);
      }

      await Notification.updateMany(
        { userId, read: false },
        { $set: { read: true } }
      );

      res.json({
        success: true,
        message: 'Todas as notificações foram marcadas como lidas'
      });
      } catch (error) {
        logger.error('Erro ao marcar todas notificações como lidas:', error);
        handleError(error, res);
      }
  },

  // Remover todas as notificações
  async deleteAll(req: Request, res: Response) {
    try {
      const userId = req.user?._id;
      if (!userId) {
        return handleError({ status: 401, message: 'Usuário não autenticado' }, res, 'Usuário não autenticado', 401);
      }

      await Notification.deleteMany({ userId });

      res.json({
        success: true,
        message: 'Todas as notificações foram removidas'
      });
      } catch (error) {
        logger.error('Erro ao remover todas as notificações:', error);
        handleError(error, res);
      }
  },

  // Criar uma nova notificação (uso interno)
  async createNotification(userId: string, notification: {
    type: 'session' | 'patient' | 'payment' | 'system';
    title: string;
    message: string;
    action?: {
      label: string;
      route: string;
    };
  }) {
    try {
      const newNotification = new Notification({
        userId,
        ...notification,
        read: false,
        timestamp: new Date()
      });

      await newNotification.save();
      return newNotification;
    } catch (error) {
      logger.error('Erro ao criar notificação:', error);
      throw error;
    }
  }
};