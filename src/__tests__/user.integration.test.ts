import request from 'supertest';
import './integration.setup';
import { app } from '../server';

describe('User Integration', () => {
  it('deve retornar erro ao tentar criar usuário sem dados', async () => {
    const res = await request(app).post('/api/users').send({});
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.body).toHaveProperty('success', false);
  });
});
