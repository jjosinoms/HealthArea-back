/**
 * 🔐 Script de Migração Segura - Implementação de Criptografia
 * 
 * Este script migra dados existentes para o novo formato criptografado
 * de forma segura e reversível, sem quebrar o sistema em produção.
 * 
 * IMPORTANTE: Execute primeiro em ambiente de desenvolvimento!
 */

import mongoose from 'mongoose';
import { EncryptionService } from '../services/encryptionService';
import PatientOriginal from '../models/Patient';
import MedicalRecordOriginal from '../models/MedicalRecord';

interface MigrationStats {
  patients: {
    total: number;
    encrypted: number;
    alreadyEncrypted: number;
    errors: number;
  };
  medicalRecords: {
    total: number;
    encrypted: number;
    alreadyEncrypted: number;
    errors: number;
  };
}

export class EncryptionMigration {
  
  /**
   * 🧪 Testa a configuração de criptografia
   */
  static async testEncryption(): Promise<boolean> {
    try {
      console.log('🧪 Testando configuração de criptografia...');
      
      // Verificar se a chave está configurada
      if (!process.env.ENCRYPTION_KEY) {
        console.error('❌ ENCRYPTION_KEY não encontrada nas variáveis de ambiente');
        return false;
      }
      
      // Testar criptografia/descriptografia
      const success = EncryptionService.testEncryption();
      
      if (success) {
        console.log('✅ Configuração de criptografia está funcionando corretamente');
      }
      
      return success;
    } catch (error) {
      console.error('❌ Erro no teste de criptografia:', error);
      return false;
    }
  }

  /**
   * 🔍 Analisa quantos dados precisam ser migrados
   */
  static async analyzeData(): Promise<MigrationStats> {
    console.log('🔍 Analisando dados existentes...');
    
    const stats: MigrationStats = {
      patients: { total: 0, encrypted: 0, alreadyEncrypted: 0, errors: 0 },
      medicalRecords: { total: 0, encrypted: 0, alreadyEncrypted: 0, errors: 0 }
    };

    try {
      // Analisar pacientes
      const patients = await PatientOriginal.find({}).lean();
      stats.patients.total = patients.length;
      
      patients.forEach(patient => {
        let hasEncryptedFields = false;
        ['name', 'email', 'phone', 'address', 'emergencyContact', 'notes'].forEach(field => {
          if (patient[field as keyof typeof patient] && 
              EncryptionService.isEncrypted(patient[field as keyof typeof patient] as string)) {
            hasEncryptedFields = true;
          }
        });
        
        if (hasEncryptedFields) {
          stats.patients.alreadyEncrypted++;
        }
      });

      // Analisar prontuários
      const records = await MedicalRecordOriginal.find({}).lean();
      stats.medicalRecords.total = records.length;
      
      records.forEach(record => {
        let hasEncryptedFields = false;
        ['sessionNotes', 'evolution', 'diagnosis', 'treatmentPlan', 'observations'].forEach(field => {
          if (record[field as keyof typeof record] && 
              EncryptionService.isEncrypted(record[field as keyof typeof record] as string)) {
            hasEncryptedFields = true;
          }
        });
        
        if (hasEncryptedFields) {
          stats.medicalRecords.alreadyEncrypted++;
        }
      });

      console.log('📊 Análise concluída:');
      console.log(`   👥 Pacientes: ${stats.patients.total} (${stats.patients.alreadyEncrypted} já criptografados)`);
      console.log(`   📋 Prontuários: ${stats.medicalRecords.total} (${stats.medicalRecords.alreadyEncrypted} já criptografados)`);
      
      return stats;
    } catch (error) {
      console.error('❌ Erro na análise:', error);
      throw error;
    }
  }

  /**
   * 🔐 Migra dados dos pacientes (modo seguro)
   */
  static async migratePatients(batchSize: number = 10): Promise<number> {
    console.log('🔐 Iniciando migração de pacientes...');
    
    let migratedCount = 0;
    let skip = 0;
    
    while (true) {
      try {
        // Buscar lote de pacientes não criptografados
        const patients = await PatientOriginal.find({})
          .skip(skip)
          .limit(batchSize)
          .lean();
        
        if (patients.length === 0) break;
        
        for (const patient of patients) {
          try {
            let needsUpdate = false;
            const updateData: any = {};
            
            // Verificar quais campos precisam ser criptografados
            ['name', 'email', 'phone', 'address', 'emergencyContact', 'notes'].forEach(field => {
              const value = patient[field as keyof typeof patient] as string;
              if (value && !EncryptionService.isEncrypted(value)) {
                updateData[field] = EncryptionService.encrypt(value);
                needsUpdate = true;
              }
            });
            
            if (needsUpdate) {
              await PatientOriginal.updateOne(
                { _id: patient._id },
                { $set: updateData }
              );
              migratedCount++;
              console.log(`✅ Paciente ${patient._id} criptografado`);
            } else {
              console.log(`⏩ Paciente ${patient._id} já criptografado`);
            }
            
          } catch (error) {
            console.error(`❌ Erro ao migrar paciente ${patient._id}:`, error);
          }
        }
        
        skip += batchSize;
        
        // Delay para não sobrecarregar o banco
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        console.error('❌ Erro no lote de pacientes:', error);
        break;
      }
    }
    
    console.log(`✅ Migração de pacientes concluída: ${migratedCount} registros`);
    return migratedCount;
  }

