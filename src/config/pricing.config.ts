/**
 * Configuração de Preços e Regras de Negócio
 * 
 * IMPORTANTE: Este arquivo centraliza todas as configurações de preços.
 * Para alterar preços após os 3 meses iniciais, atualize apenas este arquivo.
 * 
 * Última atualização: Janeiro 2025
 */

export const PRICING_CONFIG = {
  // Período de trial gratuito (em dias)
  TRIAL_DAYS: 7,

  // Preço mensal por cliente/perfil
  MONTHLY_PRICE_PER_CLIENT: 79.90,

  // Preço único (se aplicável)
  ONE_TIME_PRICE: null as number | null,

  // Descontos promocionais (em porcentagem)
  PROMOTIONAL_DISCOUNTS: {
    FIRST_MONTH: 50,      // 50% desconto no primeiro mês
    SECOND_THIRD_MONTH: 30, // 30% desconto no 2º e 3º mês
    ANNUAL: 20            // 20% desconto no pagamento anual
  },

  // Período promocional (data de término)
  PROMOTIONAL_PERIOD_END: new Date('2025-04-01'), // 3 meses após lançamento

  // Limites de notificação (em dias antes da expiração)
  NOTIFICATION_THRESHOLDS: {
    CRITICAL: 1,    // Modal quando faltam 1-2 dias
    WARNING: 3,     // Banner destacado quando faltam 2-3 dias
    INFO: 5         // Notificação informativa quando faltam 5 dias
  }
} as const;

/**
 * Calcula o preço com desconto promocional (se aplicável)
 */
export function calculatePriceWithDiscount(months: number = 1): number {
  const now = new Date();
  const isPromotional = now < PRICING_CONFIG.PROMOTIONAL_PERIOD_END;
  
  if (!isPromotional) {
    return PRICING_CONFIG.MONTHLY_PRICE_PER_CLIENT * months;
  }

  // Aplicar descontos promocionais
  let totalPrice = 0;
  
  for (let month = 1; month <= months; month++) {
    let monthPrice = PRICING_CONFIG.MONTHLY_PRICE_PER_CLIENT;
    
    if (month === 1) {
      // Primeiro mês: 50% desconto
      monthPrice *= (1 - PRICING_CONFIG.PROMOTIONAL_DISCOUNTS.FIRST_MONTH / 100);
    } else if (month === 2 || month === 3) {
      // 2º e 3º mês: 30% desconto
      monthPrice *= (1 - PRICING_CONFIG.PROMOTIONAL_DISCOUNTS.SECOND_THIRD_MONTH / 100);
    }
    
    totalPrice += monthPrice;
  }
  
  return Math.round(totalPrice * 100) / 100; // Arredondar para 2 casas decimais
}

/**
 * Calcula o preço anual com desconto
 */
export function calculateAnnualPrice(): number {
  const monthlyPrice = calculatePriceWithDiscount(12);
  const discount = PRICING_CONFIG.PROMOTIONAL_DISCOUNTS.ANNUAL;
  return Math.round(monthlyPrice * (1 - discount / 100) * 100) / 100;
}

/**
 * Verifica se está no período promocional
 */
export function isPromotionalPeriod(): boolean {
  return new Date() < PRICING_CONFIG.PROMOTIONAL_PERIOD_END;
}

