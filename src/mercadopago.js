// src/mercadopago.js
// Integração básica Mercado Pago
// Instale o SDK: npm install mercadopago


const { MercadoPagoConfig, Preference } = require('mercadopago');
const mp = new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN || 'SUA_ACCESS_TOKEN_AQUI' });

// Cria uma preferência de pagamento
async function criarPagamento({ title, price, userId }) {
  const baseUrl = process.env.FRONTEND_URL || 'http://localhost:4200';
  const preference = {
    items: [
      {
        title: title || 'Pagamento PsicologiaSistema',
        unit_price: price || 100,
        quantity: 1
      }
    ],
    metadata: { userId },
    notification_url: process.env.MERCADOPAGO_WEBHOOK_URL || 'https://seusite.com/api/mercadopago/webhook',
    back_urls: {
      success: `${baseUrl}/pagamento-sucesso`,
      pending: `${baseUrl}/pagamento-pendente`,
      failure: `${baseUrl}/pagamento-falha`
    },
    auto_return: 'approved'
  };
  const preferenceClient = new Preference(mp);
  const response = await preferenceClient.create({ body: preference });
  return response;
}

// Processa notificações do Mercado Pago (webhook)
async function processarNotificacao(data) {
  // Aqui você pode buscar o pagamento pelo ID e atualizar o status do usuário
  // Exemplo:
  // const payment = await mercadopago.payment.findById(data.data.id);
  // Atualize o usuário no banco de dados conforme o status do pagamento
}

module.exports = {
  criarPagamento,
  processarNotificacao
};
