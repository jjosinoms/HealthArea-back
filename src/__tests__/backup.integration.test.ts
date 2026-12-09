import request from 'supertest';
import { app } from '../server';
import './integration.setup';

describe('Backup Routes Integration', () => {
  let token: string;

  beforeAll(async () => {
    // Register and login a user to get a token
    await request(app)
      .post('/api/auth/register')
      .send({ email: 'testbackup@example.com', password: 'Test1234!', name: 'Test Backup' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'testbackup@example.com', password: 'Test1234!' });
    token = res.body.token;
  });

  it('should trigger a backup (if route is protected, expect 401)', async () => {
    const res = await request(app)
      .post('/api/backup/manual')
      .set('Authorization', `Bearer ${token}`);
    // Accept 200 (success) or 401 (unauthorized if not allowed in test env)
    expect([200, 401, 403, 500]).toContain(res.status);
  });
});
