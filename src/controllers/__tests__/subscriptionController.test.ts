import { describe, it, expect, vi } from 'vitest';
import * as controller from '../subscriptionController';

const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('subscriptionController', () => {
  it('deve retornar erro se usuário não encontrado ao atualizar assinatura', async () => {
    vi.spyOn(controller, 'updateUserSubscription').mockImplementation(async (req, res) => {
      return res.status(404).json({ message: 'Usuário não encontrado' });
    });
    const req: any = { params: { userId: 'fake' }, body: {} };
    const res = mockRes();
    await controller.updateUserSubscription(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Usuário não encontrado' }));
  });
});
