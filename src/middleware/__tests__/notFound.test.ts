import { describe, it, expect, vi } from 'vitest';
import { notFound } from '../notFound';

describe('notFound', () => {
  it('deve chamar next com erro 404', () => {
    const req: any = { originalUrl: '/rota' };
    const res: any = { status: vi.fn(), json: vi.fn() };
    const next = vi.fn();
    notFound(req, res, next);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(next).toHaveBeenCalledWith(expect.any(Error));
  });
});
