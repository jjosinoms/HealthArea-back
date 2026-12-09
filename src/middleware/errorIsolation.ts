import { Request, Response, NextFunction } from 'express';
import { dbCircuitBreaker } from './circuitBreaker';
import { AuthRequest } from './auth';

interface ErrorIsolationOptions {
  enableUserIsolation: boolean;
  enableGlobalProtection: boolean;
  logErrors: boolean;
}

export class ErrorIsolationMiddleware {
  private options: ErrorIsolationOptions;

  constructor(options: Partial<ErrorIsolationOptions> = {}) {
    this.options = {
      enableUserIsolation: true,
      enableGlobalProtection: true,
      logErrors: true,
      ...options
    };
  }

  // Middleware para verificar se a operação pode ser executada
  checkAccess = (req: AuthRequest, res: Response, next: NextFunction): void => {
    const userId = req.user?._id?.toString();
    
    // Verificar circuit breaker
    if (!dbCircuitBreaker.canExecute(userId)) {
      const isUserBlocked = userId && !dbCircuitBreaker.canExecute(userId);
      const isGlobalBlocked = !dbCircuitBreaker.canExecute();

      if (isGlobalBlocked) {
        res.status(503).json({
          success: false,
          message: 'Serviço temporariamente indisponível. Tente novamente em alguns instantes.',
          code: 'SERVICE_UNAVAILABLE',
          retryAfter: 30
        });
        return;
      }

      if (isUserBlocked) {
        res.status(429).json({
          success: false,
          message: 'Muitas tentativas falharam. Aguarde alguns instantes antes de tentar novamente.',
          code: 'USER_RATE_LIMITED',
          retryAfter: 15
        });
        return;
      }
    }

    next();
  };

  // Wrapper para operações de banco
  wrapDatabaseOperation = <T>(
    operation: () => Promise<T>,
    userId?: string
  ): Promise<T> => {
    return new Promise(async (resolve, reject) => {
      // Verificar se pode executar
      if (!dbCircuitBreaker.canExecute(userId)) {
        const error = new Error('Operação bloqueada pelo circuit breaker');
        (error as any).statusCode = userId ? 429 : 503;
        (error as any).code = userId ? 'USER_RATE_LIMITED' : 'SERVICE_UNAVAILABLE';
        return reject(error);
      }

      try {
        // Executar operação com timeout mais generoso para produção
        const result = await Promise.race([
          operation(),
          this.createTimeoutPromise(25000) // 25 segundos timeout para Vercel
        ]) as T;

        // Registrar sucesso
        dbCircuitBreaker.onSuccess(userId);
        resolve(result);
        
      } catch (error: any) {
        // Registrar falha
        dbCircuitBreaker.onFailure(error, userId);
        
        if (this.options.logErrors) {
          console.error(`❌ Database operation failed for user ${userId || 'unknown'}:`, {
            error: error.message,
            stack: error.stack,
            userId
          });
        }

        // Transformar erro para resposta adequada
        const transformedError = this.transformError(error, userId);
        reject(transformedError);
      }
    });
  };

  private createTimeoutPromise<T>(timeoutMs: number): Promise<T> {
    return new Promise((_, reject) => {
      setTimeout(() => {
        const error = new Error('Operação excedeu o tempo limite');
        (error as any).statusCode = 408;
        (error as any).code = 'TIMEOUT';
        reject(error);
      }, timeoutMs);
    });
  }

  private transformError(error: any, userId?: string): Error {
    const transformed = new Error();
    
    // Preservar informações importantes
    transformed.message = error.message || 'Erro interno do servidor';
    (transformed as any).originalError = error;
    (transformed as any).userId = userId;

    // Determinar status code baseado no tipo de erro
    if (error.name === 'MongoTimeoutError' || error.code === 'ETIMEDOUT') {
      (transformed as any).statusCode = 408;
      (transformed as any).code = 'TIMEOUT';
      transformed.message = 'Operação demorou muito para responder. Tente novamente.';
    } else if (error.name === 'MongoNetworkError' || error.code === 'ECONNREFUSED') {
      (transformed as any).statusCode = 503;
      (transformed as any).code = 'SERVICE_UNAVAILABLE';
      transformed.message = 'Serviço temporariamente indisponível.';
    } else if (error.name === 'ValidationError') {
      (transformed as any).statusCode = 400;
      (transformed as any).code = 'VALIDATION_ERROR';
      // Manter mensagem original para erros de validação
    } else if (error.statusCode) {
      (transformed as any).statusCode = error.statusCode;
      (transformed as any).code = error.code || 'DATABASE_ERROR';
    } else {
      (transformed as any).statusCode = 500;
      (transformed as any).code = 'INTERNAL_ERROR';
      transformed.message = 'Erro interno do servidor';
    }

    return transformed;
  }
}

// Instância singleton
export const errorIsolation = new ErrorIsolationMiddleware({
  enableUserIsolation: true,
  enableGlobalProtection: true,
  logErrors: true
});

// Helper function para usar em controllers
export const withDatabaseIsolation = async <T>(
  operation: () => Promise<T>,
  userId?: string
): Promise<T> => {
  return errorIsolation.wrapDatabaseOperation(operation, userId);
};

// Middleware function para usar em rotas
export const databaseProtection = errorIsolation.checkAccess;
