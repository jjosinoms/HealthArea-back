import { describe, it, expect, vi } from 'vitest';
import * as controller from '../financeController';

const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('financeController', () => {
  it('deve retornar erro se faltar campos obrigatórios ao criar finance', async () => {
    const req: any = { body: {}, user: { id: 'fake' } };
    const res = mockRes();
    await controller.createFinance(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.any(String) }));
  });
});
