import { describe, it, expect, beforeEach } from 'vitest';
import { BackendCacheService } from '../cacheService';

describe('BackendCacheService', () => {
  let cache: BackendCacheService;
  beforeEach(() => {
    cache = new BackendCacheService();
  });

  it('deve armazenar e recuperar valores', async () => {
    await cache.set('chave', 'valor');
    const result = await cache.get('chave');
    expect(result).toBe('valor');
  });

  it('deve retornar null para chave inexistente', async () => {
    const result = await cache.get('naoexiste');
    expect(result).toBeNull();
  });

  it('deve invalidar chaves por padrão', async () => {
    await cache.set('foo:1', 'a');
    await cache.set('foo:2', 'b');
    await cache.invalidate('foo:*');
    expect(await cache.get('foo:1')).toBeNull();
    expect(await cache.get('foo:2')).toBeNull();
  });
});
