import crypto from "crypto"

export interface VideoCallData {
  roomId: string
  videoCallUrl: string
  token: string
  expiresAt: Date
  publicUrl: string
}

export class VideoCallService {
  // Usar meet.jit.si - servidor público oficial
  private static readonly JITSI_DOMAIN = "meet.jit.si"
  private static readonly TOKEN_EXPIRY_HOURS = 24 // Token expires in 24 hours
  
  /**
   * Generates a unique video call room and access token
   */
  static generateVideoCallData(sessionId: string, psychologistName: string): VideoCallData {
    // Gerar roomId mais longo e único para evitar lobby automático
    // Salas com nomes mais longos não ativam o lobby no Jitsi público
    const timestamp = Date.now().toString(36); // Timestamp em base36 (mais curto)
    const randomPart = crypto.randomBytes(8).toString('hex'); // 16 caracteres aleatórios (aumentado)
    const sessionPart = sessionId.toString().padStart(10, '0'); // Garantir 10 dígitos
    const roomId = `healtharea-session-${sessionPart}-${timestamp}-${randomPart}`;

    // Gerar token seguro para acesso do paciente
    const token = crypto.randomBytes(32).toString('hex');

    // Definir data de expiração (24 horas a partir de agora)
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + this.TOKEN_EXPIRY_HOURS);

    // Gerar URL do Jitsi Meet
    const videoCallUrl = `https://${this.JITSI_DOMAIN}/${roomId}`;

    // Gerar URL pública de acesso para o paciente
    const baseUrl = process.env.FRONTEND_URL || "http://localhost:4200";
    const publicUrl = `${baseUrl}/video-call/${token}`;

    return {
      roomId,
      videoCallUrl,
      token,
      expiresAt,
      publicUrl
    }
  }
  
  /**
   * Validates if a token is still valid
   */
  static isTokenValid(expiresAt: Date): boolean {
    return new Date() < expiresAt
  }
  
  /**
   * Generates Jitsi Meet configuration for embedded use
   */
  static getJitsiConfig(roomId: string, userName: string, userEmail?: string) {
    return {
      roomName: roomId,
      width: '100%',
      height: '100%',
      parentNode: undefined, // Will be set by the component
      userInfo: {
        displayName: userName,
        email: userEmail
      },
      configOverwrite: {
        startWithAudioMuted: true,
        startWithVideoMuted: false,
        enableWelcomePage: false,
        enableUserRolesBasedOnToken: false,
        prejoinPageEnabled: false,
        disableDeepLinking: true,
        disableInviteFunctions: true,
        disableAddingToCalendar: true,
        disableProfile: true,
      },
      interfaceConfigOverwrite: {
        TOOLBAR_BUTTONS: [
          'microphone', 'camera', 'fullscreen',
          'fodeviceselection', 'hangup', 'profile',
          'chat', 'recording', 'livestreaming', 'etherpad',
          'sharedvideo', 'settings', 'raisehand',
          'videoquality', 'filmstrip', 'invite',
          'feedback', 'stats', 'shortcuts',
          'tileview', 'videobackgroundblur', 'download',
          'help', 'mute-everyone'
        ],
        SETTINGS_SECTIONS: ['devices', 'language', 'moderator', 'profile', 'calendar'],
        SHOW_JITSI_WATERMARK: false,
        SHOW_WATERMARK_FOR_GUESTS: false,
        SHOW_BRAND_WATERMARK: false,
        BRAND_WATERMARK_LINK: "",
        SHOW_POWERED_BY: false,
        DEFAULT_WELCOME_PAGE_LOGO_URL: ""
      }
    }
  }
  
  /**
   * Creates a simplified room ID for display
   */
  static getDisplayRoomId(roomId: string): string {
    return roomId.split('_').slice(0, 2).join('_')
  }
  
  /**
   * Generates a share message for WhatsApp/SMS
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
   * Generates email-friendly message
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