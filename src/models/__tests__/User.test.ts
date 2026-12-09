import { describe, it, expect, vi } from 'vitest';
import mongoose from 'mongoose';
import User from '../User';

vi.mock('bcryptjs', () => ({
  hashSync: vi.fn(() => 'hashed'),
  compare: vi.fn(() => Promise.resolve(true)),
}));

describe('User Model', () => {
  it('should create a new User instance with required fields', () => {
    const userData = {
      name: 'Usuário Teste',
      email: 'teste@teste.com',
      password: 'senha123',
      role: 'psychologist',
      subscriptionStatus: 'active',
      subscriptionExpiry: new Date(),
      paymentAmount: 100,
      paymentMethod: 'pix',
      crp: '12345',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const user = new User(userData);
    expect(user.name).toBe('Usuário Teste');
    expect(user.email).toBe('teste@teste.com');
    expect(user.role).toBe('psychologist');
    expect(user.isActive).toBe(true);
  });

  it('should allow optional fields to be undefined', () => {
    const userData = {
      name: 'Usuário Teste',
      email: 'teste@teste.com',
      password: 'senha123',
      role: 'psychologist',
      subscriptionStatus: 'active',
      subscriptionExpiry: new Date(),
      paymentAmount: 100,
      paymentMethod: 'pix',
      crp: '12345',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const user = new User(userData);
    expect(user.specialization).toBeUndefined();
    expect(user.phone).toBeUndefined();
  });
});
