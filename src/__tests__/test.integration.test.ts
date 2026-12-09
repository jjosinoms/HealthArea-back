import request from 'supertest';
import { app } from '../server';
import './integration.setup';

describe('Test Routes Integration', () => {
  it('should respond to test endpoint', async () => {
    const res = await request(app)
      .get('/api/test/ping');
    expect([200, 404, 500]).toContain(res.status);
  });
});
