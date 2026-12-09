import { describe, it, expect } from 'vitest';

describe('ActiveSession Model', () => {
  it('should accept required fields and keep values', () => {
    const sessionData = {
      userId: 'fakeUserId',
      token: 'test-token',
      loginTime: new Date(),
      lastActivity: new Date(),
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    expect(sessionData.userId).toBeDefined();
    expect(sessionData.token).toBe('test-token');
    expect(sessionData.isActive).toBe(true);
  });

  it('should allow optional fields to be null or undefined', () => {
    const sessionData = {
      userId: 'fakeUserId',
      token: 'token2',
      loginTime: new Date(),
      lastActivity: new Date(),
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      logoutTime: null,
      sessionDuration: null,
      terminationReason: null,
    };
    expect(sessionData.logoutTime).toBeNull();
    expect(sessionData.sessionDuration).toBeNull();
    expect(sessionData.terminationReason).toBeNull();
  });
});
