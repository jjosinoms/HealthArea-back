// src/controllers/publicController.ts

import { Request, Response } from "express";
import User from "../models/User";
// @ts-ignore
import { criarPagamento } from "../mercadopago";
import { calculateMonthlyExpiry } from "../utils/dateUtils";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { enviarEmailContato } = require("../utils/emailService");

// Cadastro público + geração de pagamento Mercado Pago
export const registerAndPayment = async (req: Request, res: Response) => {
  try {
    // Reutiliza a lógica do painel admin para criar usuário
    const { name, email, password, phone, crp, specialization, lgpdConsent } = req.body;
    if (!name || !email || !password || !lgpdConsent) {
      return res.status(400).json({ success: false, message: "Nome, email, senha e consentimento LGPD são obrigatórios." });
    }
    // Verifica se já existe
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ success: false, message: "Já existe um usuário com este email." });
    }
    // Padroniza e garante o consentimento LGPD
    const now = new Date();
    const consent = {
      dataProcessingConsent: lgpdConsent?.dataProcessingConsent === true,
      marketingConsent: lgpdConsent?.marketingConsent === true,
      improvementConsent: lgpdConsent?.improvementConsent === true,
      consentDate: lgpdConsent?.consentDate ? new Date(lgpdConsent.consentDate) : now,
      ipAddress: lgpdConsent?.ipAddress || req.ip || req.headers['x-forwarded-for'] || 'unknown',
    };
    // Normaliza o campo CRP para garantir barra normal (apenas se fornecido)
    const crpNormalized = crp ? String(crp).trim().replace(/&#x2F;|&#47;|&frasl;|\\u002F|\\u2215|\\x2F|\\x2f|\u002F|\u2215|\x2F|\x2f/g, '/') : undefined;
    // Cria usuário com status de assinatura inativo
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      phone: phone ? phone.trim() : undefined,
      role: "psychologist",
      crp: crpNormalized,
      professionalRegistration: crpNormalized, // Também salvar em professionalRegistration
      specialization: specialization?.trim(),
      subscriptionStatus: "inactive",
      subscriptionExpiry: new Date(),
      paymentAmount: 79.90, // Valor da assinatura mensal
      paymentMethod: "",
      isActive: false,
      lgpdConsent: consent
    });
    // Cria preferência de pagamento Mercado Pago
    const pagamento = await criarPagamento({
      title: `Assinatura Health Area - ${user.name}`,
      price: user.paymentAmount,
      userId: (user._id as any).toString(),
      payerEmail: user.email // Passar email para pré-preenchimento no checkout
    });
    return res.status(201).json({
      success: true,
      message: "Usuário cadastrado. Prossiga com o pagamento.",
      userId: user._id,
      preference_id: pagamento.id,
      init_point: pagamento.init_point
    });
  } catch (error) {
    console.error("Register and payment error:", error);
    return res.status(500).json({ success: false, message: "Erro interno do servidor." });
  }
};

/**
 * Função auxiliar para salvar automaticamente informações do Mercado Pago no usuário
 */
async function salvarInfoMercadoPagoAutomaticamente(user: any, payment: any): Promise<void> {
  try {
    // Salvar informações básicas do pagamento
    user.mercadoPagoPaymentId = String(payment.id);
    user.mercadoPagoPreferenceId = payment.preference_id || user.mercadoPagoPreferenceId;
    user.mercadoPagoExternalReference = payment.external_reference || String(user._id);
    
    // Se tiver preference_id mas não tiver link, buscar da preferência
    if (payment.preference_id && !user.mercadoPagoPaymentLink) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const mercadopago = require('mercadopago');
        const MercadoPagoConfig = mercadopago.MercadoPagoConfig;
        const Preference = mercadopago.Preference;
        const mp = new MercadoPagoConfig({ 
          accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN || '' 
        });
        const preferenceClient = new Preference(mp);
        const preference = await preferenceClient.get({ id: payment.preference_id });
        user.mercadoPagoPaymentLink = preference.init_point || preference.sandbox_init_point || user.mercadoPagoPaymentLink;
      } catch (err) {
        // Não é crítico se não conseguir buscar o link
        console.log('⚠️ Não foi possível buscar link da preferência (não crítico):', err);
      }
    }
    
    console.log(`✅ Informações do Mercado Pago salvas automaticamente para ${user.email}:`, {
      paymentId: user.mercadoPagoPaymentId,
      preferenceId: user.mercadoPagoPreferenceId,
      externalReference: user.mercadoPagoExternalReference
    });
  } catch (error) {
    console.error('❌ Erro ao salvar informações do Mercado Pago (não crítico):', error);
    // Não falhar o processamento se houver erro ao salvar essas informações
  }
}

