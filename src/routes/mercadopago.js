// src/routes/mercadopago.js
const express = require('express');
const router = express.Router();
const { criarPagamento } = require('../mercadopago');
const { mercadopagoWebhook } = require('../controllers/publicController');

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

module.exports = router;
