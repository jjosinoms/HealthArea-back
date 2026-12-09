import { describe, it, expect, vi } from 'vitest';
import * as controller from '../patientController';

const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('patientController', () => {
  it('deve retornar erro se usuário não autenticado', async () => {
    const req: any = { user: null, query: {} };
    const res = mockRes();
    await controller.getPatients(req, res);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });
});
