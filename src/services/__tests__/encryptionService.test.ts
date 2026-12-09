import { describe, it, expect, beforeAll } from 'vitest';
import { EncryptionService } from '../encryptionService';

beforeAll(() => {
  process.env.ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
});

describe('EncryptionService', () => {
  it('deve criptografar e descriptografar corretamente', () => {
    const texto = 'segredo';
    const encrypted = EncryptionService.encrypt(texto);
    expect(encrypted).toBeTruthy();
    const decrypted = EncryptionService.decrypt(encrypted!);
    expect(decrypted).toBe(texto);
  });

  it('deve retornar null para entrada nula', () => {
    expect(EncryptionService.encrypt(null)).toBeNull();
    expect(EncryptionService.decrypt(null)).toBeNull();
  });

  it('deve retornar string original se não estiver criptografada', () => {
    expect(EncryptionService.decrypt('texto-livre')).toBe('texto-livre');
  });
});
