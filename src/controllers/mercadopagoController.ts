import { Request, Response } from 'express';
import User from '../models/User';
import { criarPagamento } from '../mercadopago';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const mercadopago = require('mercadopago');
const MercadoPagoConfig = mercadopago.MercadoPagoConfig;
const Payment = mercadopago.Payment;
const Preference = mercadopago.Preference;

const mp = new MercadoPagoConfig({ 
  accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN || '' 
});

/**
 * Criar pagamento manualmente (admin)
 */
export const createPayment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId, title, price, payerEmail } = req.body;

    if (!userId) {
      res.status(400).json({ 
        success: false, 
        message: 'userId é obrigatório' 
      });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({ 
        success: false, 
        message: 'Usuário não encontrado' 
      });
      return;
    }

    const paymentTitle = title || `Assinatura Health Area - ${user.name}`;
    const paymentPrice = price || user.paymentAmount || 79.90;

    const pagamento = await criarPagamento({
      title: paymentTitle,
      price: paymentPrice,
      userId: String(user._id),
      payerEmail: payerEmail || user.email
    });

    // Atualizar usuário com informações do pagamento
    user.mercadoPagoPreferenceId = pagamento.id;
    user.mercadoPagoPaymentLink = pagamento.init_point || pagamento.sandbox_init_point;
    user.mercadoPagoExternalReference = String(user._id);
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Pagamento criado com sucesso',
      payment: {
        preference_id: pagamento.id,
        init_point: pagamento.init_point,
        sandbox_init_point: pagamento.sandbox_init_point
      }
    });
  } catch (error: any) {
    console.error('❌ Erro ao criar pagamento:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Erro ao criar pagamento no Mercado Pago'
    });
  }
};

/**
 * Sincronizar pagamento com Mercado Pago
 */
export const syncPayment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { paymentId } = req.params;

    if (!paymentId) {
      res.status(400).json({ 
        success: false, 
        message: 'paymentId é obrigatório' 
      });
      return;
    }

    const paymentClient = new Payment(mp);
    const payment = await paymentClient.get({ id: String(paymentId) });

    console.log('💳 Pagamento sincronizado:', {
      id: payment.id,
      status: payment.status,
      status_detail: payment.status_detail
    });

    // Buscar usuário pelo external_reference ou metadata
    let userId = payment.external_reference || payment.metadata?.userId || payment.metadata?.user_id;
    
    if (!userId && payment.payer?.email) {
      const userByEmail = await User.findOne({ email: payment.payer.email.toLowerCase() });
      if (userByEmail) {
        userId = String(userByEmail._id);
      }
    }

    if (!userId) {
      res.status(404).json({ 
        success: false, 
        message: 'Usuário não encontrado para este pagamento' 
      });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({ 
        success: false, 
        message: 'Usuário não encontrado' 
      });
      return;
    }

    // Atualizar informações do pagamento no usuário
    user.mercadoPagoPaymentId = String(payment.id);
    user.mercadoPagoPreferenceId = payment.preference_id || user.mercadoPagoPreferenceId;
    
    // Se pagamento foi aprovado, atualizar assinatura
    if (payment.status === 'approved') {
      user.subscriptionStatus = 'active';
      user.isActive = true;
      user.paymentMethod = payment.payment_method_id || user.paymentMethod || 'credit_card';
      
      if (payment.date_approved) {
        user.lastPaymentDate = new Date(payment.date_approved);
        // Usar função segura para adicionar meses (evita problemas com mudança de ano)
        const { calculateMonthlyExpiry } = require('../utils/dateUtils');
        user.subscriptionExpiry = calculateMonthlyExpiry(new Date(payment.date_approved));
      } else {
        // Se não tiver data de aprovação, usar data atual
        const { calculateMonthlyExpiry } = require('../utils/dateUtils');
        user.subscriptionExpiry = calculateMonthlyExpiry();
      }
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Pagamento sincronizado com sucesso',
      payment: {
        id: payment.id,
        status: payment.status,
        status_detail: payment.status_detail,
        payment_method_id: payment.payment_method_id,
        date_approved: payment.date_approved,
        amount: payment.transaction_amount
      },
      user: {
        id: user._id,
        subscriptionStatus: user.subscriptionStatus,
        isActive: user.isActive
      }
    });
  } catch (error: any) {
    console.error('❌ Erro ao sincronizar pagamento:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Erro ao sincronizar pagamento com Mercado Pago'
    });
  }
};

/**
 * Obter detalhes de um pagamento
 */
export const getPaymentDetails = async (req: Request, res: Response): Promise<void> => {
  try {
    const { paymentId } = req.params;

    if (!paymentId) {
      res.status(400).json({ 
        success: false, 
        message: 'paymentId é obrigatório' 
      });
      return;
    }

    const paymentClient = new Payment(mp);
    const payment = await paymentClient.get({ id: String(paymentId) });

    res.status(200).json({
      success: true,
      payment: {
        id: payment.id,
        status: payment.status,
        status_detail: payment.status_detail,
        payment_method_id: payment.payment_method_id,
        payment_type_id: payment.payment_type_id,
        date_created: payment.date_created,
        date_approved: payment.date_approved,
        date_last_updated: payment.date_last_updated,
        transaction_amount: payment.transaction_amount,
        currency_id: payment.currency_id,
        description: payment.description,
        external_reference: payment.external_reference,
        metadata: payment.metadata,
        payer: payment.payer,
        preference_id: payment.preference_id
      }
    });
  } catch (error: any) {
    console.error('❌ Erro ao buscar detalhes do pagamento:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Erro ao buscar detalhes do pagamento'
    });
  }
};

/**
 * Obter detalhes de uma preferência
 */
export const getPreferenceDetails = async (req: Request, res: Response): Promise<void> => {
  try {
    const { preferenceId } = req.params;

    if (!preferenceId) {
      res.status(400).json({ 
        success: false, 
        message: 'preferenceId é obrigatório' 
      });
      return;
    }

    const preferenceClient = new Preference(mp);
    const preference = await preferenceClient.get({ id: String(preferenceId) });

    res.status(200).json({
      success: true,
      preference: {
        id: preference.id,
        init_point: preference.init_point,
        sandbox_init_point: preference.sandbox_init_point,
        items: preference.items,
        payer: preference.payer,
        metadata: preference.metadata,
        external_reference: preference.external_reference,
        date_created: preference.date_created,
        expiration_date_from: preference.expiration_date_from,
        expiration_date_to: preference.expiration_date_to
      }
    });
  } catch (error: any) {
    console.error('❌ Erro ao buscar detalhes da preferência:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Erro ao buscar detalhes da preferência'
    });
  }
};