  /**
   * 🔐 Migra dados dos prontuários (modo seguro)
   */
  static async migrateMedicalRecords(batchSize: number = 10): Promise<number> {
    console.log('🔐 Iniciando migração de prontuários...');
    
    let migratedCount = 0;
    let skip = 0;
    
    while (true) {
      try {
        // Buscar lote de prontuários não criptografados
        const records = await MedicalRecordOriginal.find({})
          .skip(skip)
          .limit(batchSize)
          .lean();
        
        if (records.length === 0) break;
        
        for (const record of records) {
          try {
            let needsUpdate = false;
            const updateData: any = {};
            
            // Verificar quais campos precisam ser criptografados
            ['sessionNotes', 'evolution', 'diagnosis', 'treatmentPlan', 'observations'].forEach(field => {
              const value = record[field as keyof typeof record] as string;
              if (value && !EncryptionService.isEncrypted(value)) {
                updateData[field] = EncryptionService.encrypt(value);
                needsUpdate = true;
              }
            });
            
            if (needsUpdate) {
              await MedicalRecordOriginal.updateOne(
                { _id: record._id },
                { $set: updateData }
              );
              migratedCount++;
              console.log(`✅ Prontuário ${record._id} criptografado`);
            } else {
              console.log(`⏩ Prontuário ${record._id} já criptografado`);
            }
            
          } catch (error) {
            console.error(`❌ Erro ao migrar prontuário ${record._id}:`, error);
          }
        }
        
        skip += batchSize;
        
        // Delay para não sobrecarregar o banco
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        console.error('❌ Erro no lote de prontuários:', error);
        break;
      }
    }
    
    console.log(`✅ Migração de prontuários concluída: ${migratedCount} registros`);
    return migratedCount;
  }

  /**
   * 🔄 Migração completa (execução principal)
   */
  static async runFullMigration(): Promise<void> {
    try {
      console.log('🚀 Iniciando migração completa para criptografia...\n');
      
      // 1. Testar configuração
      const configOk = await this.testEncryption();
      if (!configOk) {
        throw new Error('Configuração de criptografia falhou');
      }
      
      // 2. Analisar dados
      const stats = await this.analyzeData();
      console.log('');
      
      // 3. Confirmar execução
      const patientsToMigrate = stats.patients.total - stats.patients.alreadyEncrypted;
      const recordsToMigrate = stats.medicalRecords.total - stats.medicalRecords.alreadyEncrypted;
      
      if (patientsToMigrate === 0 && recordsToMigrate === 0) {
        console.log('✅ Todos os dados já estão criptografados!');
        return;
      }
      
      console.log(`🔄 Serão migrados:`);
      console.log(`   👥 ${patientsToMigrate} pacientes`);
      console.log(`   📋 ${recordsToMigrate} prontuários`);
      console.log('');
      
      // 4. Migrar pacientes
      if (patientsToMigrate > 0) {
        await this.migratePatients();
      }
      
      // 5. Migrar prontuários
      if (recordsToMigrate > 0) {
        await this.migrateMedicalRecords();
      }
      
      // 6. Verificação final
      console.log('\n🔍 Verificação final...');
      const finalStats = await this.analyzeData();
      
      console.log('\n✅ Migração concluída com sucesso!');
      console.log('📊 Resultado final:');
      console.log(`   👥 Pacientes criptografados: ${finalStats.patients.alreadyEncrypted}/${finalStats.patients.total}`);
      console.log(`   📋 Prontuários criptografados: ${finalStats.medicalRecords.alreadyEncrypted}/${finalStats.medicalRecords.total}`);
      
    } catch (error) {
      console.error('❌ Erro na migração:', error);
      throw error;
    }
  }

  /**
   * 🔄 Rollback da migração (descriptografar tudo - APENAS PARA EMERGÊNCIA)
   */
  static async rollbackMigration(): Promise<void> {
    console.log('⚠️  ATENÇÃO: Executando rollback da criptografia...');
    console.log('⚠️  Isso irá descriptografar todos os dados!');
    
    try {
      // Rollback pacientes
      const patients = await PatientOriginal.find({}).lean();
      for (const patient of patients) {
        const updateData: any = {};
        let needsUpdate = false;
        
        ['name', 'email', 'phone', 'address', 'emergencyContact', 'notes'].forEach(field => {
          const value = patient[field as keyof typeof patient] as string;
          if (value && EncryptionService.isEncrypted(value)) {
            updateData[field] = EncryptionService.decrypt(value);
            needsUpdate = true;
          }
        });
        
        if (needsUpdate) {
          await PatientOriginal.updateOne({ _id: patient._id }, { $set: updateData });
          console.log(`🔓 Paciente ${patient._id} descriptografado`);
        }
      }
      
      // Rollback prontuários
      const records = await MedicalRecordOriginal.find({}).lean();
      for (const record of records) {
        const updateData: any = {};
        let needsUpdate = false;
        
        ['sessionNotes', 'evolution', 'diagnosis', 'treatmentPlan', 'observations'].forEach(field => {
          const value = record[field as keyof typeof record] as string;
          if (value && EncryptionService.isEncrypted(value)) {
            updateData[field] = EncryptionService.decrypt(value);
            needsUpdate = true;
          }
        });
        
        if (needsUpdate) {
          await MedicalRecordOriginal.updateOne({ _id: record._id }, { $set: updateData });
          console.log(`🔓 Prontuário ${record._id} descriptografado`);
        }
      }
      
      console.log('✅ Rollback concluído');
      
    } catch (error) {
      console.error('❌ Erro no rollback:', error);
      throw error;
    }
  }
}

// Executar se chamado diretamente
if (require.main === module) {
  (async () => {
    try {
      // Conectar ao MongoDB
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/psicologia');
      console.log('🔌 Conectado ao MongoDB');
      
      // Executar migração
      await EncryptionMigration.runFullMigration();
      
      // Desconectar
      await mongoose.disconnect();
      console.log('🔌 Desconectado do MongoDB');
      
    } catch (error) {
      console.error('💥 Erro fatal:', error);
      process.exit(1);
    }
  })();
}
