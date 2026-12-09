// src/mercadopago.ts

// Importação compatível com CommonJS/TypeScript para SDK Mercado Pago
// eslint-disable-next-line @typescript-eslint/no-var-requires
const mercadopago = require('mercadopago');
const MercadoPagoConfig = mercadopago.MercadoPagoConfig;
const Preference = mercadopago.Preference;
const Payment = mercadopago.Payment;

const mp = new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN || 'SUA_ACCESS_TOKEN_AQUI' });

export async function criarPagamento({ title, price, userId, payerEmail }: { title: string, price: number, userId: string, payerEmail?: string }) {
  const baseUrl = process.env.FRONTEND_URL || 'http://localhost:4200';
  const webhookUrl = process.env.MERCADOPAGO_WEBHOOK_URL || `${process.env.BACKEND_URL || baseUrl}/api/mercadopago/webhook`;
  
  const preference = {
    items: [
      {
        title: title || 'Assinatura Health Area',
        unit_price: price || 79.90, // Valor padrão da assinatura mensal
        quantity: 1,
        currency_id: 'BRL'
      }
    ],
    metadata: { userId },
    external_reference: userId, // Adicionar external_reference para facilitar busca
    notification_url: webhookUrl,
    back_urls: {
      success: `${baseUrl}/pagamento-sucesso`,
      pending: `${baseUrl}/pagamento-pendente`,
      failure: `${baseUrl}/pagamento-falha`
    },
    auto_return: 'approved',
    // Configurações para garantir que todos os métodos de pagamento estejam habilitados
    payment_methods: {
      excluded_payment_methods: [],
      excluded_payment_types: [],
      installments: 12 // Máximo de parcelas
    },
    // Garantir que o email seja preenchido se disponível
    ...(payerEmail && { payer: { email: payerEmail } }),
    // Identificação na fatura
    statement_descriptor: 'Health Area',
    // Configurações adicionais
    binary_mode: false, // Permite pagamentos pendentes
    expires: false // Não expira automaticamente
  };
  
  // Verificar se token está configurado
  if (!process.env.MERCADOPAGO_ACCESS_TOKEN || process.env.MERCADOPAGO_ACCESS_TOKEN === 'SUA_ACCESS_TOKEN_AQUI') {
    throw new Error('MERCADOPAGO_ACCESS_TOKEN não está configurado. Configure a variável de ambiente.');
  }
  
  console.log('🔧 Criando preferência Mercado Pago:', {
    title,
    price,
    userId,
    payerEmail,
    webhookUrl,
    baseUrl,
    hasToken: !!process.env.MERCADOPAGO_ACCESS_TOKEN
  });
  
  try {
    const preferenceClient = new Preference(mp);
    const response = await preferenceClient.create({ body: preference });
    
    console.log('✅ Preferência criada:', {
      id: response.id,
      init_point: response.init_point,
      sandbox_init_point: response.sandbox_init_point
    });
    
    return response;
  } catch (error: any) {
    console.error('❌ Erro ao criar preferência Mercado Pago:', {
      message: error.message,
      status: error.response?.status,
      data: error.response?.data,
      stack: error.stack
    });
    throw error; // Re-lançar para ser tratado no controller
  }
}

export async function processarNotificacao(data: any) {
  // Esta função pode ser usada para processar notificações de forma alternativa
  // O webhook já está implementado em publicController.ts
  const paymentClient = new Payment(mp);
  const payment = await paymentClient.get({ id: data.data.id });
  return payment;
}

/**
 * Cria link de pagamento para renovação de assinatura
 * Compatível com o formato esperado pelo subscriptionController
 */
export async function createPayment({ 
  title, 
  price, 
  userId, 
  userEmail, 
  type 
}: { 
  title: string, 
  price: number, 
  userId: string, 
  userEmail?: string, 
  type?: string 
}) {
  // Usa a função criarPagamento existente
  return await criarPagamento({
    title,
    price,
    userId,
    payerEmail: userEmail
  });
}

// Exportar classes para uso no webhook
export { MercadoPagoConfig, Preference, Payment };
