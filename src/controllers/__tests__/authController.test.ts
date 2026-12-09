import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as controller from '../authController';

const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('authController', () => {
  describe('login', () => {
    beforeEach(() => {
      vi.resetAllMocks();
    });
    it('deve retornar erro se faltar email ou senha', async () => {
      const req: any = { body: {} };
      const res = mockRes();
      await controller.login(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
    });
  });
});
