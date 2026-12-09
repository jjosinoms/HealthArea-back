import { describe, it, expect } from 'vitest';
import mongoose from 'mongoose';
import MedicalRecord from '../MedicalRecord';

describe('MedicalRecord Model', () => {
  it('should create a new MedicalRecord instance with required fields', () => {
    const recordData = {
      patientId: new mongoose.Types.ObjectId(),
      psychologistId: new mongoose.Types.ObjectId(),
      date: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const record = new MedicalRecord(recordData);
    expect(record.patientId).toBeDefined();
    expect(record.psychologistId).toBeDefined();
    expect(record.date).toBeInstanceOf(Date);
  });

  it('should allow optional fields to be undefined', () => {
    const recordData = {
      patientId: new mongoose.Types.ObjectId(),
      psychologistId: new mongoose.Types.ObjectId(),
      date: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const record = new MedicalRecord(recordData);
    expect(record.sessionNotes).toBeUndefined();
    expect(record.evolution).toBeUndefined();
  });
});
