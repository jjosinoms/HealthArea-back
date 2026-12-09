// src/routes/hotmart.ts
// Rotas para integração com Hotmart

import express from 'express';
import { hotmartWebhook, testHotmartConfig } from '../controllers/hotmartController';

const router = express.Router();

// Middleware customizado para capturar body raw (necessário para validação HMAC)
// IMPORTANTE: Este middleware deve processar o body antes do express.json() global
router.use('/webhook', express.raw({ type: 'application/json' }), (req: any, res, next) => {
  // Salvar body raw como string para validação de assinatura
  req.rawBody = req.body.toString('utf8');
  // Parse JSON para usar no controller
  try {
    req.body = JSON.parse(req.rawBody);
    next();
  } catch (e) {
    res.status(400).json({ success: false, message: 'Invalid JSON' });
    return;
  }
});

/**
 * @route   POST /api/hotmart/webhook
 * @desc    Webhook do Hotmart - recebe notificações de pagamento
 * @access  Public (validado por assinatura)
 */
router.post('/webhook', hotmartWebhook);

/**
 * @route   GET /api/hotmart/test
 * @desc    Teste de configuração do Hotmart
 * @access  Public
 */
router.get('/test', testHotmartConfig);

export default router;

