import { type Request, type Response } from "express"
import User, { type IUser } from "../models/User"

// Get all users with subscription info (admin only)
// IMPORTANTE: Por padrão lista TODOS os usuários (ativos e inativos)
// Isso é necessário para o admin poder gerenciar e alterar status de qualquer usuário
export const getAllUsersWithSubscription = async (req: Request, res: Response): Promise<void> => {
  try {
    // Get filter parameters from query
    // Padrão: status='all' e includeInactive='true' para mostrar TODOS os usuários
    const { status = 'all', includeInactive = 'true' } = req.query

    // Build filter based on parameters - include all professional roles except admin
    let filter: any = { 
      role: { $in: ["psychologist", "doctor", "dentist", "nutritionist"] }
    }
    
    // IMPORTANTE: Por padrão mostra TODOS os usuários (ativos e inativos)
    // Isso permite que o admin veja e gerencie todos os usuários, incluindo inativos/suspensos
    // Se includeInactive for 'true' ou status for 'all', mostrar todos (ativo e inativo)
    if (includeInactive === 'true' || status === 'all') {
      // Include both active and inactive users
      // Don't filter by isActive - mostra TODOS os usuários para permitir gerenciamento completo
    } else if (status === 'suspended') {
      // Show only suspended users
      filter.subscriptionStatus = 'suspended'
      filter.isActive = false
    } else if (status === 'inactive') {
      // Show only inactive users
      filter.isActive = false
      filter.subscriptionStatus = { $ne: 'suspended' } // Not suspended, just inactive
    } else {
      // Default para 'active': show only active users
      filter.isActive = true
    }

    const users = await User.find(filter)
      .select("-password")
      .sort({ createdAt: -1 })

    const usersWithStats = users.map(user => ({
      ...user.toObject(),
      daysUntilExpiry: user.subscriptionExpiry ? 
        Math.ceil((user.subscriptionExpiry.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)) : 0,
      isExpired: user.subscriptionExpiry ? user.subscriptionExpiry < new Date() : false
    }))

    res.json(usersWithStats)
  } catch (error) {
    console.error("❌ Error fetching users with subscription:", error)
    res.status(500).json({ message: "Erro interno do servidor" })
  }
}

// Update user subscription status (admin only)
export const updateUserSubscription = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId } = req.params
    const { 
      subscriptionStatus, 
      subscriptionExpiry, 
      paymentAmount, 
      paymentMethod,
      name,
      email,
      crp,
      specialization,
      phone,
      isActive,
      mercadoPagoPreferenceId,
      mercadoPagoPaymentId,
      mercadoPagoExternalReference,
      mercadoPagoPaymentLink
    } = req.body

    const user = await User.findById(userId)
    
    if (!user) {
      res.status(404).json({ message: "Usuário não encontrado" })
      return
    }

    if (user.role === "admin") {
      res.status(400).json({ message: "Não é possível alterar assinatura de administradores" })
      return
    }

    // Prepare update data - aceita todos os campos do modelo User
    const updateData: any = {}
    
    // Subscription fields
    if (subscriptionStatus) updateData.subscriptionStatus = subscriptionStatus
    if (subscriptionExpiry) updateData.subscriptionExpiry = new Date(subscriptionExpiry)
    if (paymentAmount !== undefined) {
      updateData.paymentAmount = paymentAmount
      updateData.lastPaymentDate = new Date()
    }
    if (paymentMethod) updateData.paymentMethod = paymentMethod
    
    // Mercado Pago fields
    if (mercadoPagoPreferenceId !== undefined) updateData.mercadoPagoPreferenceId = mercadoPagoPreferenceId
    if (mercadoPagoPaymentId !== undefined) updateData.mercadoPagoPaymentId = mercadoPagoPaymentId
    if (mercadoPagoExternalReference !== undefined) updateData.mercadoPagoExternalReference = mercadoPagoExternalReference
    if (mercadoPagoPaymentLink !== undefined) updateData.mercadoPagoPaymentLink = mercadoPagoPaymentLink
    
    // User profile fields
    if (name) updateData.name = name
    if (email) updateData.email = email
    if (crp) updateData.crp = crp
    if (specialization) updateData.specialization = specialization
    if (phone) updateData.phone = phone
    if (isActive !== undefined) updateData.isActive = isActive

    // Sempre atualiza o consentimento LGPD para compliance
    updateData.lgpdConsent = {
      dataProcessingConsent: user.lgpdConsent?.dataProcessingConsent ?? true,
      consentDate: user.lgpdConsent?.consentDate ? new Date(user.lgpdConsent.consentDate) : new Date(),
      ipAddress: req.ip || req.headers['x-forwarded-for'] || 'unknown',
    };

    console.log(`📝 Atualizando usuário ${userId} com dados:`, updateData)

    // Use findByIdAndUpdate to bypass LGPD validation
    await User.findByIdAndUpdate(
      userId,
      updateData,
      { runValidators: false }
    )

    // Return user without password
    const updatedUser = await User.findById(userId).select("-password")
    
    res.json({
      message: "Dados do usuário atualizados com sucesso",
      user: updatedUser
    })
  } catch (error) {
    console.error("❌ Error updating user subscription:", error)
    res.status(500).json({ message: "Erro interno do servidor" })
  }
}

