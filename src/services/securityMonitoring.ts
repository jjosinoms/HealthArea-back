/**
 * Sistema Básico de Monitoramento de Segurança
 * 
 * Registra eventos de segurança importantes para auditoria
 * e detecção de possíveis ataques ou comportamentos suspeitos.
 */

interface SecurityEvent {
  type: 'LOGIN_ATTEMPT' | 'LOGIN_FAILURE' | 'LOGIN_SUCCESS' | 
        'UNAUTHORIZED_ACCESS' | 'RATE_LIMIT_EXCEEDED' | 'AI_RATE_LIMIT_EXCEEDED' |
        'SUSPICIOUS_ACTIVITY' | 'PASSWORD_CHANGE' | 
        'SUBSCRIPTION_CHANGE' | 'DATA_ACCESS' | 'DATA_MODIFICATION' |
        '2FA_CODE_SENT' | '2FA_CODE_RESENT' | '2FA_VERIFICATION_SUCCESS' | '2FA_VERIFICATION_FAILED' |
        '2FA_MAX_ATTEMPTS' | 'DEVICE_REMOVED';
  userId?: string;
  email?: string;
  ipAddress?: string;
  userAgent?: string;
  details?: Record<string, any>;
  timestamp: Date;
}

class SecurityMonitoringService {
  private events: SecurityEvent[] = [];
  private readonly MAX_EVENTS = 1000; // Manter apenas últimos 1000 eventos em memória
  private readonly ALERT_THRESHOLDS = {
    LOGIN_FAILURES: 5, // Alertar após 5 falhas de login
    RATE_LIMIT_HITS: 10, // Alertar após 10 hits de rate limit
    UNAUTHORIZED_ACCESS: 3, // Alertar após 3 tentativas não autorizadas
  };

  /**
   * Registra um evento de segurança
   */
  logEvent(
    type: SecurityEvent['type'],
    options: {
      userId?: string;
      email?: string;
      ipAddress?: string;
      userAgent?: string;
      details?: Record<string, any>;
    } = {}
  ): void {
    const event: SecurityEvent = {
      type,
      userId: options.userId,
      email: options.email,
      ipAddress: options.ipAddress || 'unknown',
      userAgent: options.userAgent || 'unknown',
      details: options.details,
      timestamp: new Date(),
    };

    // Adicionar ao array (FIFO)
    this.events.push(event);

    // Manter apenas últimos MAX_EVENTS
    if (this.events.length > this.MAX_EVENTS) {
      this.events.shift();
    }

    // Verificar se precisa alertar
    this.checkAlerts(event);

    // Log no console (em produção, enviar para serviço de logs)
    this.logToConsole(event);
  }

  /**
   * Verifica se o evento requer alerta
   */
  private checkAlerts(event: SecurityEvent): void {
    const recentEvents = this.getRecentEvents(event.type, 15 * 60 * 1000); // Últimos 15 minutos

    switch (event.type) {
      case 'LOGIN_FAILURE':
        const failures = recentEvents.filter(e => e.type === 'LOGIN_FAILURE' && e.ipAddress === event.ipAddress);
        if (failures.length >= this.ALERT_THRESHOLDS.LOGIN_FAILURES) {
          this.sendAlert(`Múltiplas falhas de login: ${failures.length} tentativas de ${event.ipAddress}`);
        }
        break;

      case 'RATE_LIMIT_EXCEEDED':
        const rateLimitHits = recentEvents.filter(e => e.type === 'RATE_LIMIT_EXCEEDED' && e.ipAddress === event.ipAddress);
        if (rateLimitHits.length >= this.ALERT_THRESHOLDS.RATE_LIMIT_HITS) {
          this.sendAlert(`Rate limit excedido múltiplas vezes: ${rateLimitHits.length} vezes de ${event.ipAddress}`);
        }
        break;

      case 'UNAUTHORIZED_ACCESS':
        const unauthorized = recentEvents.filter(e => e.type === 'UNAUTHORIZED_ACCESS' && e.ipAddress === event.ipAddress);
        if (unauthorized.length >= this.ALERT_THRESHOLDS.UNAUTHORIZED_ACCESS) {
          this.sendAlert(`Múltiplas tentativas de acesso não autorizado: ${unauthorized.length} de ${event.ipAddress}`);
        }
        break;
    }
  }

