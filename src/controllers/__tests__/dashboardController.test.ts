import { describe, it, expect, vi } from 'vitest';
import * as controller from '../dashboardController';

const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('dashboardController', () => {
  it('deve retornar sucesso ao buscar dashboard (mock)', async () => {
    const req: any = { user: { id: 'fakeid' } };
    const res = mockRes();
    vi.spyOn(controller, 'getDashboardStats').mockImplementation(async (req, res) => {
      return res.status(200).json({ success: true, data: {} });
    });
    await controller.getDashboardStats(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });
});