// Suspend user access (admin only)
export const suspendUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId } = req.params
    const { reason } = req.body

    const user = await User.findById(userId)
    
    if (!user) {
      res.status(404).json({ message: "Usuário não encontrado" })
      return
    }

    if (user.role === "admin") {
      res.status(400).json({ message: "Não é possível suspender administradores" })
      return
    }

    // Use findByIdAndUpdate to bypass LGPD validation
    await User.findByIdAndUpdate(
      userId,
      { 
        subscriptionStatus: "suspended",
        isActive: false,
        lgpdConsent: {
          dataProcessingConsent: user.lgpdConsent?.dataProcessingConsent ?? true,
          consentDate: user.lgpdConsent?.consentDate ? new Date(user.lgpdConsent.consentDate) : new Date(),
          ipAddress: req.ip || req.headers['x-forwarded-for'] || 'unknown',
        }
      },
      { runValidators: false }
    )

    console.log(`🚫 User ${user.email} suspended. Reason: ${reason || 'No reason provided'}`)
    
    res.json({
      message: "Usuário suspenso com sucesso",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        subscriptionStatus: "suspended",
        isActive: false
      }
    })
  } catch (error) {
    console.error("❌ Error suspending user:", error)
    res.status(500).json({ message: "Erro interno do servidor" })
  }
}

// Reactivate user access (admin only)
export const reactivateUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId } = req.params

    const user = await User.findById(userId)
    
    if (!user) {
      res.status(404).json({ message: "Usuário não encontrado" })
      return
    }

    // Extend subscription by 30 days if reactivating
    const now = new Date()
    const expiryDate = user.subscriptionExpiry && user.subscriptionExpiry > now 
      ? user.subscriptionExpiry 
      : now
    const newExpiryDate = new Date(expiryDate.getTime() + 30 * 24 * 60 * 60 * 1000)
    
    // Use findByIdAndUpdate to bypass LGPD validation
    await User.findByIdAndUpdate(
      userId,
      { 
        subscriptionStatus: "active",
        isActive: true,
        subscriptionExpiry: newExpiryDate,
        lgpdConsent: {
          dataProcessingConsent: user.lgpdConsent?.dataProcessingConsent ?? true,
          consentDate: user.lgpdConsent?.consentDate ? new Date(user.lgpdConsent.consentDate) : new Date(),
          ipAddress: req.ip || req.headers['x-forwarded-for'] || 'unknown',
        }
      },
      { runValidators: false }
    )

    console.log(`✅ User ${user.email} reactivated`)
    
    res.json({
      message: "Usuário reativado com sucesso",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        subscriptionStatus: "active",
        subscriptionExpiry: newExpiryDate,
        isActive: true
      }
    })
  } catch (error) {
    console.error("❌ Error reactivating user:", error)
    res.status(500).json({ message: "Erro interno do servidor" })
  }
}

