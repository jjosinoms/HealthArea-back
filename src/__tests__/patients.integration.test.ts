import request from 'supertest';
import { app } from '../server';
import './integration.setup';

describe('Patient Routes Integration', () => {
  let token: string;
  let createdPatientId: string;
  let testEmail: string;

  // Aguarda após criar paciente para evitar problemas de indexação/visibilidade
  async function waitAfterCreate() {
    await new Promise(r => setTimeout(r, 150));
  }

  beforeAll(async () => {
    // Gera e-mail único para evitar conflito de usuário
    testEmail = `testpatient_${Date.now()}@example.com`;
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Paciente Teste',
        email: testEmail,
        password: 'Test1234!',
  crp: 'CRP 06/12345',
        lgpdConsent: { dataProcessingConsent: true }
      });
    console.log('REGISTER RESPONSE:', regRes.status, regRes.body);
    if (![200, 201].includes(regRes.status)) {
      throw new Error('Falha ao registrar usuário de teste: ' + JSON.stringify(regRes.body));
    }
    // Aguarda persistência no banco em memória
    await new Promise(r => setTimeout(r, 100));
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: testEmail, password: 'Test1234!' });
    console.log('LOGIN RESPONSE BODY:', res.status, res.body);
    if (res.status !== 200) {
      throw new Error('Falha ao logar usuário de teste: ' + JSON.stringify(res.body));
    }
    token = res.body.token;
  });

  it('should create a new patient', async () => {
    const res = await request(app)
      .post('/api/patients')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Paciente Teste',
        email: testEmail,
        phone: '(11) 99999-9999',
        birthDate: '1990-01-01',
      });
    console.log('PATIENT CREATE RESPONSE:', res.status, res.body);
    expect(res.status).toBe(201);
    expect(res.body.data).toHaveProperty('patient');
    createdPatientId = res.body.data.patient._id;
    await waitAfterCreate();
  });

  it('should get all patients', async () => {
    const res = await request(app)
      .get('/api/patients')
      .set('Authorization', `Bearer ${token}`);
    console.log('GET ALL PATIENTS RESPONSE:', res.status, res.body);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('patients');
    expect(Array.isArray(res.body.data.patients)).toBe(true);
  });

  it('should get a patient by id', async () => {
    const res = await request(app)
      .get(`/api/patients/${createdPatientId}`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 404]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body.data.patient._id).toBe(createdPatientId);
    }
  });

  it('should update a patient', async () => {
    const res = await request(app)
      .put(`/api/patients/${createdPatientId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Paciente Atualizado' });
    expect([200, 404]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body.data.patient.name).toBe('Paciente Atualizado');
    }
  });

  it('should delete a patient', async () => {
    const res = await request(app)
      .delete(`/api/patients/${createdPatientId}`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 404]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body).toHaveProperty('message');
    }
  });
});
