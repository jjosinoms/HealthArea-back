/**
 * Sistema de Cache em Memória
 * 
 * Cache simples e eficiente para dados frequentes:
 * - Templates de planos nutricionais
 * - Dados de pacientes (cache curto)
 * - Configurações
 */

interface CacheItem<T> {
  data: T
  expiresAt: number
}

class MemoryCache {
  private cache: Map<string, CacheItem<any>> = new Map()
  private readonly DEFAULT_TTL = 5 * 60 * 1000 // 5 minutos

  /**
   * Obter item do cache
   */
  get<T>(key: string): T | null {
    const item = this.cache.get(key)
    
    if (!item) {
      return null
    }

    // Verificar se expirou
    if (Date.now() > item.expiresAt) {
      this.cache.delete(key)
      return null
    }

    return item.data as T
  }

  /**
   * Armazenar item no cache
   */
  set<T>(key: string, data: T, ttlMs?: number): void {
    const ttl = ttlMs || this.DEFAULT_TTL
    const expiresAt = Date.now() + ttl

    this.cache.set(key, {
      data,
      expiresAt,
    })
  }

  /**
   * Remover item do cache
   */
  delete(key: string): void {
    this.cache.delete(key)
  }

  /**
   * Limpar todo o cache
   */
  clear(): void {
    this.cache.clear()
  }

  /**
   * Limpar itens expirados
   */
  cleanExpired(): void {
    const now = Date.now()
    for (const [key, item] of this.cache.entries()) {
      if (now > item.expiresAt) {
        this.cache.delete(key)
      }
    }
  }

  /**
   * Obter estatísticas do cache
   */
  getStats() {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
    }
  }
}

// Instância singleton
export const memoryCache = new MemoryCache()

// Limpar cache expirado a cada 10 minutos
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    memoryCache.cleanExpired()
  }, 10 * 60 * 1000) // 10 minutos
}

export default memoryCache
