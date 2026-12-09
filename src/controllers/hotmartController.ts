// src/controllers/hotmartController.ts
// Controller para processar webhooks do Hotmart

import { Request, Response } from 'express';
import User from '../models/User';
import { hotmartService } from '../services/hotmartService';
import { generateSecurePassword } from '../utils/passwordGenerator';
// Email service unificado
const { enviarEmailCadastro } = require('../utils/emailService');

/**
 * Webhook do Hotmart - Processa notificações de pagamento
 * @route POST /api/hotmart/webhook
 * @access Public (validado por assinatura)
 */
export const hotmartWebhook = async (req: Request, res: Response) => {
  try {
    // Log do webhook recebido (para debug)
    console.log('📥 Webhook Hotmart recebido:', {
      headers: req.headers,
      body: req.body
    });

    // 1. Validar assinatura do webhook
    const signature = req.headers['x-hotmart-hmac-sha256'] as string;
    // Usar rawBody se disponível (preserva bytes originais), senão usar JSON.stringify
    const rawBody = (req as any).rawBody || JSON.stringify(req.body);

    if (!hotmartService.validateWebhookSignature(rawBody, signature)) {
      console.error('❌ Assinatura do webhook inválida');
      return res.status(401).json({
        success: false,
        message: 'Assinatura inválida'
      });
    }

    // 2. Processar evento
    const eventData = hotmartService.processWebhookEvent(req.body);
    
    if (!eventData) {
      console.warn('⚠️ Evento não processado ou dados inválidos');
      return res.status(400).json({
        success: false,
        message: 'Evento inválido ou dados incompletos'
      });
    }

    const { event, email, name, phone, status, transactionId } = eventData;

    console.log(`📊 Processando evento: ${event} para ${email}`);

    // 3. Verificar se é evento relevante
    if (!hotmartService.isRelevantEvent(event)) {
      console.log(`ℹ️ Evento ${event} não é relevante, ignorando`);
      return res.status(200).json({
        success: true,
        message: 'Evento recebido, mas não processado'
      });
    }

    // 4. Verificar se pagamento foi aprovado
    if (!hotmartService.isPaymentApproved(status)) {
      console.log(`ℹ️ Pagamento não aprovado (status: ${status}), ignorando`);
      return res.status(200).json({
        success: true,
        message: 'Pagamento ainda não aprovado'
      });
    }

    // 5. Verificar se usuário já existe
    let user = await User.findOne({ email });

    if (user) {
      // Usuário já existe - renovar assinatura
      console.log(`🔄 Usuário existente encontrado: ${email}, renovando assinatura`);
      
      // Usar função segura para adicionar meses (evita problemas com mudança de ano)
      const { calculateMonthlyExpiry } = require('../utils/dateUtils');
      const expiryDate = calculateMonthlyExpiry(); // 1 mês a partir de agora

      user.subscriptionStatus = 'active';
      user.subscriptionExpiry = expiryDate;
      user.lastPaymentDate = new Date();
      user.isActive = true;
      
      // Atualizar telefone se fornecido e não existir
      if (phone && !user.phone) {
        user.phone = phone;
      }

      await user.save();

      console.log(`✅ Assinatura renovada para usuário: ${email}`);

      // Enviar email de renovação (opcional)
      // await credentialsEmailService.sendRenewalEmail(...)

      return res.status(200).json({
        success: true,
        message: 'Assinatura renovada com sucesso',
        userId: user._id
      });
    }

    // 6. Criar novo usuário
    console.log(`🆕 Criando novo usuário para: ${email}`);

    // Gerar senha segura
    const generatedPassword = generateSecurePassword(12);

    // Criar data de expiração (1 mês a partir de agora)
    // Usar função segura para adicionar meses (evita problemas com mudança de ano)
    const { calculateMonthlyExpiry } = require('../utils/dateUtils');
    const expiryDate = calculateMonthlyExpiry();

    // Criar usuário
    user = await User.create({
      name,
      email,
      password: generatedPassword,
      phone: phone || undefined,
      role: 'psychologist',
      profession: 'psychologist',
      crp: '', // CRP será coletado depois ou pode ser solicitado no checkout
      subscriptionStatus: 'active',
      subscriptionExpiry: expiryDate,
      lastPaymentDate: new Date(),
      paymentAmount: 89, // Valor padrão da assinatura
      paymentMethod: 'credit_card',
      isActive: true,
      lgpdConsent: {
        dataProcessingConsent: true,
        marketingConsent: false,
        improvementConsent: false,
        consentDate: new Date(),
        ipAddress: req.ip || req.headers['x-forwarded-for'] || 'unknown'
      }
    });

    console.log(`✅ Usuário criado: ${user._id}`);

    // 7. Enviar email com credenciais
    try {
      const loginUrl = process.env.FRONTEND_URL 
        ? `${process.env.FRONTEND_URL}/login`
        : 'https://www.healtharea.com.br/login';

      await enviarEmailCadastro({
        name: user.name,
        email: user.email,
        loginUrl,
        paymentUrl: undefined // Hotmart já processou o pagamento
      });

      console.log(`✅ Email de credenciais enviado para: ${email}`);
    } catch (emailError) {
      console.error('❌ Erro ao enviar email de credenciais:', emailError);
      // Não falhar o webhook se email falhar - usuário pode solicitar recuperação depois
    }

    // 8. Responder ao Hotmart
    return res.status(200).json({
      success: true,
      message: 'Usuário criado e email enviado com sucesso',
      userId: user._id,
      transactionId
    });

  } catch (error) {
    console.error('❌ Erro ao processar webhook do Hotmart:', error);
    
    // Sempre retornar 200 para o Hotmart para evitar reenvios
    // Mas logar o erro para investigação
    return res.status(200).json({
      success: false,
      message: 'Erro ao processar webhook (verificar logs)'
    });
  }
};

/**
 * Endpoint de teste para validar configuração
 * @route GET /api/hotmart/test
 * @access Public
 */
export const testHotmartConfig = async (req: Request, res: Response) => {
  try {
    const hasSecret = !!process.env.HOTMART_WEBHOOK_SECRET;
    const hasEmail = !!(process.env.EMAIL_USER && process.env.EMAIL_PASS);

    return res.status(200).json({
      success: true,
      config: {
        webhookSecret: hasSecret ? '✅ Configurado' : '❌ Não configurado',
        emailService: hasEmail ? '✅ Configurado' : '❌ Não configurado',
        frontendUrl: process.env.FRONTEND_URL || '❌ Não configurado'
      },
      message: hasSecret && hasEmail 
        ? 'Configuração completa' 
        : 'Algumas configurações estão faltando'
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Erro ao verificar configuração'
    });
  }
};

