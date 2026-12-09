import type { Request, Response, NextFunction } from "express"
import type { IUser } from "../models/User"

/**
 * Middleware para bloquear funcionalidades quando assinatura está expirada
 * 
 * IMPORTANTE: Este middleware NÃO bloqueia o login, apenas funcionalidades.
 * O usuário pode fazer login e ver seus dados, mas não pode criar/editar/deletar.
 * 
 * Rotas que DEVEM usar este middleware:
 * - POST /api/patients (criar paciente)
 * - PUT /api/patients/:id (editar paciente)
 * - DELETE /api/patients/:id (deletar paciente)
 * - POST /api/sessions (criar sessão)
 * - PUT /api/sessions/:id (editar sessão)
 * - DELETE /api/sessions/:id (deletar sessão)
 * - POST /api/medical-records (criar prontuário)
 * - PUT /api/medical-records/:id (editar prontuário)
 * 
 * Rotas que NÃO devem usar este middleware (permitir mesmo expirado):
 * - GET /api/auth/me (ver perfil)
 * - GET /api/patients (listar pacientes - somente leitura)
 * - GET /api/patients/:id (ver paciente - somente leitura)
 * - GET /api/sessions (listar sessões - somente leitura)
 * - GET /api/subscriptions/status (ver status)
 * - POST /api/subscriptions/renew (renovar assinatura)
 */
export const blockExpiredSubscription = (req: Request, res: Response, next: NextFunction): void => {
  const user = req.user as IUser | undefined

  // Admins sempre têm acesso
  if (!user || user.role === 'admin') {
    return next()
  }

  // Verificar se assinatura está expirada
  // Trial ativo (não expirado) permite acesso completo
  const now = new Date();
  const expiry = user.subscriptionExpiry ? new Date(user.subscriptionExpiry) : null;
  
  // Se está em trial e ainda não expirou, permitir acesso
  if (user.subscriptionStatus === 'trial' && expiry && expiry > now) {
    console.log(`✅ Permitindo acesso completo para usuário ${user.email} - período de trial ativo`)
    return next()
  }
  
  // Verificar se assinatura está expirada ou inativa
  const isExpired = user.subscriptionStatus === 'inactive' || 
                   (expiry && expiry < now)

  if (isExpired) {
    console.log(`🚫 Bloqueando funcionalidade para usuário ${user.email} - assinatura expirada`)
    
    res.status(403).json({
      success: false,
      message: "Assinatura expirada. Renove sua assinatura para continuar usando esta funcionalidade.",
      code: "SUBSCRIPTION_EXPIRED",
      canRenew: true,
      subscriptionStatus: user.subscriptionStatus,
      subscriptionExpiry: user.subscriptionExpiry
    })
    return
  }

  // Assinatura válida, permitir acesso
  next()
}

