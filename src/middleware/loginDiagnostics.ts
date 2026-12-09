import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { dbCircuitBreaker } from './circuitBreaker';

interface LoginDiagnostics {
  timestamp: Date;
  requestId: string;
  dbConnectionState: number;
  dbReadyState: string;
  circuitBreakerStatus: any;
  memoryUsage: NodeJS.MemoryUsage;
  requestBody: any;
}

export const loginDiagnosticsMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const requestId = Math.random().toString(36).substr(2, 9);
  const startTime = Date.now();

  // Adicionar requestId ao request para tracking
  (req as any).requestId = requestId;

  const diagnostics: LoginDiagnostics = {
    timestamp: new Date(),
    requestId,
    dbConnectionState: mongoose.connection.readyState,
    dbReadyState: getReadyStateString(mongoose.connection.readyState),
    circuitBreakerStatus: dbCircuitBreaker.getStats(),
    memoryUsage: process.memoryUsage(),
    requestBody: {
      hasEmail: !!req.body.email,
      hasPassword: !!req.body.password,
      bodySize: JSON.stringify(req.body).length
    }
  };

  console.log(`🔍 [LOGIN-DIAG][${requestId}] Starting login attempt:`, {
    dbState: diagnostics.dbReadyState,
    memoryMB: Math.round(diagnostics.memoryUsage.heapUsed / 1024 / 1024),
    circuitBreaker: diagnostics.circuitBreakerStatus.globalCircuit.state,
    email: req.body.email
  });

  // Verificar se o banco está realmente conectado
  if (mongoose.connection.readyState !== 1) {
    console.log(`❌ [LOGIN-DIAG][${requestId}] Database not connected! State: ${diagnostics.dbReadyState}`);
    
    // Tentar ping no banco antes de continuar
    testDatabaseConnection(requestId)
      .then(() => {
        console.log(`✅ [LOGIN-DIAG][${requestId}] Database ping successful, proceeding with login`);
        next();
      })
      .catch((error) => {
        console.error(`💥 [LOGIN-DIAG][${requestId}] Database ping failed:`, error.message);
        res.status(503).json({
          success: false,
          message: 'Serviço temporariamente indisponível. Tente novamente em alguns instantes.',
          code: 'DATABASE_UNAVAILABLE',
          requestId,
          diagnostics: process.env.NODE_ENV === 'development' ? diagnostics : undefined
        });
        return;
      });
    return;
  }

  // Verificar circuit breaker
  if (!dbCircuitBreaker.canExecute()) {
    console.log(`🚫 [LOGIN-DIAG][${requestId}] Circuit breaker is OPEN, blocking login attempt`);
    res.status(503).json({
      success: false,
      message: 'Serviço temporariamente indisponível devido a problemas técnicos.',
      code: 'SERVICE_UNAVAILABLE',
      requestId,
      retryAfter: 30
    });
    return;
    return;
  }

  // Override do response.json para capturar o resultado
  const originalJson = res.json;
  res.json = function(body: any) {
    const duration = Date.now() - startTime;
    const success = body.success === true;
    
    console.log(`${success ? '✅' : '❌'} [LOGIN-DIAG][${requestId}] Login completed in ${duration}ms:`, {
      success,
      statusCode: res.statusCode,
      message: body.message,
      hasToken: !!body.token,
      memoryAfter: Math.round(process.memoryUsage().heapUsed / 1024 / 1024)
    });

    // Registrar no circuit breaker
    if (success) {
      dbCircuitBreaker.onSuccess();
    } else if (res.statusCode >= 500) {
      dbCircuitBreaker.onFailure(new Error(body.message || 'Login failed'));
    }

    return originalJson.call(this, body);
  };

  next();
};

async function testDatabaseConnection(requestId: string): Promise<void> {
  try {
    console.log(`🔄 [LOGIN-DIAG][${requestId}] Testing database connection...`);
    
    // Verificar se db está disponível
    if (!mongoose.connection.db) {
      throw new Error('Database connection not available');
    }
    
    // Teste básico de ping
    await mongoose.connection.db.admin().ping();
    
    // Teste de query simples
    const testQuery = await mongoose.connection.db.collection('users').findOne({}, { projection: { _id: 1 }, limit: 1 });
    
    console.log(`🎯 [LOGIN-DIAG][${requestId}] Database tests passed:`, {
      pingSuccess: true,
      querySuccess: !!testQuery || true // true even if no documents
    });
    
  } catch (error: any) {
    console.error(`💥 [LOGIN-DIAG][${requestId}] Database test failed:`, error.message);
    throw error;
  }
}

function getReadyStateString(state: number): string {
  switch (state) {
    case 0: return 'DISCONNECTED';
    case 1: return 'CONNECTED';
    case 2: return 'CONNECTING';
    case 3: return 'DISCONNECTING';
    default: return 'UNKNOWN';
  }
}

// Middleware para capturar erros específicos do login
export const loginErrorHandler = (error: any, req: Request, res: Response, next: NextFunction) => {
  const requestId = (req as any).requestId || 'unknown';
  
  console.error(`💥 [LOGIN-ERROR][${requestId}] Login error captured:`, {
    name: error.name,
    message: error.message,
    stack: error.stack,
    dbState: getReadyStateString(mongoose.connection.readyState),
    timestamp: new Date().toISOString()
  });

  // Registrar falha no circuit breaker
  dbCircuitBreaker.onFailure(error);

  // Se não respondeu ainda, enviar erro
  if (!res.headersSent) {
    res.status(500).json({
      success: false,
      message: 'Erro durante o login. Tente novamente.',
      code: 'LOGIN_ERROR',
      requestId,
      details: process.env.NODE_ENV === 'development' ? {
        error: error.message,
        dbState: getReadyStateString(mongoose.connection.readyState)
      } : undefined
    });
  }
};
