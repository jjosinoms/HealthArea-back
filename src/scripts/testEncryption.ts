/**
 * 🧪 Script de Teste da Implementação de Criptografia
 * 
 * Testa todas as funcionalidades de criptografia sem afetar dados de produção
 */

import { EncryptionService } from '../services/encryptionService';

// Definir a chave de teste
process.env.ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
process.env.ENCRYPTION_SALT = 'psicologia-system-2025-secure-salt';

interface TestResult {
  test: string;
  passed: boolean;
  message: string;
  time?: number;
}

class EncryptionTests {
  private results: TestResult[] = [];

  private addResult(test: string, passed: boolean, message: string, time?: number) {
    this.results.push({ test, passed, message, time });
  }

  /**
   * 🧪 Teste básico de criptografia/descriptografia
   */
  async testBasicEncryption(): Promise<void> {
    const start = Date.now();
    
    try {
      const originalText = 'João Silva - CPF: 123.456.789-00';
      
      // Testar criptografia
      const encrypted = EncryptionService.encrypt(originalText);
      if (!encrypted || encrypted === originalText) {
        throw new Error('Criptografia não funcionou');
      }
      
      // Testar descriptografia
      const decrypted = EncryptionService.decrypt(encrypted);
      if (decrypted !== originalText) {
        throw new Error(`Descriptografia falhou: esperado "${originalText}", recebido "${decrypted}"`);
      }
      
      const time = Date.now() - start;
      this.addResult('Criptografia Básica', true, `Texto criptografado e descriptografado corretamente em ${time}ms`, time);
      
    } catch (error) {
      const time = Date.now() - start;
      this.addResult('Criptografia Básica', false, `Erro: ${error}`, time);
    }
  }

  /**
   * 🧪 Teste com dados vazios/nulos
   */
  async testEmptyData(): Promise<void> {
    const start = Date.now();
    
    try {
      // Testar com null
      const nullResult = EncryptionService.encrypt(null);
      if (nullResult !== null) {
        throw new Error('Null não tratado corretamente');
      }
      
      // Testar com undefined
      const undefinedResult = EncryptionService.encrypt(undefined);
      if (undefinedResult !== undefined) {
        throw new Error('Undefined não tratado corretamente');
      }
      
      // Testar com string vazia
      const emptyResult = EncryptionService.encrypt('');
      if (emptyResult !== '') {
        throw new Error('String vazia não tratada corretamente');
      }
      
      const time = Date.now() - start;
      this.addResult('Dados Vazios', true, `Null, undefined e string vazia tratados corretamente em ${time}ms`, time);
      
    } catch (error) {
      const time = Date.now() - start;
      this.addResult('Dados Vazios', false, `Erro: ${error}`, time);
    }
  }

  /**
   * 🧪 Teste de detecção de dados criptografados
   */
  async testEncryptionDetection(): Promise<void> {
    const start = Date.now();
    
    try {
      const plainText = 'Texto normal';
      const encryptedText = EncryptionService.encrypt(plainText);
      
      // Testar detecção de texto normal
      if (EncryptionService.isEncrypted(plainText)) {
        throw new Error('Texto normal foi detectado como criptografado');
      }
      
      // Testar detecção de texto criptografado
      if (!EncryptionService.isEncrypted(encryptedText)) {
        throw new Error('Texto criptografado não foi detectado');
      }
      
      const time = Date.now() - start;
      this.addResult('Detecção de Criptografia', true, `Detecção funcionando corretamente em ${time}ms`, time);
      
    } catch (error) {
      const time = Date.now() - start;
      this.addResult('Detecção de Criptografia', false, `Erro: ${error}`, time);
    }
  }

  /**
   * 🧪 Teste de performance com textos grandes
   */
  async testPerformance(): Promise<void> {
    const start = Date.now();
    
    try {
      // Criar texto grande (2KB)
      const largeText = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(50);
      
      const encryptStart = Date.now();
      const encrypted = EncryptionService.encrypt(largeText);
      const encryptTime = Date.now() - encryptStart;
      
      const decryptStart = Date.now();
      const decrypted = EncryptionService.decrypt(encrypted);
      const decryptTime = Date.now() - decryptStart;
      
      if (decrypted !== largeText) {
        throw new Error('Texto grande não foi criptografado/descriptografado corretamente');
      }
      
      const totalTime = Date.now() - start;
      this.addResult('Performance', true, 
        `Texto de ${largeText.length} chars: encrypt ${encryptTime}ms, decrypt ${decryptTime}ms, total ${totalTime}ms`, 
        totalTime);
      
    } catch (error) {
      const time = Date.now() - start;
      this.addResult('Performance', false, `Erro: ${error}`, time);
    }
  }

