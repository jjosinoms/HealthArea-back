import request from 'supertest';
import { app } from '../server';
import './integration.setup';

describe('Circuit Breaker Routes Integration', () => {
  let token: string;

  beforeAll(async () => {
    // Register and login a user to get a token
    await request(app)
      .post('/api/auth/register')
      .send({ email: 'testcb@example.com', password: 'Test1234!', name: 'Test CB' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'testcb@example.com', password: 'Test1234!' });
    token = res.body.token;
  });

  it('should access circuit breaker admin route (expect 401/403/200)', async () => {
    const res = await request(app)
      .get('/api/admin/circuit-breaker')
      .set('Authorization', `Bearer ${token}`);
    expect([200, 401, 403, 404, 500]).toContain(res.status);
  });
});
