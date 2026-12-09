import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import {
  getUnreadNotifications,
  markAsRead,
  markAllAsRead
} from '../controllers/notificationController';

const router = Router();

// Todas as rotas de notificação requerem autenticação
router.use(authenticate);

// Buscar notificações não lidas do usuário
router.get('/', getUnreadNotifications);

// Rota adicional específica para não lidas
router.get('/unread', getUnreadNotifications);

// Marcar uma notificação como lida
router.put('/:id/read', markAsRead);

// Marcar todas as notificações como lidas
router.put('/read-all', markAllAsRead);

export default router;