// Get subscription statistics (admin only)
export const getSubscriptionStats = async (req: Request, res: Response): Promise<void> => {
  try {
    // Filter for all professional roles except admin
    const professionalRoles = ["psychologist", "doctor", "dentist", "nutritionist"]
    
    const totalUsers = await User.countDocuments({ role: { $in: professionalRoles } })
    const activeUsers = await User.countDocuments({ 
      role: { $in: professionalRoles }, 
      subscriptionStatus: "active" 
    })
    const trialUsers = await User.countDocuments({ 
      role: { $in: professionalRoles }, 
      subscriptionStatus: "trial" 
    })
    const suspendedUsers = await User.countDocuments({ 
      role: { $in: professionalRoles }, 
      subscriptionStatus: "suspended" 
    })
    const inactiveUsers = await User.countDocuments({ 
      role: { $in: professionalRoles }, 
      subscriptionStatus: "inactive" 
    })

    // Users expiring in the next 7 days
    const sevenDaysFromNow = new Date()
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7)
    
    const expiringUsers = await User.countDocuments({
      role: { $in: professionalRoles },
      subscriptionExpiry: { $lte: sevenDaysFromNow },
      subscriptionStatus: { $in: ["active", "trial"] }
    })

    // Calculate total revenue (last payment amounts)
    const revenueResult = await User.aggregate([
      { $match: { role: { $in: professionalRoles }, paymentAmount: { $gt: 0 } } },
      { $group: { _id: null, totalRevenue: { $sum: "$paymentAmount" } } }
    ])

    const totalRevenue = revenueResult.length > 0 ? revenueResult[0].totalRevenue : 0

    res.json({
      totalUsers,
      activeUsers,
      trialUsers,
      suspendedUsers,
      inactiveUsers,
      expiringUsers,
      totalRevenue,
      activePercentage: totalUsers > 0 ? Math.round((activeUsers / totalUsers) * 100) : 0
    })
  } catch (error) {
    console.error("❌ Error fetching subscription stats:", error)
    res.status(500).json({ message: "Erro interno do servidor" })
  }
}

// Get payment history for all users (admin only)
export const getPaymentHistory = async (req: Request, res: Response): Promise<void> => {
  try {
    // Include all professional roles except admin
    const professionalRoles = ["psychologist", "doctor", "dentist", "nutritionist"]
    
    const users = await User.find({ 
      role: { $in: professionalRoles },
      $or: [
        { lastPaymentDate: { $exists: true } },
        { paymentAmount: { $gt: 0 } }
      ]
    })
    .select("name email subscriptionStatus subscriptionExpiry lastPaymentDate paymentAmount paymentMethod")
    .sort({ lastPaymentDate: -1 })

    const paymentHistory = users.map(user => ({
      _id: `${user._id}-${user.lastPaymentDate || Date.now()}`,
      userId: user._id,
      userName: user.name,
      userEmail: user.email,
      amount: user.paymentAmount || 0,
      method: user.paymentMethod || '',
      status: determinePaymentStatus(user),
      date: user.lastPaymentDate || user.createdAt,
      subscriptionPeriod: calculateSubscriptionPeriod(user.subscriptionExpiry),
      notes: generatePaymentNotes(user)
    }))

    res.json({ data: paymentHistory })
  } catch (error) {
    console.error("❌ Error fetching payment history:", error)
    res.status(500).json({ message: "Erro interno do servidor" })
  }
}

// Helper functions
function determinePaymentStatus(user: IUser): 'paid' | 'pending' | 'failed' {
  if (!user.lastPaymentDate) return 'pending'
  if (user.subscriptionStatus === 'suspended') return 'failed'
  if (user.subscriptionStatus === 'active') return 'paid'
  return 'pending'
}