// Função auxiliar para processar pagamento aprovado
async function processarPagamentoAprovado(paymentId: string | number) {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const mercadopago = require('mercadopago');
  const MercadoPagoConfig = mercadopago.MercadoPagoConfig;
  const Payment = mercadopago.Payment;
  
  const mp = new MercadoPagoConfig({ 
    accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN || '' 
  });
  
  const paymentClient = new Payment(mp);
  
  console.log(`🔍 Buscando pagamento no Mercado Pago: ${paymentId}`);
  
  let payment;
  try {
    payment = await paymentClient.get({ id: String(paymentId) });
  } catch (paymentError: any) {
    if (paymentError?.status === 404 || paymentError?.error === 'not_found') {
      throw new Error(`Pagamento não encontrado: ${paymentId}`);
    }
    throw paymentError;
  }
  
  console.log('💳 Dados do pagamento:', {
    id: payment.id,
    status: payment.status,
    status_detail: payment.status_detail,
    payment_method_id: payment.payment_method_id,
    metadata: payment.metadata,
    external_reference: payment.external_reference,
    payer: payment.payer
  });
  
  // Verificar se pagamento foi aprovado
  if (payment.status !== 'approved') {
    throw new Error(`Pagamento não aprovado. Status: ${payment.status}`);
  }
  
  // Obter userId do metadata (salvo ao criar preferência)
  // O Mercado Pago pode retornar como 'userId' ou 'user_id'
  let userId = payment.metadata?.userId || payment.metadata?.user_id;
  
  // Se não tiver userId no metadata, tentar buscar pelo external_reference
  if (!userId && payment.external_reference) {
    userId = payment.external_reference;
  }
  
  // Se ainda não tiver userId, tentar buscar pelo email do pagador
  if (!userId && payment.payer?.email) {
    const userByEmail = await User.findOne({ email: payment.payer.email.toLowerCase() });
    if (userByEmail) {
      userId = String(userByEmail._id);
      console.log(`✅ Usuário encontrado pelo email: ${payment.payer.email}`);
    }
  }
  
  if (!userId) {
    throw new Error('Não foi possível identificar o usuário do pagamento. Verifique o metadata ou email do pagador.');
  }
  
  console.log(`✅ Pagamento aprovado para usuário: ${userId}`);
  
  // Buscar usuário
  const user = await User.findById(userId);
  
  if (!user) {
    throw new Error(`Usuário não encontrado: ${userId}`);
  }
  
  // ============================================
  // IDENTIFICAÇÃO DO TIPO DE PAGAMENTO
  // ============================================
  
  // Verificar se é um USUÁRIO EM TRIAL (período de teste gratuito)
  // Trial = status "trial" e ainda não expirou
  const isTrialUser = user.subscriptionStatus === 'trial' && 
                      user.subscriptionExpiry && 
                      user.subscriptionExpiry > new Date();
  
  // Verificar se é um NOVO USUÁRIO (primeiro pagamento)
  // Novo usuário = nunca teve lastPaymentDate OU nunca teve assinatura ativa
  const isNewUser = !user.lastPaymentDate && 
                    !isTrialUser &&
                    (user.subscriptionStatus === 'inactive' || !user.subscriptionStatus) &&
                    (!user.subscriptionExpiry || user.subscriptionExpiry <= new Date());
  
  // Verificar se é uma RENOVAÇÃO (usuário que já pagou antes)
  // Renovação = tem lastPaymentDate OU já teve assinatura ativa/expirada
  const isRenewal = !!user.lastPaymentDate || 
                    user.subscriptionStatus === 'active' ||
                    (user.subscriptionStatus === 'inactive' && user.subscriptionExpiry && user.subscriptionExpiry < new Date());
  
  // Verificar se usuário está ATIVO (assinatura válida)
  const isActiveUser = user.isActive && 
                       user.subscriptionStatus === 'active' && 
                       user.subscriptionExpiry && 
                       user.subscriptionExpiry > new Date();
  
  // Log detalhado do estado do usuário
  console.log(`📊 Estado do usuário ${user.email}:`, {
    isTrialUser,
    isNewUser,
    isRenewal,
    isActiveUser,
    subscriptionStatus: user.subscriptionStatus,
    subscriptionExpiry: user.subscriptionExpiry?.toLocaleDateString('pt-BR'),
    lastPaymentDate: user.lastPaymentDate?.toLocaleDateString('pt-BR'),
    isActive: user.isActive
  });
  
  // ============================================
  // PROCESSAR PAGAMENTO DURANTE TRIAL
  // ============================================
  if (isTrialUser) {
    console.log(`🎁 Processando PAGAMENTO DURANTE TRIAL para usuário ${user.email}`);
    
    // CORREÇÃO: Sempre adicionar 1 mês a partir de HOJE quando o pagamento é processado
    // O usuário está pagando para ter 1 mês de acesso a partir de agora, não a partir do final do trial
    const newExpiryDate = calculateMonthlyExpiry();
    console.log(`📅 Pagamento durante trial. Nova expiração (1 mês a partir de hoje): ${newExpiryDate.toLocaleDateString('pt-BR')}`);
    
    // Atualizar assinatura de trial para active
    user.subscriptionStatus = 'active';
    user.subscriptionExpiry = newExpiryDate;
    user.lastPaymentDate = new Date();
    user.isActive = true;
    user.paymentMethod = payment.payment_method_id || user.paymentMethod || 'pix';
    
    // Salvar informações do Mercado Pago automaticamente
    await salvarInfoMercadoPagoAutomaticamente(user, payment);
    
    await user.save();
    
    console.log(`✅ Assinatura ATIVADA para usuário em trial ${user.email}. Nova data de expiração: ${newExpiryDate.toLocaleDateString('pt-BR')}`);
    
    // Enviar email de pagamento aprovado
    try {
      const { enviarEmailPagamentoAprovado } = require('../utils/emailService');
      const loginUrl = process.env.FRONTEND_URL 
        ? `${process.env.FRONTEND_URL}/login`
        : 'https://www.healtharea.com.br/login';
      
      await enviarEmailPagamentoAprovado({
        name: user.name,
        email: user.email,
        loginUrl,
        paymentAmount: user.paymentAmount || 79.90,
        paymentMethod: user.paymentMethod || payment.payment_method_id || 'Pix'
      });
      
      console.log(`✅ Email de pagamento aprovado enviado para: ${user.email}`);
    } catch (emailError) {
      console.error('❌ Erro ao enviar email de pagamento aprovado:', emailError);
    }
    
    return { 
      success: true, 
      message: 'Assinatura ativada com sucesso (trial convertido)', 
      user, 
      payment, 
      isTrialUser: true,
      newExpiryDate: newExpiryDate.toISOString()
    };
  }
  
  // ============================================
  // PROCESSAR RENOVAÇÃO
  // ============================================
  if (isRenewal) {
    console.log(`🔄 Processando RENOVAÇÃO de assinatura para usuário ${user.email}`);
    
    // Calcular nova data de expiração
    let newExpiryDate: Date;
    if (isActiveUser && user.subscriptionExpiry && user.subscriptionExpiry > new Date()) {
      // Usuário ativo pagando antecipadamente - adicionar 1 mês a partir da data de expiração atual
      newExpiryDate = calculateMonthlyExpiry(user.subscriptionExpiry);
      console.log(`📅 Renovação ANTECIPADA. Assinatura válida até ${user.subscriptionExpiry.toLocaleDateString('pt-BR')}. Nova expiração: ${newExpiryDate.toLocaleDateString('pt-BR')}`);
    } else {
      // Assinatura expirada ou inativa - adicionar 1 mês a partir de agora
      newExpiryDate = calculateMonthlyExpiry();
      console.log(`📅 Renovação de assinatura EXPIRADA/INATIVA. Nova expiração: ${newExpiryDate.toLocaleDateString('pt-BR')}`);
    }
    
    // Atualizar assinatura
    user.subscriptionStatus = 'active';
    user.subscriptionExpiry = newExpiryDate;
    user.lastPaymentDate = new Date();
    user.isActive = true;
    user.paymentMethod = payment.payment_method_id || user.paymentMethod || 'pix';
    
    // Salvar informações do Mercado Pago automaticamente
    await salvarInfoMercadoPagoAutomaticamente(user, payment);
    
    await user.save();
    console.log(`✅ Assinatura RENOVADA para usuário ${user.email}. Nova data de expiração: ${newExpiryDate.toLocaleDateString('pt-BR')}`);
    
    // Enviar email de renovação
    try {
      const { enviarEmailPagamentoAprovado } = require('../utils/emailService');
      const loginUrl = process.env.FRONTEND_URL 
        ? `${process.env.FRONTEND_URL}/login`
        : 'https://www.healtharea.com.br/login';
      
      await enviarEmailPagamentoAprovado({
        name: user.name,
        email: user.email,
        loginUrl,
        paymentAmount: user.paymentAmount || 79.90,
        paymentMethod: user.paymentMethod || payment.payment_method_id || 'Pix'
      });
      
      console.log(`✅ Email de renovação enviado para: ${user.email}`);
    } catch (emailError) {
      console.error('❌ Erro ao enviar email de renovação:', emailError);
    }
    
    return { 
      success: true, 
      message: 'Assinatura renovada com sucesso', 
      user, 
      payment, 
      isRenewal: true,
      wasActive: isActiveUser,
      newExpiryDate: newExpiryDate.toISOString()
    };
  }
  
  // ============================================
  // PROCESSAR NOVO PAGAMENTO (PRIMEIRO PAGAMENTO)
  // ============================================
  if (isNewUser) {
    console.log(`🆕 Processando PRIMEIRO PAGAMENTO para novo usuário ${user.email}`);
  
    // Ativar usuário e assinatura (primeiro pagamento)
    const expiryDate = calculateMonthlyExpiry(); // 1 mês a partir de agora
    
    user.isActive = true;
    user.subscriptionStatus = 'active';
    user.subscriptionExpiry = expiryDate;
    user.lastPaymentDate = new Date();
    user.paymentMethod = payment.payment_method_id || 'pix';
    
    // Salvar informações do Mercado Pago automaticamente
    await salvarInfoMercadoPagoAutomaticamente(user, payment);
    
    await user.save();
    console.log(`✅ NOVO USUÁRIO ${user.email} ativado com sucesso! Data de expiração: ${expiryDate.toLocaleDateString('pt-BR')}`);
    
    // Enviar email de agradecimento por pagamento aprovado
    try {
      const { enviarEmailPagamentoAprovado } = require('../utils/emailService');
      const loginUrl = process.env.FRONTEND_URL 
        ? `${process.env.FRONTEND_URL}/login`
        : 'https://www.healtharea.com.br/login';
      
      await enviarEmailPagamentoAprovado({
        name: user.name,
        email: user.email,
        loginUrl,
        paymentAmount: user.paymentAmount || 79.90,
        paymentMethod: user.paymentMethod || payment.payment_method_id || 'Pix'
      });
      
      console.log(`✅ Email de pagamento aprovado enviado para: ${user.email}`);
    } catch (emailError) {
      console.error('❌ Erro ao enviar email de pagamento aprovado:', emailError);
      throw emailError; // Re-lançar para que seja tratado no webhook
    }
    
    return { 
      success: true, 
      message: 'Usuário ativado com sucesso', 
      user, 
      payment,
      isNewUser: true,
      expiryDate: expiryDate.toISOString()
    };
  }
  
  // ============================================
  // FALLBACK: Caso não se encaixe em nenhuma categoria acima
  // ============================================
  console.log(`⚠️ Caso não identificado para usuário ${user.email}. Processando como novo pagamento.`);
  
  // Ativar usuário e assinatura
  const expiryDate = calculateMonthlyExpiry(); // 1 mês a partir de agora
  
  user.isActive = true;
  user.subscriptionStatus = 'active';
  user.subscriptionExpiry = expiryDate;
  user.lastPaymentDate = new Date();
  user.paymentMethod = payment.payment_method_id || user.paymentMethod || 'pix';
  
  // Salvar informações do Mercado Pago automaticamente
  await salvarInfoMercadoPagoAutomaticamente(user, payment);
  
  await user.save();
  
  console.log(`✅ Usuário ${user.email} processado. Data de expiração: ${expiryDate.toLocaleDateString('pt-BR')}`);
  
  return { success: true, message: 'Pagamento processado com sucesso', user, payment };
}