  /**
   * Obtém eventos recentes de um tipo específico
   */
  private getRecentEvents(type: SecurityEvent['type'], timeWindow: number): SecurityEvent[] {
    const now = Date.now();
    return this.events.filter(
      event => event.type === type && (now - event.timestamp.getTime()) < timeWindow
    );
  }

  /**
   * Envia alerta (em produção, integrar com serviço de notificações)
   */
  private sendAlert(message: string): void {
    console.error(`🚨 ALERTA DE SEGURANÇA: ${message}`);
    
    // Em produção, aqui você pode:
    // - Enviar email para administradores
    // - Enviar para Slack/Discord
    // - Enviar para serviço de monitoramento (Sentry, DataDog, etc.)
    // - Registrar em banco de dados para análise
  }

  /**
   * Log no console
   */
  private logToConsole(event: SecurityEvent): void {
    const logLevel = process.env.NODE_ENV === 'production' ? 'info' : 'debug';
    
    if (logLevel === 'debug' || ['UNAUTHORIZED_ACCESS', 'SUSPICIOUS_ACTIVITY'].includes(event.type)) {
      console.log(`[SECURITY] ${event.type}`, {
        userId: event.userId || 'N/A',
        email: event.email || 'N/A',
        ip: event.ipAddress,
        timestamp: event.timestamp.toISOString(),
        ...(event.details || {})
      });
    }
  }

  /**
   * Obtém eventos de segurança (para API de administração)
   */
  getEvents(options: {
    type?: SecurityEvent['type'];
    userId?: string;
    email?: string;
    ipAddress?: string;
    limit?: number;
    since?: Date;
  } = {}): SecurityEvent[] {
    let filtered = [...this.events];

    if (options.type) {
      filtered = filtered.filter(e => e.type === options.type);
    }

    if (options.userId) {
      filtered = filtered.filter(e => e.userId === options.userId);
    }

    if (options.email) {
      filtered = filtered.filter(e => e.email === options.email);
    }

    if (options.ipAddress) {
      filtered = filtered.filter(e => e.ipAddress === options.ipAddress);
    }

    if (options.since) {
      filtered = filtered.filter(e => e.timestamp >= options.since!);
    }

    // Ordenar por timestamp (mais recente primeiro)
    filtered.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    // Limitar resultados
    if (options.limit) {
      filtered = filtered.slice(0, options.limit);
    }

    return filtered;
  }

  /**
   * Estatísticas de segurança
   */
  getStats(since?: Date): {
    totalEvents: number;
    byType: Record<string, number>;
    byIP: Record<string, number>;
    recentAlerts: number;
  } {
    const events = since 
      ? this.events.filter(e => e.timestamp >= since)
      : this.events;

    const byType: Record<string, number> = {};
    const byIP: Record<string, number> = {};

    events.forEach(event => {
      byType[event.type] = (byType[event.type] || 0) + 1;
      if (event.ipAddress) {
        byIP[event.ipAddress] = (byIP[event.ipAddress] || 0) + 1;
      }
    });

    return {
      totalEvents: events.length,
      byType,
      byIP,
      recentAlerts: events.filter(e => 
        ['UNAUTHORIZED_ACCESS', 'SUSPICIOUS_ACTIVITY'].includes(e.type)
      ).length
    };
  }
}

// Singleton instance
export const securityMonitoring = new SecurityMonitoringService();

/**
 * Helper functions para facilitar o uso
 */
export const logSecurityEvent = (
  type: SecurityEvent['type'],
  options?: Parameters<SecurityMonitoringService['logEvent']>[1]
) => {
  securityMonitoring.logEvent(type, options);
};

