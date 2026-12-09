import { describe, it, expect, vi } from 'vitest';
import * as controller from '../sessionController';

const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('sessionController', () => {
  it('deve retornar erro se faltar patientId em getPreferredTimes', async () => {
    const req: any = { query: {} };
    const res = mockRes();
    await controller.getPreferredTimes(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });
});
