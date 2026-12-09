import type { Request, Response, NextFunction } from "express"
import type mongoose from "mongoose"
import { dbCircuitBreaker } from "./circuitBreaker"
import type { AuthRequest } from "./auth"

export interface AppError extends Error {
  statusCode?: number
  isOperational?: boolean
  code?: string
  userId?: string
  originalError?: any
}

export const errorHandler = (err: AppError, req: Request, res: Response, next: NextFunction) => {
  let error = { ...err }
  error.message = err.message

  // Extrair userId se disponível
  const userId = (req as AuthRequest).user?._id?.toString() || err.userId
  const user = (req as AuthRequest).user

  // Log detalhado do erro incluindo contexto do usuário
  console.error("❌ Error Handler:", {
    message: err.message,
    name: err.name,
    statusCode: err.statusCode,
    userId,
    path: req.path,
    method: req.method,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString()
  })

  // Enviar erro para Sentry (apenas erros críticos - 500+)
  // Sentry removido temporariamente - logs apenas no console
  if (!err.statusCode || err.statusCode >= 500) {
    // Log detalhado do erro crítico
    console.error("🔴 Critical Error:", {
      message: err.message,
      statusCode: err.statusCode,
      userId,
      path: req.path,
      method: req.method,
      stack: err.stack
    })
  }

  // Registrar falha no circuit breaker para erros de banco
  if (isDatabaseError(err)) {
    dbCircuitBreaker.onFailure(err, userId);
    console.log(`🔧 Registered database failure for user: ${userId || 'unknown'}`);
  }

  // Mongoose bad ObjectId
  if (err.name === "CastError") {
    const message = "Recurso não encontrado"
    error = { name: "CastError", message, statusCode: 404 }
  }

  // Mongoose duplicate key
  if ((err as any).code === 11000) {
    const message = "Recurso duplicado"
    error = { name: "DuplicateError", message, statusCode: 400 }
  }

  // Mongoose validation error
  if (err.name === "ValidationError") {
    const message = Object.values((err as mongoose.Error.ValidationError).errors)
      .map((val) => val.message)
      .join(", ")
    error = { name: "ValidationError", message, statusCode: 400 }
  }

  // JWT errors
  if (err.name === "JsonWebTokenError") {
    const message = "Token inválido"
    error = { name: "JsonWebTokenError", message, statusCode: 401 }
  }

  if (err.name === "TokenExpiredError") {
    const message = "Token expirado"
    error = { name: "TokenExpiredError", message, statusCode: 401 }
  }

  // Database connection errors
  if (err.name === "MongoNetworkError" || err.name === "MongoTimeoutError") {
    const message = "Serviço temporariamente indisponível"
    error = { name: "DatabaseError", message, statusCode: 503 }
  }

  // Circuit breaker errors
  if (err.code === "USER_RATE_LIMITED") {
    const message = "Muitas tentativas falharam. Aguarde alguns instantes."
    error = { name: "RateLimited", message, statusCode: 429 }
  }

  if (err.code === "SERVICE_UNAVAILABLE") {
    const message = "Serviço temporariamente indisponível. Tente novamente em alguns instantes."
    error = { name: "ServiceUnavailable", message, statusCode: 503 }
  }

  // Timeout errors
  if (err.code === "TIMEOUT") {
    const message = "Operação demorou muito para responder. Tente novamente."
    error = { name: "Timeout", message, statusCode: 408 }
  }

  // Response com headers de retry quando apropriado
  const response: any = {
    success: false,
    message: error.message || "Erro interno do servidor",
    ...(process.env.NODE_ENV === "development" && { 
      stack: err.stack,
      originalError: err.originalError,
      userId 
    }),
  }

  // Adicionar headers de retry para erros temporários
  if (error.statusCode === 503 || error.statusCode === 429) {
    const retryAfter = error.statusCode === 503 ? 30 : 15;
    res.set('Retry-After', retryAfter.toString());
    response.retryAfter = retryAfter;
  }

  // Adicionar informações do circuit breaker em desenvolvimento
  if (process.env.NODE_ENV === "development") {
    const stats = dbCircuitBreaker.getStats();
    response.circuitBreakerStats = stats;
  }

  res.status(error.statusCode || 500).json(response)
}

// Helper function para identificar erros de banco
function isDatabaseError(error: any): boolean {
  if (!error) return false;

  return (
    error.name === 'MongoError' ||
    error.name === 'MongoNetworkError' ||
    error.name === 'MongoServerError' ||
    error.name === 'MongoTimeoutError' ||
    error.name === 'ValidationError' ||
    error.code === 'ECONNREFUSED' ||
    error.code === 'ETIMEDOUT' ||
    error.message?.includes('buffering timed out') ||
    error.message?.includes('connection') ||
    (error.statusCode >= 500 && error.statusCode <= 599)
  );
}
