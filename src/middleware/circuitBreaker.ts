import mongoose from "mongoose";

interface CircuitBreakerOptions {
  failureThreshold: number;
  recoveryTimeout: number;
  monitoringPeriod: number;
}

enum CircuitState {
  CLOSED = 'CLOSED',
  OPEN = 'OPEN', 
  HALF_OPEN = 'HALF_OPEN'
}

interface UserCircuitBreaker {
  failures: number;
  lastFailure: Date;
  state: CircuitState;
  nextAttempt: Date;
}

export class DatabaseCircuitBreaker {
  private userCircuits = new Map<string, UserCircuitBreaker>();
  private globalCircuit: UserCircuitBreaker;
  private options: CircuitBreakerOptions;

  constructor(options: Partial<CircuitBreakerOptions> = {}) {
    this.options = {
      failureThreshold: 15, // 15 falhas para ser mais tolerante em produção
      recoveryTimeout: 15000, // 15 segundos - mais rápido para recovery
      monitoringPeriod: 60000, // 1 minuto de monitoramento
      ...options
    };

    this.globalCircuit = {
      failures: 0,
      lastFailure: new Date(0),
      state: CircuitState.CLOSED,
      nextAttempt: new Date(0)
    };

    // Limpeza periódica de circuitos de usuários inativos
    setInterval(() => this.cleanupInactiveCircuits(), 5 * 60 * 1000); // 5 minutos
  }

  // Verificar se a operação pode ser executada para um usuário específico
  canExecute(userId?: string): boolean {
    // Verificar circuit breaker global primeiro
    if (!this.canExecuteGlobal()) {
      console.log('🚫 Global circuit breaker is OPEN - blocking all database operations');
      return false;
    }

    // Se não há userId, só verificar global
    if (!userId) return true;

    // Verificar circuit breaker do usuário
    return this.canExecuteForUser(userId);
  }

  private canExecuteGlobal(): boolean {
    const now = new Date();
    
    switch (this.globalCircuit.state) {
      case CircuitState.CLOSED:
        return true;
        
      case CircuitState.OPEN:
        if (now >= this.globalCircuit.nextAttempt) {
          this.globalCircuit.state = CircuitState.HALF_OPEN;
          console.log('🔄 Global circuit breaker moved to HALF_OPEN');
          return true;
        }
        return false;
        
      case CircuitState.HALF_OPEN:
        return true;
        
      default:
        return true;
    }
  }

  private canExecuteForUser(userId: string): boolean {
    const circuit = this.getUserCircuit(userId);
    const now = new Date();
    
    switch (circuit.state) {
      case CircuitState.CLOSED:
        return true;
        
      case CircuitState.OPEN:
        if (now >= circuit.nextAttempt) {
          circuit.state = CircuitState.HALF_OPEN;
          console.log(`🔄 User ${userId} circuit breaker moved to HALF_OPEN`);
          return true;
        }
        console.log(`🚫 User ${userId} circuit breaker is OPEN`);
        return false;
        
      case CircuitState.HALF_OPEN:
        return true;
        
      default:
        return true;
    }
  }

  // Registrar sucesso
  onSuccess(userId?: string): void {
    // Reset global circuit
    if (this.globalCircuit.state === CircuitState.HALF_OPEN) {
      this.globalCircuit.state = CircuitState.CLOSED;
      this.globalCircuit.failures = 0;
      console.log('✅ Global circuit breaker reset to CLOSED');
    }

    // Reset user circuit
    if (userId) {
      const circuit = this.getUserCircuit(userId);
      if (circuit.state === CircuitState.HALF_OPEN) {
        circuit.state = CircuitState.CLOSED;
        circuit.failures = 0;
        console.log(`✅ User ${userId} circuit breaker reset to CLOSED`);
      }
    }
  }

