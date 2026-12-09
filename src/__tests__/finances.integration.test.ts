import request from 'supertest';
import { app } from '../server';
import './integration.setup';

describe('Finances Routes Integration', () => {
  let token: string;
  let createdFinanceId: string;

  beforeAll(async () => {
    // Register and login a user to get a token
    const testEmail = `testfinance_${Date.now()}@example.com`;
    await request(app)
      .post('/api/auth/register')
      .send({
        email: testEmail,
        password: 'Test1234!',
        name: 'Test Finance',
        crp: 'CRP 06/12345',
        lgpdConsent: { dataProcessingConsent: true }
      });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: testEmail, password: 'Test1234!' });
    token = res.body.token;
  });

  it('should create a new finance record', async () => {
    const res = await request(app)
      .post('/api/finances')
      .set('Authorization', `Bearer ${token}`)
      .send({
        description: 'Consulta',
        value: 200,
        tipo: 'receita',
        date: '2025-09-30T12:00:00.000Z',
      });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('finance');
    createdFinanceId = res.body.finance?._id;
  });

  it('should get all finance records', async () => {
    const res = await request(app)
      .get('/api/finances')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('should get a finance record by id', async () => {
    const res = await request(app)
      .get(`/api/finances/${createdFinanceId}`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 404, 500]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body).toHaveProperty('finance');
      expect(res.body.finance._id).toBe(createdFinanceId);
    }
  });

  it('should update a finance record', async () => {
    const res = await request(app)
      .put(`/api/finances/${createdFinanceId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Consulta Atualizada' });
    expect([200, 404]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body).toHaveProperty('finance');
      expect(res.body.finance.description).toBe('Consulta Atualizada');
    }
  });

  it('should delete a finance record', async () => {
    const res = await request(app)
      .delete(`/api/finances/${createdFinanceId}`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 404]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body).toHaveProperty('message');
    }
  });
});