  /**
   * 🧪 Teste de criptografia de objetos
   */
  async testObjectEncryption(): Promise<void> {
    const start = Date.now();
    
    try {
      const patientData = {
        name: 'Maria Silva',
        email: 'maria@email.com',
        phone: '(11) 99999-9999',
        address: 'Rua das Flores, 123',
        notes: 'Paciente com histórico de ansiedade',
        birthDate: new Date(),
        status: 'active'
      };
      
      const sensitiveFields = ['name', 'email', 'phone', 'address', 'notes'];
      
      // Criptografar
      const encrypted = EncryptionService.encryptSensitiveFields(patientData, sensitiveFields);
      
      // Verificar se campos sensíveis foram criptografados
      for (const field of sensitiveFields) {
        if (!EncryptionService.isEncrypted((encrypted as any)[field])) {
          throw new Error(`Campo ${field} não foi criptografado`);
        }
      }
      
      // Verificar se campos não sensíveis não foram afetados
      if (encrypted.birthDate !== patientData.birthDate || encrypted.status !== patientData.status) {
        throw new Error('Campos não sensíveis foram afetados');
      }
      
      // Descriptografar
      const decrypted = EncryptionService.decryptSensitiveFields(encrypted, sensitiveFields);
      
      // Verificar se voltou ao estado original
      for (const field of sensitiveFields) {
        if ((decrypted as any)[field] !== (patientData as any)[field]) {
          throw new Error(`Campo ${field} não foi descriptografado corretamente`);
        }
      }
      
      const time = Date.now() - start;
      this.addResult('Criptografia de Objeto', true, `Objeto com ${sensitiveFields.length} campos sensíveis processado em ${time}ms`, time);
      
    } catch (error) {
      const time = Date.now() - start;
      this.addResult('Criptografia de Objeto', false, `Erro: ${error}`, time);
    }
  }

  /**
   * 🧪 Teste de retrocompatibilidade
   */
  async testBackwardCompatibility(): Promise<void> {
    const start = Date.now();
    
    try {
      // Simular dados antigos (não criptografados)
      const oldData = {
        name: 'João Antigo',
        email: 'joao@email.com',
        notes: 'Dados não criptografados'
      };
      
      // Tentar descriptografar dados que não estão criptografados
      const result = EncryptionService.decryptSensitiveFields(oldData, ['name', 'email', 'notes']);
      
      // Deve retornar os dados originais sem erro
      if (result.name !== oldData.name || result.email !== oldData.email || result.notes !== oldData.notes) {
        throw new Error('Retrocompatibilidade falhou');
      }
      
      const time = Date.now() - start;
      this.addResult('Retrocompatibilidade', true, `Dados antigos tratados corretamente em ${time}ms`, time);
      
    } catch (error) {
      const time = Date.now() - start;
      this.addResult('Retrocompatibilidade', false, `Erro: ${error}`, time);
    }
  }

  /**
   * 🚀 Executa todos os testes
   */
  async runAllTests(): Promise<void> {
    console.log('🧪 Iniciando testes de criptografia...\n');
    
    await this.testBasicEncryption();
    await this.testEmptyData();
    await this.testEncryptionDetection();
    await this.testPerformance();
    await this.testObjectEncryption();
    await this.testBackwardCompatibility();
    
    // Relatório final
    console.log('📊 Relatório de Testes:\n');
    
    let passed = 0;
    let total = this.results.length;
    
    this.results.forEach(result => {
      const status = result.passed ? '✅' : '❌';
      const time = result.time ? `(${result.time}ms)` : '';
      console.log(`${status} ${result.test}: ${result.message} ${time}`);
      
      if (result.passed) passed++;
    });
    
    console.log(`\n📈 Resultado: ${passed}/${total} testes passaram`);
    
    if (passed === total) {
      console.log('🎉 Todos os testes passaram! Implementação de criptografia está funcionando corretamente.');
    } else {
      console.log('⚠️  Alguns testes falharam. Verifique a implementação antes de usar em produção.');
    }
  }
}

// Executar testes se chamado diretamente
if (require.main === module) {
  const tests = new EncryptionTests();
  tests.runAllTests().catch(console.error);
}

export { EncryptionTests };
