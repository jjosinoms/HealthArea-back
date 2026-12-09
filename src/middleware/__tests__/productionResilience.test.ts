import { describe, it, expect, vi } from 'vitest';
import { productionResilienceMiddleware } from '../productionResilience';

describe('productionResilienceMiddleware', () => {
  it('deve chamar next() mesmo fora de produção', () => {
    const req: any = {};
    const res: any = { setHeader: vi.fn(), on: vi.fn() };
    const next = vi.fn();
    process.env.NODE_ENV = 'test';
    productionResilienceMiddleware(req, res, next);
    expect(next).toHaveBeenCalled();
  });
});
