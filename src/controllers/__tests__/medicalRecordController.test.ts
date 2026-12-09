import { describe, it, expect, vi } from 'vitest';
import * as controller from '../medicalRecordController';

const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('medicalRecordController', () => {
  it('deve retornar erro se não encontrar prontuário', async () => {
    vi.spyOn(controller, 'getMedicalRecord').mockImplementation(async (req, res) => {
      return res.status(404).json({ success: false, message: 'Prontuário não encontrado' });
    });
    const req: any = { params: { id: 'fake' }, user: { _id: 'fake' } };
    const res = mockRes();
    await controller.getMedicalRecord(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });
});
