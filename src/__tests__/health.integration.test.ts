import request from 'supertest';
import { app } from '../server';
import './integration.setup';

describe('Health Routes Integration', () => {
  it('should return health status', async () => {
    const res = await request(app)
      .get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'OK');
  });
});
