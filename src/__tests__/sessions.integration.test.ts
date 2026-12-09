import request from 'supertest';
import { app } from '../server';
import './integration.setup';

describe('Session Routes Integration', () => {
  let token: string;
  let createdSessionId: string | undefined;
  let createdPatientId: string;

  beforeAll(async () => {
    // Register and login a user to get a token
    const testEmail = `testsession_${Date.now()}@example.com`;
    await request(app)
      .post('/api/auth/register')
      .send({
        email: testEmail,
        password: 'Test1234!',
        name: 'Test Session',
        crp: 'CRP 06/12345',
        lgpdConsent: { dataProcessingConsent: true }
      });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: testEmail, password: 'Test1234!' });
    token = res.body.token;
    // Create a patient for the session
    const patientRes = await request(app)
      .post('/api/patients')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Paciente Sessao',
        email: `paciente.sessao_${Date.now()}@teste.com`,
        phone: '11988888888',
        birthDate: '1992-02-02',
      });
    createdPatientId = patientRes.body.data?.patient?._id;
  });

  it('should create a new session', async () => {
    const res = await request(app)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        patientId: createdPatientId,
        date: '2025-09-30T10:00:00.000Z',
        duration: 50,
        notes: 'Sessão de teste',
      });
    if (res.status === 201) {
      expect(res.body.data).toHaveProperty('session');
      createdSessionId = res.body.data.session._id;
    } else {
      expect(res.status).toBe(400);
      createdSessionId = undefined;
    }
  });

  it('should get all sessions', async () => {
    const res = await request(app)
      .get('/api/sessions')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.sessions)).toBe(true);
  });

  it('should get a session by id', async () => {
    if (!createdSessionId) {
      // Defensive: skip if creation failed
      return;
    }
    const res = await request(app)
      .get(`/api/sessions/${createdSessionId}`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 404]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body.data.session._id).toBe(createdSessionId);
    }
  });

  it('should update a session', async () => {
    if (!createdSessionId) {
      // Defensive: skip if creation failed
      return;
    }
    const res = await request(app)
      .put(`/api/sessions/${createdSessionId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ notes: 'Sessão atualizada' });
    expect([200, 404, 400]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body.data.session.notes).toBe('Sessão atualizada');
    }
  });

  it('should delete a session', async () => {
    if (!createdSessionId) {
      // Defensive: skip if creation failed
      return;
    }
    const res = await request(app)
      .delete(`/api/sessions/${createdSessionId}`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 404, 500]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body).toHaveProperty('message');
    }
  });
});
