import cron from 'node-cron'
import User from '../models/User'
import mongoose from 'mongoose'

/**
 * Serviço para gerenciar expiração automática de assinaturas
 */
export class SubscriptionExpiryService {
  private isRunning = false

  /**
   * Aguarda conexão do MongoDB estar pronta
   */
  private async waitForMongoConnection(): Promise<void> {
    // Se já está conectado, retornar imediatamente
    if (mongoose.connection.readyState === 1) {
      return
    }

    // Se está conectando, aguardar
    if (mongoose.connection.readyState === 2) {
      return new Promise((resolve) => {
        mongoose.connection.once('connected', () => resolve())
      })
    }

    // Se não está conectado, tentar conectar
    if (mongoose.connection.readyState === 0) {
      const { connectDB } = await import('../config/database')
      await connectDB()
    }
  }

  /**
   * Atualiza status de assinaturas expiradas
   */
  async updateExpiredSubscriptions(): Promise<void> {
    try {
      // Aguardar conexão do MongoDB estar pronta
      await this.waitForMongoConnection()

      const now = new Date()
      now.setHours(0, 0, 0, 0)

      console.log('🔄 Verificando assinaturas expiradas...')

      // Buscar usuários com assinatura ativa mas data de expiração passada
      const expiredUsers = await User.find({
        role: { $in: ['psychologist', 'doctor', 'dentist', 'nutritionist'] },
        subscriptionStatus: { $in: ['active', 'trial'] },
        subscriptionExpiry: { $lt: now }
      })

      if (expiredUsers.length === 0) {
        console.log('✅ Nenhuma assinatura expirada encontrada')
        return
      }

      console.log(`📋 Encontradas ${expiredUsers.length} assinatura(s) expirada(s)`)

      // Atualizar status para inactive
      const updateResult = await User.updateMany(
        {
          _id: { $in: expiredUsers.map(u => u._id) }
        },
        {
          $set: {
            subscriptionStatus: 'inactive',
            isActive: false
          }
        }
      )

      console.log(`✅ ${updateResult.modifiedCount} assinatura(s) atualizada(s) para inativo`)
    } catch (error) {
      console.error('❌ Erro ao atualizar assinaturas expiradas:', error)
    }
  }

  /**
   * Inicia verificação periódica de assinaturas expiradas
   * Executa diariamente às 00:00 (meia-noite)
   * 
   * Aguarda conexão do MongoDB antes de executar
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.log('⚠️ SubscriptionExpiryService já está rodando')
      return
    }

    // Aguardar conexão do MongoDB antes de executar
    console.log('⏳ Aguardando conexão MongoDB antes de iniciar SubscriptionExpiryService...')
    try {
      await this.waitForMongoConnection()
      console.log('✅ MongoDB conectado, iniciando SubscriptionExpiryService')
    } catch (error) {
      console.error('❌ Erro ao aguardar conexão MongoDB:', error)
      // Continuar mesmo assim - o cron job tentará novamente depois
    }

    // Executar após aguardar conexão (com delay para garantir)
    setTimeout(async () => {
      try {
        await this.updateExpiredSubscriptions()
      } catch (error) {
        console.error('❌ Erro na execução inicial do SubscriptionExpiryService:', error)
      }
    }, 2000) // Aguardar 2 segundos após conexão

    // Agendar execução diária às 00:00
    cron.schedule('0 0 * * *', async () => {
      await this.updateExpiredSubscriptions()
    })

    console.log('✅ SubscriptionExpiryService iniciado - verificará assinaturas expiradas diariamente às 00:00')
    this.isRunning = true
  }

  /**
   * Para o serviço (útil para testes)
   */
  stop(): void {
    this.isRunning = false
    console.log('🛑 SubscriptionExpiryService parado')
  }

  /**
   * Verifica se o serviço está rodando
   */
  getStatus(): boolean {
    return this.isRunning
  }
}

// Exportar instância singleton
export const subscriptionExpiryService = new SubscriptionExpiryService()

