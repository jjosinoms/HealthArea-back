import rateLimit from "express-rate-limit";
import { AuthRequest } from "./auth";

/**
 * Rate limiting específico para IA baseado em usuário autenticado
 * Permite 120 requisições por minuto por usuário (muito generoso para uso normal)
 * Se o usuário não estiver autenticado, usa IP como fallback
 */
export const aiRateLimit = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minuto
  max: 120, // 120 requisições por minuto por usuário (aumentado de 60 para 120)
  message: {
    success: false,
    message: "Limite de requisições atingido. Aguarde um momento antes de tentar novamente."
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Usar user ID se autenticado, senão usar IP
  keyGenerator: (req) => {
    const authReq = req as AuthRequest;
    if (authReq.user?._id) {
      return `ai:user:${authReq.user._id}`;
    }
    // Fallback para IP se não autenticado (não deveria acontecer, mas por segurança)
    const ip = req.ip || req.headers['x-forwarded-for'] as string || 'unknown';
    return `ai:ip:${ip}`;
  },
  skip: (req) => {
    // Não aplicar rate limit no status
    return req.method === 'GET' && req.path.includes('/api/ai/status');
  },
  // Handler customizado para logar eventos de rate limit
  handler: async (req, res) => {
    try {
      const { logSecurityEvent } = await import("../services/securityMonitoring");
      const authReq = req as AuthRequest;
      logSecurityEvent('AI_RATE_LIMIT_EXCEEDED', {
        userId: authReq.user?._id?.toString() || 'unknown',
        ipAddress: req.ip || req.headers['x-forwarded-for'] as string || 'unknown',
        userAgent: req.get('User-Agent'),
        details: { path: req.path, method: req.method }
      });
    } catch (error) {
      // Não falhar se o logging não funcionar
      console.error('Error logging AI rate limit event:', error);
    }
    
    res.status(429).json({
      success: false,
      message: "Limite de requisições atingido. Aguarde um momento antes de tentar novamente."
    });
  }
});

