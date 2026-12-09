// @desc    Get all notifications
// @route   GET /api/notifications
// @access  Private
export const getAllNotifications = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({
        success: false,
        message: 'Usuário não autenticado'
      });
    }
    const notifications = await (await import('../models/Notification')).default.find({ userId: req.user._id.toString() })
      .sort({ createdAt: -1 })
      .limit(100);
    return res.status(200).json({
      success: true,
      data: { notifications }
    });
  } catch (error) {
    console.error('Get all notifications error:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
};
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { notificationService } from '../services/notificationService';

// @desc    Get unread notifications
// @route   GET /api/notifications/unread
// @access  Private
export const getUnreadNotifications = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({
        success: false,
        message: 'Usuário não autenticado'
      });
    }

    const notifications = await notificationService.getUnreadNotifications(req.user._id.toString());
    
    return res.status(200).json({
      success: true,
      data: { notifications }
    });
  } catch (error) {
    console.error('Get unread notifications error:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
};

// @desc    Mark notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
export const markAsRead = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({
        success: false,
        message: 'Usuário não autenticado'
      });
    }

    const notification = await notificationService.markAsRead(
      req.params.id,
      req.user._id.toString()
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notificação não encontrada'
      });
    }

    return res.status(200).json({
      success: true,
      data: { notification }
    });
  } catch (error) {
    console.error('Mark notification as read error:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
};

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/read-all
// @access  Private
export const markAllAsRead = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({
        success: false,
        message: 'Usuário não autenticado'
      });
    }

    await notificationService.markAllAsRead(req.user._id.toString());

    return res.status(200).json({
      success: true,
      message: 'Todas as notificações foram marcadas como lidas'
    });
  } catch (error) {
    console.error('Mark all notifications as read error:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
};

// @desc    Send notification to user (admin only)
// @route   POST /api/notifications/send
// @access  Private (Admin)
export const sendNotification = async (req: AuthRequest, res: Response) => {
  try {
    // Verificar se é admin
    if (req.user?.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Acesso negado. Apenas administradores podem enviar notificações.'
      });
    }

    const { userId, message } = req.body;

    if (!userId || !message) {
      return res.status(400).json({
        success: false,
        message: 'userId e message são obrigatórios'
      });
    }

    // Verificar se o usuário existe
    const User = (await import('../models/User')).default;
    const user = await User.findById(userId);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Usuário não encontrado'
      });
    }

    // Criar notificação
    const notification = await notificationService.createAdminMessageNotification(
      userId,
      message,
      req.user.name
    );

    return res.status(200).json({
      success: true,
      message: 'Notificação enviada com sucesso',
      data: { notification }
    });
  } catch (error) {
    console.error('Send notification error:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro interno do servidor'
    });
  }
};