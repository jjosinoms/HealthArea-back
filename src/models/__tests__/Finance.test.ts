import { describe, it, expect } from 'vitest';
import mongoose from 'mongoose';
import Finance from '../Finance';

describe('Finance Model', () => {
  it('should create a new Finance instance with required fields', () => {
    const financeData = {
      description: 'Consulta',
      value: 200,
      tipo: 'receita',
      status: 'pago',
      date: new Date(),
      userId: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const finance = new Finance(financeData);
    expect(finance.description).toBe('Consulta');
    expect(finance.value).toBe(200);
    expect(finance.tipo).toBe('receita');
    expect(finance.status).toBe('pago');
    expect(finance.userId).toBeDefined();
  });

  it('should set default values for optional fields', () => {
    const financeData = {
      description: 'Sessão',
      value: 100,
      tipo: 'despesa',
      status: 'pendente',
      date: new Date(),
      userId: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const finance = new Finance(financeData);
    expect(finance.category).toBe('consulta');
    expect(finance.observacoes).toBe('');
  });
});
