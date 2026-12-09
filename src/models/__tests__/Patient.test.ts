import { describe, it, expect } from 'vitest';
import mongoose from 'mongoose';
import Patient from '../Patient';

describe('Patient Model', () => {
  it('should create a new Patient instance with required fields', () => {
    const patientData = {
      name: 'Paciente Teste',
      status: 'active',
      psychologistId: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const patient = new Patient(patientData);
    expect(patient.name).toBe('Paciente Teste');
    expect(patient.status).toBe('active');
    expect(patient.psychologistId).toBeDefined();
  });

  it('should allow optional fields to be undefined', () => {
    const patientData = {
      name: 'Paciente Teste',
      status: 'active',
      psychologistId: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const patient = new Patient(patientData);
    expect(patient.email).toBeUndefined();
    expect(patient.phone).toBeUndefined();
  });
});
