import request from 'supertest';
import './integration.setup';
import { app } from '../server';

describe('Auth Integration', () => {
  it('deve retornar erro ao tentar login sem dados', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('success', false);
  });
});
