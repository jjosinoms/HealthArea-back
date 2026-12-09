import rateLimit from "express-rate-limit"

/**
 * Rate limiting específico para envio de mensagens no chat
 * Previne spam e abuso do sistema de mensagens
 */
export const chatMessageRateLimit = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minuto
  max: 30, // máximo 30 mensagens por minuto
  message: {
    success: false,
    message: "Muitas mensagens enviadas. Aguarde um momento antes de enviar outra.",
    code: "RATE_LIMIT_EXCEEDED"
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Usar IP + conversationId como chave para limitar por conversa
  keyGenerator: (req) => {
    const ip = req.ip || req.headers['x-forwarded-for'] as string || 'unknown'
    const conversationId = req.params.conversationId || 'general'
    return `chat:${ip}:${conversationId}`
  }
})

/**
 * Rate limiting para leitura de mensagens (mais permissivo)
 * Previne polling excessivo
 */
export const chatReadRateLimit = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minuto
  max: 120, // máximo 120 requisições de leitura por minuto (2 por segundo)
  message: {
    success: false,
    message: "Muitas requisições. Aguarde um momento.",
    code: "RATE_LIMIT_EXCEEDED"
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const ip = req.ip || req.headers['x-forwarded-for'] as string || 'unknown'
    return `chat-read:${ip}`
  }
})

/**
 * Rate limiting para geração de links de acesso
 * Mais restritivo para evitar geração em massa
 */
export const accessLinkRateLimit = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutos
  max: 10, // máximo 10 links por 5 minutos
  message: {
    success: false,
    message: "Muitos links gerados. Aguarde alguns minutos.",
    code: "RATE_LIMIT_EXCEEDED"
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const ip = req.ip || req.headers['x-forwarded-for'] as string || 'unknown'
    return `access-link:${ip}`
  }
})

