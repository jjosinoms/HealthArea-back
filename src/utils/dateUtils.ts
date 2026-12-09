/**
 * Utilitários para manipulação de datas
 * 
 * IMPORTANTE: Use estas funções para evitar problemas com mudança de ano
 * e diferentes tamanhos de meses ao adicionar períodos de tempo.
 */

/**
 * Adiciona um número específico de meses a uma data de forma segura
 * @param date Data base
 * @param months Número de meses a adicionar (pode ser negativo para subtrair)
 * @returns Nova data com os meses adicionados
 * 
 * @example
 * const hoje = new Date('2025-12-03');
 * const daquiUmMes = addMonths(hoje, 1); // 2026-01-03
 * 
 * @example
 * const data = new Date('2025-01-31');
 * const proximoMes = addMonths(data, 1); // 2025-02-28 (último dia do mês)
 */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const day = result.getDate();
  
  // Adicionar meses
  result.setMonth(result.getMonth() + months);
  
  // Se o dia original não existe no novo mês (ex: 31 de janeiro -> fevereiro),
  // ajustar para o último dia do mês
  if (result.getDate() !== day) {
    // O mês não tem esse dia, então usar o último dia do mês
    result.setDate(0); // Vai para o último dia do mês anterior
  }
  
  return result;
}

/**
 * Adiciona um número específico de dias a uma data
 * @param date Data base
 * @param days Número de dias a adicionar (pode ser negativo para subtrair)
 * @returns Nova data com os dias adicionados
 */
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * Calcula a data de expiração para uma assinatura mensal
 * Adiciona exatamente 1 mês a partir da data base
 * @param baseDate Data base (se não fornecida, usa a data atual)
 * @returns Data de expiração (1 mês após a data base)
 */
export function calculateMonthlyExpiry(baseDate?: Date): Date {
  const date = baseDate || new Date();
  return addMonths(date, 1);
}

