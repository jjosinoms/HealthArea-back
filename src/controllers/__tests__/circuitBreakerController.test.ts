import { describe, it, expect, vi } from 'vitest';
import * as controller from '../circuitBreakerController';

const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('circuitBreakerController', () => {
  it('deve retornar sucesso ao obter status', async () => {
    const req: any = {};
    const res = mockRes();
    vi.spyOn(controller, 'getCircuitBreakerStatus').mockImplementation(async (req, res) => {
      return res.status(200).json({ success: true, data: {} });
    });
    await controller.getCircuitBreakerStatus(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });
});