// Webhook Mercado Pago: ativa usuário após pagamento aprovado
export const mercadopagoWebhook = async (req: Request, res: Response): Promise<void> => {
  try {
    console.log('📥 Webhook Mercado Pago recebido:', {
      method: req.method,
      body: req.body,
      query: req.query,
      timestamp: new Date().toISOString()
    });
    
    // Se for GET (teste do Mercado Pago), retornar OK
    if (req.method === 'GET') {
      console.log('✅ Teste GET do Mercado Pago - URL válida');
      res.status(200).json({ 
        status: 'OK', 
        message: 'Webhook configurado corretamente',
        timestamp: new Date().toISOString()
      });
      return;
    }
    
    // Formato do webhook do Mercado Pago pode variar:
    // 1. { action, type, data: { id }, id, ... }
    // 2. { type: 'payment', data: { id: '123' } }
    // 3. Query params: ?topic=payment&id=123456
    const { type, data, id, action } = req.body;
    const queryPaymentId = req.query?.id;
    
    // Determinar o ID do pagamento (pode vir em data.id, id direto, ou query params)
    const paymentId = data?.id || id || queryPaymentId;
    
    // Verificar se é notificação de pagamento
    if (type === 'payment' && paymentId) {
      
      // Verificar se é um teste (ID de teste do Mercado Pago)
      const isTestId = paymentId === '123456' || paymentId === '123' || String(paymentId).startsWith('test_');
      
      if (isTestId) {
        console.log('🧪 Teste do Mercado Pago detectado - ID:', paymentId);
        res.status(200).send('OK');
        return;
      }
      
      try {
        await processarPagamentoAprovado(paymentId);
      } catch (processError: any) {
        console.error(`❌ Erro ao processar pagamento ${paymentId}:`, processError.message);
        // Continuar e retornar OK para evitar reenvios infinitos
      }
    } else if (req.query?.topic === 'payment' && req.query?.id) {
      // Formato alternativo: query params
      const queryId = req.query.id as string;
      try {
        await processarPagamentoAprovado(queryId);
      } catch (processError: any) {
        console.error(`❌ Erro ao processar pagamento ${queryId}:`, processError.message);
      }
    } else {
      console.log('ℹ️ Webhook recebido mas não é notificação de pagamento:', { type, paymentId });
    }
    
    // Sempre retornar 200 para o Mercado Pago
    res.status(200).send('OK');
  } catch (error: any) {
    console.error('❌ Erro no webhook Mercado Pago:', error);
    // Retornar 200 mesmo em erro para evitar reenvios infinitos
    res.status(200).send('OK');
  }
};

