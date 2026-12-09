import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import {
  getUnreadNotifications,
  markAsRead,
  markAllAsRead,
  getAllNotifications,
  sendNotification
} from '../controllers/notificationController';

const router = Router();

router.use(authenticate);

// Listar todas as notificações do usuário
router.get('/', getAllNotifications);
// Pegar notificações não lidas
router.get('/unread', getUnreadNotifications);
// Marcar notificação como lida
router.put('/:id/read', markAsRead);
// Marcar todas as notificações como lidas
router.put('/read-all', markAllAsRead);
// Marcar todas as notificações como lidas (compatível com DELETE)
router.delete('/', markAllAsRead);
// Enviar notificação (apenas admin)
router.post('/send', authorize('admin'), sendNotification);

export default router;