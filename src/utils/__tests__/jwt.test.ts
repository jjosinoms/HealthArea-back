import { describe, it, expect, beforeAll } from 'vitest';
import { generateToken, verifyToken } from '../jwt';

beforeAll(() => {
  process.env.JWT_SECRET = 'segredo123';
});

describe('jwt utils', () => {
  it('deve gerar e verificar token corretamente', () => {
    const token = generateToken('user1');
    expect(token).toBeTruthy();
    const payload = verifyToken(token);
    expect(payload.userId).toBe('user1');
  });

  it('deve lançar erro se JWT_SECRET não definido', () => {
    const old = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    expect(() => generateToken('x')).toThrow();
    expect(() => verifyToken('x')).toThrow();
    process.env.JWT_SECRET = old;
  });
});
