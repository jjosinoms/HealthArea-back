// src/routes/mercadopago.ts
import express from 'express';
import { mercadopagoWebhook, processarPagamentoManual } from '../controllers/publicController';
import { authenticate } from '../middleware/auth';
import { adminOnly } from '../middleware/subscription';
import { 
  createPayment, 
  syncPayment, 
  getPaymentDetails, 
  getPreferenceDetails 
} from '../controllers/mercadopagoController';

const router = express.Router();

// Endpoint para teste do Mercado Pago (GET) - retorna OK para validar URL
router.get('/webhook', (req, res) => {
  console.log('✅ Webhook Mercado Pago - Teste GET recebido');
  res.status(200).json({ 
    status: 'OK', 
    message: 'Webhook configurado corretamente',
    method: 'GET',
    timestamp: new Date().toISOString()
  });
});

// Webhook Mercado Pago: ativa usuário após pagamento aprovado (POST)
router.post('/webhook', mercadopagoWebhook);

// Endpoint para processar manualmente um pagamento (útil para correção)
router.post('/processar-pagamento', processarPagamentoManual);

// Endpoints administrativos (requerem autenticação e admin)
router.post('/create-payment', authenticate, adminOnly, createPayment);
router.post('/sync-payment/:paymentId', authenticate, adminOnly, syncPayment);
router.get('/payment-details/:paymentId', authenticate, adminOnly, getPaymentDetails);
router.get('/preference-details/:preferenceId', authenticate, adminOnly, getPreferenceDetails);

export default router;

