import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';

// Middleware para melhorar a resiliência em produção
export const productionResilienceMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Skip para PeerJS - não precisa de headers de cold start
  if (req.path.startsWith('/peerjs')) {
    return next();
  }
  
  // Para ambiente Vercel/produção - adicionar headers de cold start
  if (process.env.NODE_ENV === 'production') {
    const startTime = Date.now();
    
    // Verificar se é cold start
    const isColdStart = !global.__serverStartTime;
    if (!global.__serverStartTime) {
      global.__serverStartTime = Date.now();
    }
    
    // Headers para melhor cache e performance
    res.setHeader('X-Server-Start', global.__serverStartTime);
    res.setHeader('X-Request-Start', startTime);
    
    if (isColdStart) {
      console.log('🚀 Cold start detected - warming up systems...');
      res.setHeader('X-Cold-Start', 'true');
    }
    
    // Timeout para requisições muito longas
    const timeout = setTimeout(() => {
      if (!res.headersSent) {
        console.error(`⏰ Request timeout after 28s: ${req.method} ${req.path}`);
        res.status(408).json({
          success: false,
          message: 'Tempo limite da requisição excedido. Tente novamente.',
          code: 'REQUEST_TIMEOUT'
        });
      }
    }, 28000); // 28s para deixar margem no Vercel (30s max)
    
    // Limpar timeout quando resposta é enviada
    res.on('finish', () => {
      clearTimeout(timeout);
    });
  }
  
  next();
};

// Middleware para tentar reconectar o banco automaticamente
export const autoReconnectMiddleware = async (req: Request, res: Response, next: NextFunction) => {
  // Skip para PeerJS - não precisa de banco de dados
  if (req.path.startsWith('/peerjs')) {
    return next();
  }
  
  try {
    const dbState = mongoose.connection.readyState;
    
    // 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
    if (dbState === 0) {
      console.log('🔄 Database disconnected, attempting auto-reconnect...');
      try {
        await mongoose.connect(process.env.MONGODB_URI as string);
        console.log('✅ Auto-reconnect successful');
      } catch (error) {
        console.error('❌ Auto-reconnect failed:', error);
        // Não bloquear a requisição, deixar que os controllers lidem com isso
      }
    }
    
    next();
  } catch (error) {
    console.error('❌ Error in autoReconnectMiddleware:', error);
    next(); // Continuar mesmo com erro
  }
};

// Middleware para log de performance em produção
export const performanceLogMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Skip para PeerJS - não precisa de log de performance
  if (req.path.startsWith('/peerjs')) {
    return next();
  }
  
  if (process.env.NODE_ENV === 'production') {
    const startTime = Date.now();
    
    res.on('finish', () => {
      const duration = Date.now() - startTime;
      const isSlowRequest = duration > 5000; // > 5 segundos
      
      if (isSlowRequest || req.path.includes('/auth/login')) {
        console.log(`📊 Performance: ${req.method} ${req.path} - ${duration}ms - Status: ${res.statusCode}${isSlowRequest ? ' 🐌 SLOW' : ''}`);
      }
    });
  }
  
  next();
};

// Middleware para prevenir múltiplas requisições simultâneas do mesmo usuário
const pendingRequests = new Map<string, Set<string>>();

export const deduplicationMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Aplicar apenas para operações críticas
  const criticalPaths = ['/api/auth/login', '/api/auth/me'];
  
  if (!criticalPaths.some(path => req.path.includes(path))) {
    return next();
  }
  
  const userKey = req.ip || 'unknown';
  const requestKey = `${req.method}-${req.path}`;
  
  if (!pendingRequests.has(userKey)) {
    pendingRequests.set(userKey, new Set());
  }
  
  const userRequests = pendingRequests.get(userKey)!;
  
  if (userRequests.has(requestKey)) {
    console.log(`⚠️ Duplicate request detected: ${requestKey} from ${userKey}`);
    return res.status(429).json({
      success: false,
      message: 'Requisição duplicada detectada. Aguarde a conclusão da operação anterior.',
      code: 'DUPLICATE_REQUEST'
    });
  }
  
  userRequests.add(requestKey);
  
  // Limpar quando a resposta terminar
  res.on('finish', () => {
    userRequests.delete(requestKey);
    if (userRequests.size === 0) {
      pendingRequests.delete(userKey);
    }
  });
  
  next();
};

declare global {
  var __serverStartTime: number;
}