// Endpoint para processar manualmente um pagamento (útil para debug ou correção)
export const processarPagamentoManual = async (req: Request, res: Response): Promise<void> => {
  try {
    const { paymentId } = req.body;
    
    if (!paymentId) {
      res.status(400).json({
        success: false,
        message: 'paymentId é obrigatório'
      });
      return;
    }
    
    console.log(`🔧 Processamento manual do pagamento: ${paymentId}`);
    
    const result = await processarPagamentoAprovado(paymentId);
    
    res.status(200).json({
      success: true,
      message: 'Pagamento processado com sucesso',
      data: {
        user: {
          id: result.user._id,
          email: result.user.email,
          name: result.user.name,
          isActive: result.user.isActive,
          subscriptionStatus: result.user.subscriptionStatus
        },
        payment: {
          id: result.payment.id,
          status: result.payment.status,
          amount: result.payment.transaction_amount
        }
      }
    });
  } catch (error: any) {
    console.error('❌ Erro ao processar pagamento manual:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Erro ao processar pagamento'
    });
  }
};

// Endpoint para receber formulário de contato
export const submitContact = async (req: Request, res: Response) => {
  try {
    const { name, email, crp, subject, message, consent } = req.body;

    // Validações
    if (!name || !email || !subject || !message) {
      return res.status(400).json({
        success: false,
        message: "Nome, e-mail, assunto e mensagem são obrigatórios."
      });
    }

    if (!consent) {
      return res.status(400).json({
        success: false,
        message: "É necessário autorizar o tratamento dos dados."
      });
    }

    // Validar formato de email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: "E-mail inválido."
      });
    }

    // Enviar email
    try {
      await enviarEmailContato({
        nome: name.trim(),
        email: email.toLowerCase().trim(),
        crp: crp ? crp.trim() : undefined,
        assunto: subject,
        mensagem: message.trim()
      });

      console.log(`✅ Email de contato enviado de ${email} para lembretes.healtharea@gmail.com`);

      return res.status(200).json({
        success: true,
        message: "Mensagem enviada com sucesso! Responderemos em breve."
      });
    } catch (emailError: any) {
      console.error("❌ Erro ao enviar email de contato:", emailError);
      return res.status(500).json({
        success: false,
        message: "Erro ao enviar mensagem. Tente novamente mais tarde."
      });
    }
  } catch (error: any) {
    console.error("Submit contact error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor."
    });
  }
};