function calculateSubscriptionPeriod(subscriptionExpiry?: Date): string {
  if (!subscriptionExpiry) return 'N/A'
  
  const now = new Date()
  const expiry = new Date(subscriptionExpiry)
  const diffMonths = Math.round((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 30))
  
  if (diffMonths <= 0) return 'Expirado'
  if (diffMonths === 1) return '1 mês'
  return `${diffMonths} meses`
}

function generatePaymentNotes(user: IUser): string {
  const notes = []
  
  if (user.subscriptionStatus === 'trial') {
    notes.push('Período trial')
  }
  
  if (user.subscriptionExpiry && user.subscriptionExpiry < new Date()) {
    notes.push('Assinatura expirada')
  }
  
  if (user.subscriptionStatus === 'suspended') {
    notes.push('Acesso suspenso')
  }
  
  return notes.join(', ') || 'Pagamento regular'
}

// Renew subscription - Create payment link for expired users
export const renewSubscription = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = req.user as IUser | undefined

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Usuário não autenticado"
      })
      return
    }

    // Check if user is admin (admins don't need subscription)
    if (user.role === 'admin') {
      res.status(400).json({
        success: false,
        message: "Administradores não precisam renovar assinatura"
      })
      return
    }

    // Create payment preference
    // Usar criarPagamento diretamente (mesma abordagem usada em authController e publicController)
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { criarPagamento } = require("../mercadopago")
    
    const paymentLink = await criarPagamento({
      title: "Renovação de Assinatura - Health Area",
      price: 79.90,
      userId: String(user._id),
      payerEmail: user.email
    })

    console.log(`💳 Link de renovação criado para usuário ${user.email}`)

    res.json({
      success: true,
      message: "Link de pagamento gerado com sucesso",
      paymentLink: paymentLink.init_point || paymentLink.sandbox_init_point,
      paymentId: paymentLink.id
    })
  } catch (error: any) {
    console.error("❌ Error creating renewal payment:", error)
    
    // Log detalhado do erro
    if (error.response) {
      console.error("❌ Mercado Pago API Error:", {
        status: error.response.status,
        statusText: error.response.statusText,
        data: error.response.data
      })
    }
    
    if (error.message) {
      console.error("❌ Error message:", error.message)
    }
    
    // Retornar mensagem mais específica
    let errorMessage = "Erro ao gerar link de pagamento"
    
    if (error.response?.status === 401) {
      errorMessage = "Token do Mercado Pago inválido. Verifique MERCADOPAGO_ACCESS_TOKEN"
    } else if (error.response?.status === 400) {
      errorMessage = `Dados inválidos: ${error.response?.data?.message || error.message}`
    } else if (error.message?.includes('accessToken')) {
      errorMessage = "Token do Mercado Pago não configurado"
    } else if (error.message) {
      errorMessage = `Erro: ${error.message}`
    }
    
    res.status(500).json({
      success: false,
      message: errorMessage,
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    })
  }
}

// Get subscription status for current user
export const getSubscriptionStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = req.user as IUser | undefined

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Usuário não autenticado"
      })
      return
    }

    const now = new Date()
    const isExpired = user.subscriptionStatus === 'inactive' || 
                     (user.subscriptionExpiry && user.subscriptionExpiry < now)

    const daysUntilExpiry = user.subscriptionExpiry ? 
      Math.ceil((user.subscriptionExpiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : 0

    res.json({
      success: true,
      subscription: {
        status: user.subscriptionStatus,
        expiry: user.subscriptionExpiry,
        isExpired: isExpired,
        canRenew: isExpired && user.subscriptionStatus !== 'suspended',
        daysUntilExpiry: daysUntilExpiry,
        shouldShowNotification: (daysUntilExpiry <= 5 && daysUntilExpiry >= 0) || isExpired
      }
    })
  } catch (error) {
    console.error("❌ Error fetching subscription status:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao buscar status da assinatura"
    })
  }
}