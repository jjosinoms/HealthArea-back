import { describe, it, expect, vi } from 'vitest';
import * as controller from '../analyticsController';

const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('analyticsController', () => {
  it('deve retornar erro se faltar type ou timestamp', async () => {
    const req: any = { body: { data: 'x' } };
    const res = mockRes();
    await controller.trackEvent(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.any(String) }));
  });
});
