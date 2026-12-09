import { describe, it, expect } from 'vitest';
import mongoose from 'mongoose';
import Session from '../Session';

describe('Session Model', () => {
  it('should create a new Session instance with required fields', () => {
    const sessionData = {
      patientId: new mongoose.Types.ObjectId(),
      psychologistId: new mongoose.Types.ObjectId(),
      date: new Date(),
      time: '10:00',
      duration: 60,
      status: 'scheduled',
      value: 150,
      paymentStatus: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const session = new Session(sessionData);
    expect(session.patientId).toBeDefined();
    expect(session.psychologistId).toBeDefined();
    expect(session.status).toBe('scheduled');
  });

  it('should allow optional fields to be undefined', () => {
    const sessionData = {
      patientId: new mongoose.Types.ObjectId(),
      psychologistId: new mongoose.Types.ObjectId(),
      date: new Date(),
      time: '10:00',
      duration: 60,
      status: 'scheduled',
      value: 150,
      paymentStatus: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const session = new Session(sessionData);
    expect(session.notes).toBeUndefined();
    expect(session.isVideoCall).toBe(false);
  });
});
