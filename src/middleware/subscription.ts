import { type Request, type Response, type NextFunction } from "express"
import { type IUser } from "../models/User"

// Extend Request interface to include user
declare global {
  namespace Express {
    interface Request {
      user?: IUser
    }
  }
}

export const checkSubscription = (req: Request, res: Response, next: NextFunction): void => {
  const user = req.user

  if (!user) {
    console.log('🚨 checkSubscription: Usuário não autenticado')
    res.status(401).json({ message: "Usuário não autenticado" })
    return
  }

  console.log(`🔍 checkSubscription: Verificando usuário ${user.email}`)
  console.log(`👤 Role: ${user.role}`)
  console.log(`📊 subscriptionStatus: ${user.subscriptionStatus}`)
  console.log(`📅 subscriptionExpiry: ${user.subscriptionExpiry}`)

  // Admins always have access
  if (user.role === "admin") {
    console.log('✅ checkSubscription: Admin bypass')
    next()
    return
  }

  // NOVA LÓGICA: Apenas SUSPENDED bloqueia completamente
  // INACTIVE e EXPIRED não bloqueiam - use blockExpiredSubscription para funcionalidades
  if (user.subscriptionStatus === "suspended") {
    console.log('❌ checkSubscription: Assinatura suspensa')
    res.status(403).json({ 
      success: false,
      message: "Acesso suspenso. Entre em contato com o administrador.",
      code: "SUBSCRIPTION_SUSPENDED"
    })
    return
  }

  // INACTIVE e EXPIRED não bloqueiam neste middleware
  // Se precisar bloquear funcionalidades, use blockExpiredSubscription
  if (user.subscriptionStatus === "inactive") {
    console.log('⚠️ checkSubscription: Assinatura inativa, mas permitindo acesso')
    // Permitir acesso - funcionalidades serão bloqueadas pelo blockExpiredSubscription
  }

  // Check if subscription has expired (apenas log, não bloqueia)
  if (user.subscriptionExpiry && user.subscriptionExpiry < new Date()) {
    console.log('⚠️ checkSubscription: Assinatura expirada, mas permitindo acesso')
    // Permitir acesso - funcionalidades serão bloqueadas pelo blockExpiredSubscription
  }

  console.log('✅ checkSubscription: Acesso permitido')
  next()
}

export const adminOnly = (req: Request, res: Response, next: NextFunction): void => {
  const user = req.user

  if (!user) {
    res.status(401).json({ message: "Usuário não autenticado" })
    return
  }

  if (user.role !== "admin") {
    res.status(403).json({ message: "Acesso negado. Apenas administradores." })
    return
  }

  next()
}
