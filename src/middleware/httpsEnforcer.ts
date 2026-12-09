/**
 * Middleware para forçar HTTPS em produção
 * 
 * Redireciona automaticamente requisições HTTP para HTTPS
 * quando NODE_ENV=production
 */

import { Request, Response, NextFunction } from 'express';

/**
 * Detecta se a requisição está usando HTTPS
 */
function isSecure(req: Request): boolean {
  // Verificar header X-Forwarded-Proto (usado por proxies reversos)
  if (req.headers['x-forwarded-proto'] === 'https') {
    return true;
  }
  
  // Verificar se está usando protocolo HTTPS diretamente
  if (req.secure) {
    return true;
  }
  
  // Verificar se está atrás de um proxy confiável
  if (req.get('x-forwarded-ssl') === 'on') {
    return true;
  }
  
  // Verificar se está em plataforma cloud (Vercel, Render, etc.)
  // Essas plataformas geralmente fornecem HTTPS automaticamente
  if (process.env.VERCEL || process.env.RENDER || process.env.HEROKU) {
    // Se estiver em produção e não tiver header explícito, assumir HTTPS
    // (plataformas cloud geralmente terminam HTTPS)
    if (process.env.NODE_ENV === 'production') {
      return true;
    }
  }
  
  return false;
}

/**
 * Middleware para forçar HTTPS em produção
 */
export function enforceHTTPS(req: Request, res: Response, next: NextFunction): void {
  // Apenas em produção
  if (process.env.NODE_ENV !== 'production') {
    return next();
  }
  
  // Verificar se já está usando HTTPS
  if (isSecure(req)) {
    return next();
  }
  
  // Construir URL HTTPS
  const host = req.get('host') || req.hostname;
  const url = req.originalUrl || req.url;
  
  // Determinar protocolo (https)
  const protocol = 'https';
  
  // URL completa
  const httpsUrl = `${protocol}://${host}${url}`;
  
  // Redirecionar para HTTPS
  console.warn(`⚠️  Redirecionando HTTP para HTTPS: ${req.method} ${httpsUrl}`);
  
  res.redirect(301, httpsUrl);
}

/**
 * Middleware para adicionar headers de segurança HTTPS
 */
export function addHTTPSecurityHeaders(req: Request, res: Response, next: NextFunction): void {
  if (process.env.NODE_ENV === 'production' && isSecure(req)) {
    // Strict Transport Security (HSTS)
    // Força o navegador a usar HTTPS por 1 ano
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    
    // Content Security Policy (CSP) básico
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://meet.jit.si; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://api.mercadopago.com https://meet.jit.si wss:; frame-src 'self' https://meet.jit.si;"
    );
  }
  
  next();
}