  // Registrar falha
  onFailure(error: any, userId?: string): void {
    const isDatabaseError = this.isDatabaseError(error);
    
    if (!isDatabaseError) {
      return; // Não aplicar circuit breaker para erros não relacionados ao banco
    }

    // Atualizar circuit global
    this.updateGlobalCircuit();

    // Atualizar circuit do usuário
    if (userId) {
      this.updateUserCircuit(userId);
    }
  }

  private updateGlobalCircuit(): void {
    this.globalCircuit.failures++;
    this.globalCircuit.lastFailure = new Date();

    if (this.globalCircuit.failures >= this.options.failureThreshold) {
      this.globalCircuit.state = CircuitState.OPEN;
      this.globalCircuit.nextAttempt = new Date(Date.now() + this.options.recoveryTimeout);
      console.log(`🚨 Global circuit breaker OPENED after ${this.globalCircuit.failures} failures`);
    }
  }

  private updateUserCircuit(userId: string): void {
    const circuit = this.getUserCircuit(userId);
    circuit.failures++;
    circuit.lastFailure = new Date();

    if (circuit.failures >= this.options.failureThreshold) {
      circuit.state = CircuitState.OPEN;
      circuit.nextAttempt = new Date(Date.now() + this.options.recoveryTimeout);
      console.log(`🚨 User ${userId} circuit breaker OPENED after ${circuit.failures} failures`);
    }
  }

  private getUserCircuit(userId: string): UserCircuitBreaker {
    if (!this.userCircuits.has(userId)) {
      this.userCircuits.set(userId, {
        failures: 0,
        lastFailure: new Date(0),
        state: CircuitState.CLOSED,
        nextAttempt: new Date(0)
      });
    }
    return this.userCircuits.get(userId)!;
  }

  private isDatabaseError(error: any): boolean {
    if (!error) return false;

    // Verificar tipos de erro relacionados ao MongoDB
    return (
      error.name === 'MongoError' ||
      error.name === 'MongoNetworkError' ||
      error.name === 'MongoServerError' ||
      error.name === 'MongoTimeoutError' ||
      error.code === 'ECONNREFUSED' ||
      error.code === 'ETIMEDOUT' ||
      error.message?.includes('buffering timed out') ||
      error.message?.includes('connection') ||
      (error.statusCode >= 500 && error.statusCode <= 599)
    );
  }

  private cleanupInactiveCircuits(): void {
    const now = new Date();
    const cutoff = new Date(now.getTime() - this.options.monitoringPeriod * 2);

    let cleaned = 0;
    for (const [userId, circuit] of this.userCircuits.entries()) {
      if (circuit.lastFailure < cutoff && circuit.state === CircuitState.CLOSED) {
        this.userCircuits.delete(userId);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      console.log(`🧹 Cleaned up ${cleaned} inactive user circuit breakers`);
    }
  }

  // Obter estatísticas do circuit breaker
  getStats() {
    return {
      globalCircuit: {
        state: this.globalCircuit.state,
        failures: this.globalCircuit.failures,
        lastFailure: this.globalCircuit.lastFailure,
        nextAttempt: this.globalCircuit.nextAttempt
      },
      userCircuits: this.userCircuits.size,
      activeOpenCircuits: Array.from(this.userCircuits.values())
        .filter(c => c.state === CircuitState.OPEN).length
    };
  }

  // Reset manual (útil para admin)
  reset(userId?: string): void {
    if (userId) {
      this.userCircuits.delete(userId);
      console.log(`🔄 User ${userId} circuit breaker manually reset`);
    } else {
      this.globalCircuit.failures = 0;
      this.globalCircuit.state = CircuitState.CLOSED;
      this.userCircuits.clear();
      console.log('🔄 All circuit breakers manually reset');
    }
  }
}

// Instância singleton
export const dbCircuitBreaker = new DatabaseCircuitBreaker({
  failureThreshold: 3, // Mais sensível para detecção rápida
  recoveryTimeout: 15000, // 15 segundos para recovery
  monitoringPeriod: 60000 // 1 minuto
});
