import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as userController from '../userController';

const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('userController', () => {
  describe('changeUserPassword', () => {
    beforeEach(() => {
      vi.resetAllMocks();
    });

    it('deve retornar erro se a senha for inválida', async () => {
      const req: any = { body: { password: '123' }, params: { id: 'fakeid' } };
      const res = mockRes();
      await userController.changeUserPassword(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
    });
  });
});
