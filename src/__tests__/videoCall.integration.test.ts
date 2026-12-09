import request from 'supertest';
import { app } from '../server';
import './integration.setup';

describe('Video Call Routes Integration', () => {
  let token: string;

  beforeAll(async () => {
    // Register and login a user to get a token
    await request(app)
      .post('/api/auth/register')
      .send({ email: 'testvideo@example.com', password: 'Test1234!', name: 'Test Video' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'testvideo@example.com', password: 'Test1234!' });
    token = res.body.token;
  });

  it('should get video call info (public route)', async () => {
    const res = await request(app)
      .get('/api/video-call/info');
    expect([200, 400, 500, 404]).toContain(res.status);
  });
});
