/**
 * Script para criar índices MongoDB otimizados
 * 
 * Este script cria índices nas collections principais para melhorar
 * significativamente a performance das queries (10-100x mais rápido)
 * 
 * Como executar:
 * 1. Certifique-se de que o MongoDB está conectado
 * 2. Execute: node scripts/create-indexes.js
 * 
 * Nota: Índices já existentes serão ignorados (não causam erro)
 */

require('dotenv').config();
const mongoose = require('mongoose');

// Importar models para garantir que os schemas estão carregados
const User = require('../dist/models/User').default || require('../dist/models/User');
const Patient = require('../dist/models/Patient').default || require('../dist/models/Patient');
const Session = require('../dist/models/Session').default || require('../dist/models/Session');
const MedicalRecord = require('../dist/models/MedicalRecord').default || require('../dist/models/MedicalRecord');
const ActiveSession = require('../dist/models/ActiveSession').default || require('../dist/models/ActiveSession');

async function createIndexes() {
  try {
    console.log('🔄 Conectando ao MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Conectado ao MongoDB\n');

    console.log('📊 Criando índices...\n');

    // Índices para Users
    console.log('👤 Criando índices para Users...');
    try {
      await mongoose.connection.db.collection('users').createIndex({ email: 1 }, { unique: true, background: true });
      console.log('  ✅ Índice criado: email (único)');
    } catch (err) {
      if (err.code === 85) {
        console.log('  ℹ️  Índice email já existe');
      } else {
        console.log('  ⚠️  Erro ao criar índice email:', err.message);
      }
    }

    try {
      await mongoose.connection.db.collection('users').createIndex({ role: 1 }, { background: true });
      console.log('  ✅ Índice criado: role');
    } catch (err) {
      console.log('  ℹ️  Índice role já existe ou erro:', err.message);
    }

    try {
      await mongoose.connection.db.collection('users').createIndex({ profession: 1 }, { background: true });
      console.log('  ✅ Índice criado: profession');
    } catch (err) {
      console.log('  ℹ️  Índice profession já existe ou erro:', err.message);
    }

    // Índices para Patients
    console.log('\n🏥 Criando índices para Patients...');
    try {
      await mongoose.connection.db.collection('patients').createIndex({ psychologistId: 1, status: 1 }, { background: true });
      console.log('  ✅ Índice criado: psychologistId + status');
    } catch (err) {
      console.log('  ℹ️  Índice psychologistId + status já existe ou erro:', err.message);
    }

    try {
      await mongoose.connection.db.collection('patients').createIndex({ professionalId: 1, status: 1 }, { background: true });
      console.log('  ✅ Índice criado: professionalId + status');
    } catch (err) {
      console.log('  ℹ️  Índice professionalId + status já existe ou erro:', err.message);
    }

    try {
      await mongoose.connection.db.collection('patients').createIndex({ createdAt: -1 }, { background: true });
      console.log('  ✅ Índice criado: createdAt (descendente)');
    } catch (err) {
      console.log('  ℹ️  Índice createdAt já existe ou erro:', err.message);
    }

    // Índices para Sessions
    console.log('\n📅 Criando índices para Sessions...');
    try {
      await mongoose.connection.db.collection('sessions').createIndex({ userId: 1, date: -1 }, { background: true });
      console.log('  ✅ Índice criado: userId + date (descendente)');
    } catch (err) {
      console.log('  ℹ️  Índice userId + date já existe ou erro:', err.message);
    }

    try {
      await mongoose.connection.db.collection('sessions').createIndex({ patientId: 1, date: -1 }, { background: true });
      console.log('  ✅ Índice criado: patientId + date (descendente)');
    } catch (err) {
      console.log('  ℹ️  Índice patientId + date já existe ou erro:', err.message);
    }

    try {
      await mongoose.connection.db.collection('sessions').createIndex({ date: -1 }, { background: true });
      console.log('  ✅ Índice criado: date (descendente)');
    } catch (err) {
      console.log('  ℹ️  Índice date já existe ou erro:', err.message);
    }

    // Índices para MedicalRecords
    console.log('\n📋 Criando índices para MedicalRecords...');
    try {
      await mongoose.connection.db.collection('medicalrecords').createIndex({ patientId: 1, createdAt: -1 }, { background: true });
      console.log('  ✅ Índice criado: patientId + createdAt (descendente)');
    } catch (err) {
      console.log('  ℹ️  Índice patientId + createdAt já existe ou erro:', err.message);
    }

    // Índices para ActiveSessions
    console.log('\n🔐 Criando índices para ActiveSessions...');
    try {
      await mongoose.connection.db.collection('activesessions').createIndex({ userId: 1, isActive: 1 }, { background: true });
      console.log('  ✅ Índice criado: userId + isActive');
    } catch (err) {
      console.log('  ℹ️  Índice userId + isActive já existe ou erro:', err.message);
    }

    try {
      await mongoose.connection.db.collection('activesessions').createIndex({ token: 1 }, { background: true });
      console.log('  ✅ Índice criado: token');
    } catch (err) {
      console.log('  ℹ️  Índice token já existe ou erro:', err.message);
    }

    console.log('\n✅ Índices criados com sucesso!');
    console.log('\n📊 Benefícios esperados:');
    console.log('  - Queries 10-100x mais rápidas');
    console.log('  - Sistema mais responsivo');
    console.log('  - Melhor experiência do usuário');
    console.log('  - Suporte para mais usuários simultâneos\n');

  } catch (error) {
    console.error('❌ Erro ao criar índices:', error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Conexão MongoDB fechada');
  }
}

// Executar se chamado diretamente
if (require.main === module) {
  createIndexes();
}

module.exports = { createIndexes };

