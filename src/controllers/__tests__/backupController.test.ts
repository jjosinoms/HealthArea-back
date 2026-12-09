import { describe, it, expect, vi } from 'vitest';
import { BackupController } from '../backupController';

const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('BackupController', () => {
  it('deve instanciar mesmo sem variáveis do Google', () => {
    process.env.GOOGLE_DRIVE_CLIENT_ID = '';
    const controller = new BackupController();
    expect(controller).toBeDefined();
  });
});
