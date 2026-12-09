/**
 * Middleware de Cache Genérico para Endpoints GET
 * 
 * Cacheia automaticamente respostas de endpoints GET por um tempo configurável
 * Reduz carga no banco de dados e melhora performance
 */

import type { Request, Response, NextFunction } from "express"
import memoryCache from "../utils/cache"

interface CacheOptions {
  ttl?: number // Time to live em milissegundos (padrão: 5 minutos)
  keyGenerator?: (req: Request) => string // Função para gerar chave customizada
  skipCache?: (req: Request) => boolean // Função para pular cache em casos específicos
}

/**
 * Middleware de cache genérico
 * 
 * @param options Opções de configuração do cache
 * @returns Middleware Express
 */
export const cacheMiddleware = (options: CacheOptions = {}) => {
  const {
    ttl = 5 * 60 * 1000, // 5 minutos padrão
    keyGenerator,
    skipCache,
  } = options

  return (req: Request, res: Response, next: NextFunction) => {
    // Apenas cachear requisições GET
    if (req.method !== "GET") {
      return next()
    }

    // Verificar se deve pular cache
    if (skipCache && skipCache(req)) {
      return next()
    }

    // Gerar chave do cache
    const cacheKey = keyGenerator
      ? keyGenerator(req)
      : `cache:${req.originalUrl}:${JSON.stringify(req.query)}:${req.user?._id || "anonymous"}`

    // Tentar obter do cache
    const cached = memoryCache.get(cacheKey)
    if (cached) {
      return res.status(200).json({
        ...cached,
        _cached: true, // Flag para indicar que veio do cache
      })
    }

    // Interceptar res.json para cachear a resposta
    const originalJson = res.json.bind(res)
    res.json = function (body: any) {
      // Cachear apenas respostas de sucesso (2xx)
      if (res.statusCode >= 200 && res.statusCode < 300) {
        // Não cachear se já tem flag _cached (evitar cache de cache)
        if (!body._cached) {
          memoryCache.set(cacheKey, body, ttl)
        }
      }
      return originalJson(body)
    }

    next()
  }
}

/**
 * Limpar cache por padrão de chave
 */
export const clearCacheByPattern = (pattern: string) => {
  const stats = memoryCache.getStats()
  const regex = new RegExp(pattern)
  
  stats.keys.forEach(key => {
    if (regex.test(key)) {
      memoryCache.delete(key)
    }
  })
}

/**
 * Limpar todo o cache
 */
export const clearAllCache = () => {
  memoryCache.clear()
}

export default cacheMiddleware

