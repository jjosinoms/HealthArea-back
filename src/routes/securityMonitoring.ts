/**
 * Rotas para Monitoramento de Segurança
 * Apenas para administradores
 */

import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/auth';
import { securityMonitoring } from '../services/securityMonitoring';

const router = Router();

// Todas as rotas requerem autenticação e ser admin
router.use(authenticate);
router.use(authorize('admin'));

/**
 * GET /api/security-monitoring/events
 * Lista eventos de segurança
 */
router.get('/events', (req: Request, res: Response) => {
  try {
    const {
      type,
      userId,
      email,
      ipAddress,
      limit = 100,
      since
    } = req.query;

    const sinceDate = since ? new Date(since as string) : undefined;

    const events = securityMonitoring.getEvents({
      type: type as any,
      userId: userId as string,
      email: email as string,
      ipAddress: ipAddress as string,
      limit: parseInt(limit as string, 10),
      since: sinceDate
    });

    res.json({
      success: true,
      data: {
        events,
        count: events.length
      }
    });
  } catch (error: any) {
    console.error('Error getting security events:', error);
    res.status(500).json({
      success: false,
      message: 'Erro ao buscar eventos de segurança'
    });
  }
});

/**
 * GET /api/security-monitoring/stats
 * Estatísticas de segurança
 */
router.get('/stats', (req: Request, res: Response) => {
  try {
    const { since } = req.query;
    const sinceDate = since ? new Date(since as string) : undefined;

    const stats = securityMonitoring.getStats(sinceDate);

    res.json({
      success: true,
      data: stats
    });
  } catch (error: any) {
    console.error('Error getting security stats:', error);
    res.status(500).json({
      success: false,
      message: 'Erro ao buscar estatísticas de segurança'
    });
  }
});

export default router;

