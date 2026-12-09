// src/services/hotmartService.ts
// Serviço para integração com Hotmart

import crypto from 'crypto';

interface HotmartWebhookPayload {
  event: string;
  data: {
    purchase: {
      buyer: {
        email: string;
        name: string;
        phone?: string;
      };
      product: {
        id: string;
        name: string;
      };
      transaction: string;
      status: string;
      purchase_date: string;
      order_date: string;
    };
  };
}

export class HotmartService {
  private webhookSecret: string;

  constructor() {
    this.webhookSecret = process.env.HOTMART_WEBHOOK_SECRET || '';
    
    if (!this.webhookSecret) {
      console.warn('⚠️ HOTMART_WEBHOOK_SECRET não configurado');
    }
  }

  /**
   * Valida a assinatura do webhook do Hotmart
   * @param payload - Payload do webhook (string ou objeto)
   * @param signature - Assinatura recebida no header X-Hotmart-Hmac-Sha256
   * @returns true se válido, false caso contrário
   */
  validateWebhookSignature(payload: string | object, signature: string): boolean {
    if (!this.webhookSecret) {
      console.warn('⚠️ Webhook secret não configurado, pulando validação');
      return true; // Em desenvolvimento, pode pular validação
    }

    if (!signature) {
      console.error('❌ Assinatura não fornecida');
      return false;
    }

    // Converter payload para string se for objeto
    const payloadString = typeof payload === 'string' 
      ? payload 
      : JSON.stringify(payload);

    // Calcular HMAC SHA256
    const calculatedSignature = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(payloadString)
      .digest('hex');

    // Comparar assinaturas (timing-safe comparison)
    const isValid = crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(calculatedSignature)
    );

    if (!isValid) {
      console.error('❌ Assinatura do webhook inválida');
      console.error('Esperado:', calculatedSignature);
      console.error('Recebido:', signature);
    }

    return isValid;
  }

  /**
   * Processa evento do webhook
   * @param payload - Payload do webhook
   * @returns Dados extraídos do evento
   */
  processWebhookEvent(payload: HotmartWebhookPayload): {
    event: string;
    email: string;
    name: string;
    phone?: string;
    productId: string;
    productName: string;
    transactionId: string;
    status: string;
    purchaseDate: Date;
  } | null {
    try {
      const { event, data } = payload;

      // Verificar se é evento de compra
      if (!event || !data?.purchase) {
        console.warn('⚠️ Evento não é de compra ou dados inválidos');
        return null;
      }

      const { purchase } = data;
      const { buyer, product, transaction, status, purchase_date } = purchase;

      if (!buyer?.email || !buyer?.name) {
        console.error('❌ Dados do comprador incompletos');
        return null;
      }

      return {
        event,
        email: buyer.email.toLowerCase().trim(),
        name: buyer.name.trim(),
        phone: buyer.phone?.trim(),
        productId: product.id,
        productName: product.name,
        transactionId: transaction,
        status: status.toLowerCase(),
        purchaseDate: new Date(purchase_date)
      };
    } catch (error) {
      console.error('❌ Erro ao processar evento do webhook:', error);
      return null;
    }
  }

  /**
   * Verifica se o pagamento foi aprovado
   */
  isPaymentApproved(status: string): boolean {
    const approvedStatuses = ['approved', 'complete', 'paid'];
    return approvedStatuses.includes(status.toLowerCase());
  }

  /**
   * Verifica se o evento é de interesse (compra aprovada)
   */
  isRelevantEvent(event: string): boolean {
    const relevantEvents = [
      'PURCHASE_APPROVED',
      'PURCHASE_COMPLETE',
      'PURCHASE_BILLET_PRINTED' // Pode ser usado para pagamento pendente
    ];
    
    return relevantEvents.includes(event.toUpperCase());
  }
}

export const hotmartService = new HotmartService();

