import { describe, it, expect, vi } from 'vitest';
import { validate, loginSchema } from '../validation';

describe('validate middleware', () => {
  it('deve retornar 400 se dados inválidos', () => {
    const req: any = { body: { email: 'invalido', password: '123' } };
    const res: any = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = () => {};
    const middleware = validate(loginSchema);
    middleware(req, res, next);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });
});
