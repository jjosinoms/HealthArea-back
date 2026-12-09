import cron from 'node-cron'
import User from '../models/User'
import mongoose from 'mongoose'
const { enviarEmailRenovacaoAssinatura } = require('../utils/emailService')

/**
 * Serviço para enviar notificações de renovação de assinatura
 * - Envia email 5 dias antes da expiração
 * - Verifica diariamente assinaturas próximas de expirar
 */
export class SubscriptionNotificationService {
  private isRunning = false
  private readonly DAYS_BEFORE_EXPIRY = 5 // Enviar email 5 dias antes

  /**
   * Aguarda conexão do MongoDB estar pronta
   */
  private async waitForMongoConnection(): Promise<void> {
    if (mongoose.connection.readyState === 1) {
      return
    }

    if (mongoose.connection.readyState === 2) {
      return new Promise((resolve) => {
        mongoose.connection.once('connected', () => resolve())
      })
    }

    if (mongoose.connection.readyState === 0) {
      const { connectDB } = await import('../config/database')
      await connectDB()
    }
  }

  /**
   * Verifica e envia emails para usuários com assinatura expirando em 5 dias
   */
  async checkAndSendRenewalReminders(): Promise<void> {
    try {
      await this.waitForMongoConnection()

      const now = new Date()
      now.setHours(0, 0, 0, 0)

      // Calcular data de expiração em 5 dias
      const targetDate = new Date(now)
      targetDate.setDate(targetDate.getDate() + this.DAYS_BEFORE_EXPIRY)
      targetDate.setHours(23, 59, 59, 999)

      // Calcular início do dia de destino (para buscar assinaturas que expiram nesse dia)
      const targetDateStart = new Date(targetDate)
      targetDateStart.setHours(0, 0, 0, 0)

      const targetDateEnd = new Date(targetDate)
      targetDateEnd.setHours(23, 59, 59, 999)

      console.log(`📧 Verificando assinaturas que expiram em ${this.DAYS_BEFORE_EXPIRY} dias (${targetDateStart.toLocaleDateString('pt-BR')})...`)

      // Buscar usuários com assinatura ativa que expira em 5 dias
      const usersToNotify = await User.find({
        role: { $in: ['psychologist', 'doctor', 'dentist', 'nutritionist'] },
        subscriptionStatus: { $in: ['active', 'trial'] },
        subscriptionExpiry: {
          $gte: targetDateStart,
          $lte: targetDateEnd
        },
        isActive: true
      }).select('name email subscriptionExpiry subscriptionStatus')

      if (usersToNotify.length === 0) {
        console.log('✅ Nenhuma assinatura expirando em 5 dias encontrada')
        return
      }

      console.log(`📋 Encontrados ${usersToNotify.length} usuário(s) para notificar`)

      let successCount = 0
      let errorCount = 0

      // Enviar email para cada usuário
      for (const user of usersToNotify) {
        try {
          if (!user.email) {
            console.log(`⚠️ Usuário ${user._id} não tem email cadastrado, pulando...`)
            continue
          }

          const expiryDate = user.subscriptionExpiry || new Date()
          const daysUntilExpiry = Math.ceil(
            (expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
          )

          // Construir URL de renovação (ajustar conforme sua URL base)
          const baseUrl = process.env.FRONTEND_URL || process.env.APP_URL || 'https://seu-dominio.com'
          const renewalUrl = `${baseUrl}/subscription/renew`

          await enviarEmailRenovacaoAssinatura({
            name: user.name || 'Usuário',
            email: user.email,
            expiryDate: expiryDate,
            daysUntilExpiry: daysUntilExpiry,
            renewalUrl: renewalUrl
          })

          console.log(`✅ Email de renovação enviado para: ${user.email} (expira em ${daysUntilExpiry} dias)`)
          successCount++

          // Pequeno delay para evitar sobrecarga do servidor de email
          await new Promise(resolve => setTimeout(resolve, 500))
        } catch (error: any) {
          console.error(`❌ Erro ao enviar email para ${user.email}:`, error.message)
          errorCount++
        }
      }

      console.log(`✅ Notificações enviadas: ${successCount} sucesso, ${errorCount} erros`)
    } catch (error) {
      console.error('❌ Erro ao verificar e enviar lembretes de renovação:', error)
    }
  }

  /**
   * Verifica se um usuário específico precisa de notificação
   * (útil para verificar ao fazer login)
   */
  async shouldNotifyUser(userId: string): Promise<{ shouldNotify: boolean; daysUntilExpiry?: number }> {
    try {
      await this.waitForMongoConnection()

      const user = await User.findById(userId).select('subscriptionExpiry subscriptionStatus role')
      
      if (!user || user.role === 'admin') {
        return { shouldNotify: false }
      }

      // Verificar se assinatura está ativa ou trial
      if (!['active', 'trial'].includes(user.subscriptionStatus)) {
        return { shouldNotify: false }
      }

      if (!user.subscriptionExpiry) {
        return { shouldNotify: false }
      }

      const now = new Date()
      const expiryDate = new Date(user.subscriptionExpiry)
      const daysUntilExpiry = Math.ceil(
        (expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      )

      // Notificar se expira em 5 dias ou menos (e ainda não expirou)
      if (daysUntilExpiry <= this.DAYS_BEFORE_EXPIRY && daysUntilExpiry >= 0) {
        return { shouldNotify: true, daysUntilExpiry }
      }

      // Notificar se já expirou
      if (daysUntilExpiry < 0) {
        return { shouldNotify: true, daysUntilExpiry: 0 }
      }

      return { shouldNotify: false }
    } catch (error) {
      console.error('❌ Erro ao verificar se deve notificar usuário:', error)
      return { shouldNotify: false }
    }
  }

  /**
   * Inicia verificação periódica de assinaturas próximas de expirar
   * Executa diariamente às 08:00
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.log('⚠️ SubscriptionNotificationService já está rodando')
      return
    }

    console.log('⏳ Aguardando conexão MongoDB antes de iniciar SubscriptionNotificationService...')
    try {
      await this.waitForMongoConnection()
      console.log('✅ MongoDB conectado, iniciando SubscriptionNotificationService')
    } catch (error) {
      console.error('❌ Erro ao aguardar conexão MongoDB:', error)
    }

    // Executar após aguardar conexão
    setTimeout(async () => {
      try {
        await this.checkAndSendRenewalReminders()
      } catch (error) {
        console.error('❌ Erro na execução inicial do SubscriptionNotificationService:', error)
      }
    }, 3000)

    // Agendar execução diária às 08:00
    cron.schedule('0 8 * * *', async () => {
      await this.checkAndSendRenewalReminders()
    })

    console.log('✅ SubscriptionNotificationService iniciado - verificará assinaturas diariamente às 08:00')
    this.isRunning = true
  }

  /**
   * Para o serviço (útil para testes)
   */
  stop(): void {
    this.isRunning = false
    console.log('🛑 SubscriptionNotificationService parado')
  }

  /**
   * Verifica se o serviço está rodando
   */
  getStatus(): boolean {
    return this.isRunning
  }
}

// Exportar instância singleton
export const subscriptionNotificationService = new SubscriptionNotificationService()

