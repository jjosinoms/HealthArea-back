import { describe, it, expect, vi } from 'vitest';
import { errorHandler } from '../errorHandler';

describe('errorHandler', () => {
  it('deve retornar 404 para CastError', () => {
    const err: any = { name: 'CastError', message: 'msg' };
    const req: any = { path: '/rota', method: 'GET', get: vi.fn(), user: undefined };
    const res: any = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    errorHandler(err, req, res, next);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.any(String) }));
  });
});
