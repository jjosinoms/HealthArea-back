import { describe, it, expect } from 'vitest';
import { CacheService } from '../cache';

describe('CacheService', () => {
  it('deve setar e recuperar valores', () => {
    const cache = CacheService.getInstance();
    cache.set('chave', 'valor', 60);
    expect(cache.get('chave')).toBe('valor');
  });

  it('deve deletar valores', () => {
    const cache = CacheService.getInstance();
    cache.set('delkey', 'x', 60);
    cache.del('delkey');
    expect(cache.get('delkey')).toBeUndefined();
  });

  it('deve gerar cache key corretamente', () => {
    expect(CacheService.getUserCacheKey('abc')).toBe('user:abc');
    expect(CacheService.getDashboardCacheKey('xyz')).toBe('dashboard:xyz');
    expect(CacheService.getActiveSessionsCacheKey()).toBe('active_sessions:list');
  });
});
