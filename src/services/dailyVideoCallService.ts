import crypto from "crypto"
import axios from "axios"

export interface DailyRoomData {
  roomName: string
  roomUrl: string
  token: string
  expiresAt: Date
  publicUrl: string
}

export class DailyVideoCallService {
  private static readonly DAILY_API_KEY = process.env.DAILY_API_KEY || ""
  private static readonly DAILY_DOMAIN = process.env.DAILY_DOMAIN || "" // Ex: seudominio.daily.co
  private static readonly TOKEN_EXPIRY_HOURS = 24
  
  /**
   * Cria uma sala no Daily.co
   */
  static async createRoom(sessionId: string, psychologistName: string): Promise<DailyRoomData> {
    try {
      // Gerar nome único da sala
      const timestamp = Date.now().toString(36)
      const randomPart = crypto.randomBytes(8).toString('hex')
      const sessionPart = sessionId.toString().padStart(10, '0')
      const roomName = `session-${sessionPart}-${timestamp}-${randomPart}`

      // Gerar token de acesso
      const token = crypto.randomBytes(32).toString('hex')

      // Data de expiração
      const expiresAt = new Date()
      expiresAt.setHours(expiresAt.getHours() + this.TOKEN_EXPIRY_HOURS)
      const expiryTimestamp = Math.floor(expiresAt.getTime() / 1000)

      let roomUrl = ""

      // Se tem API key configurada, criar sala via API
      if (this.DAILY_API_KEY) {
        const response = await axios.post(
          'https://api.daily.co/v1/rooms',
          {
            name: roomName,
            privacy: 'public', // Sala pública (qualquer um com link pode entrar)
            properties: {
              enable_screenshare: true,
              enable_chat: true,
              enable_knocking: false, // SEM lobby/moderador
              enable_prejoin_ui: false, // Entrada direta
              start_video_off: false,
              start_audio_off: false,
              exp: expiryTimestamp, // Sala expira em 24h
              max_participants: 2, // Apenas psicólogo e paciente
            }
          },
          {
            headers: {
              'Authorization': `Bearer ${this.DAILY_API_KEY}`,
              'Content-Type': 'application/json'
            }
          }
        )

        roomUrl = response.data.url
        console.log('✅ Sala Daily.co criada:', roomUrl)
      } else {
        // Modo de desenvolvimento sem API key
        // Usa domínio público do Daily.co (limitado mas funcional para testes)
        console.warn('⚠️ DAILY_API_KEY não configurada. Usando modo de teste.')
        roomUrl = `https://jjosino.daily.co/${roomName}`
      }

      // URL pública para o paciente acessar
      const baseUrl = process.env.FRONTEND_URL || "http://localhost:4200"
      const publicUrl = `${baseUrl}/video-call/${token}`

      return {
        roomName,
        roomUrl,
        token,
        expiresAt,
        publicUrl
      }
    } catch (error: any) {
      console.error('❌ Erro ao criar sala Daily.co:', error.response?.data || error.message)
      throw new Error(`Erro ao criar sala de videochamada: ${error.message}`)
    }
  }

  /**
   * Valida se token ainda é válido
   */
  static isTokenValid(expiresAt: Date): boolean {
    return new Date() < expiresAt
  }

  /**
   * Deleta uma sala (opcional - salas expiram automaticamente)
   */
  static async deleteRoom(roomName: string): Promise<void> {
    if (!this.DAILY_API_KEY) {
      console.warn('⚠️ Não é possível deletar sala sem DAILY_API_KEY')
      return
    }

    try {
      await axios.delete(
        `https://api.daily.co/v1/rooms/${roomName}`,
        {
          headers: {
            'Authorization': `Bearer ${this.DAILY_API_KEY}`
          }
        }
      )
      console.log('✅ Sala Daily.co deletada:', roomName)
    } catch (error: any) {
      console.error('❌ Erro ao deletar sala:', error.response?.data || error.message)
    }
  }

  /**
   * Gera mensagem para compartilhar via WhatsApp/SMS
   */
  static generateShareMessage(publicUrl: string, psychologistName: string, sessionDate: string, sessionTime: string): string {
    return `🎥 *Sessão Online de Psicologia*\n\n` +
           `Psicólogo(a): ${psychologistName}\n` +
           `Data: ${sessionDate}\n` +
           `Horário: ${sessionTime}\n\n` +
           `Clique no link para entrar na videochamada:\n${publicUrl}\n\n` +
           `⚠️ Este link é válido apenas para esta sessão e expira em 24h.`
  }

  /**
   * Gera mensagem para email
   */
  static generateEmailMessage(publicUrl: string, psychologistName: string, sessionDate: string, sessionTime: string): string {
    return `
      <h2>🎥 Sessão Online de Psicologia</h2>
      <p><strong>Psicólogo(a):</strong> ${psychologistName}</p>
      <p><strong>Data:</strong> ${sessionDate}</p>
      <p><strong>Horário:</strong> ${sessionTime}</p>
      <br>
      <p>Clique no botão abaixo para entrar na videochamada:</p>
      <a href="${publicUrl}" style="background-color: #4CAF50; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
        Entrar na Videochamada
      </a>
      <br><br>
      <p><small>⚠️ Este link é válido apenas para esta sessão e expira em 24 horas.</small></p>
    `
  }
}
