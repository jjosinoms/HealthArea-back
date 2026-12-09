import { describe, it, expect, vi } from 'vitest';
import { authenticate } from '../auth';

const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('auth middleware', () => {
  it('deve retornar 401 se não houver token', async () => {
    const req: any = { header: vi.fn().mockReturnValue(undefined) };
    const res = mockRes();
    const next = vi.fn();
    await authenticate(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });
});
