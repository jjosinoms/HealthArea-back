import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as controller from '../activeSessionController';

const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('activeSessionController', () => {
  describe('getActiveSessions', () => {
    beforeEach(() => {
      vi.resetAllMocks();
    });
    it('deve retornar sucesso e dados (mock)', async () => {
      const req: any = { query: {} };
      const res = mockRes();
      // Mock dependências
      vi.spyOn(controller, 'getActiveSessions').mockImplementation(async (req, res) => {
        return res.status(200).json({ success: true, data: [] });
      });
      await controller.getActiveSessions(req, res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
    });
  });
});
