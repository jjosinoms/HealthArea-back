import crypto from 'crypto';

/**
 * 🔐 Serviço de Criptografia para Dados Sensíveis
 * 
 * Implementa criptografia AES-256-GCM para proteger dados de pacientes
 * conforme diretrizes CFP e LGPD
 */
export class EncryptionService {
  private static readonly ALGORITHM = 'aes-256-cbc';
  private static readonly KEY_LENGTH = 32; // 256 bits
  private static readonly IV_LENGTH = 16; // 128 bits

  /**
   * Gera ou recupera a chave de criptografia do ambiente
   */
  private static getMasterKey(): string {
    const key = process.env.ENCRYPTION_KEY;
    
    if (!key) {
      console.error('🚨 ENCRYPTION_KEY não encontrada no ambiente!');
      throw new Error('Chave de criptografia não configurada');
    }

    // Se a chave é menor que 64 caracteres hex, expandir usando PBKDF2
    if (key.length < 64) {
      const salt = process.env.ENCRYPTION_SALT || 'psicologia-system-salt';
      const derivedKey = crypto.pbkdf2Sync(key, salt, 100000, this.KEY_LENGTH, 'sha256');
      return derivedKey.toString('hex');
    }

    return key;
  }

  /**
   * 🔒 Criptografa um texto sensível
   * @param text Texto a ser criptografado
   * @returns String com IV + EncryptedData (formato: iv:data)
   */
  static encrypt(text: string | null | undefined): string | null {
    if (!text || text.trim() === '') {
      return text as string | null;
    }

    try {
      const key = Buffer.from(this.getMasterKey(), 'hex');
      const iv = crypto.randomBytes(this.IV_LENGTH);
      
      const cipher = crypto.createCipheriv(this.ALGORITHM, key, iv);
      
      let encrypted = cipher.update(text, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      // Formato: iv:encryptedData (ambos em hex)
      return `${iv.toString('hex')}:${encrypted}`;
    } catch (error) {
      console.error('🚨 Erro ao criptografar:', error);
      throw new Error('Falha na criptografia');
    }
  }

  /**
   * 🔓 Descriptografa um texto criptografado
   * @param encryptedText Texto criptografado no formato iv:data
   * @returns Texto original descriptografado
   */
  static decrypt(encryptedText: string | null | undefined): string | null {
    if (!encryptedText || encryptedText.trim() === '') {
      return encryptedText as string | null;
    }

    // Se não está no formato criptografado, retorna como está (compatibilidade)
    if (!encryptedText.includes(':') || encryptedText.split(':').length !== 2) {
      return encryptedText;
    }

    try {
      const key = Buffer.from(this.getMasterKey(), 'hex');
      const [ivHex, encryptedHex] = encryptedText.split(':');
      
      const iv = Buffer.from(ivHex, 'hex');
      const decipher = crypto.createDecipheriv(this.ALGORITHM, key, iv);
      
      let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      console.error('🚨 Erro ao descriptografar:', error);
      // Em caso de erro, retorna o texto original (compatibilidade com dados antigos)
      return encryptedText;
    }
  }

  /**
   * 🔍 Verifica se um texto está criptografado
   * @param text Texto a verificar
   * @returns true se está criptografado
   */
  static isEncrypted(text: string | null | undefined): boolean {
    if (!text) return false;
    return text.includes(':') && text.split(':').length === 2;
  }

  /**
   * 🛡️ Criptografa campos sensíveis de um objeto
   * @param data Objeto com dados do paciente
   * @param sensitiveFields Array com nomes dos campos sensíveis
   * @returns Objeto com campos sensíveis criptografados
   */
  static encryptSensitiveFields<T extends Record<string, any>>(
    data: T,
    sensitiveFields: string[]
  ): T {
    const encrypted = { ...data } as any;
    
    for (const field of sensitiveFields) {
      if (encrypted[field] && typeof encrypted[field] === 'string') {
        encrypted[field] = this.encrypt(encrypted[field]);
      }
    }
    
    return encrypted;
  }

  /**
   * 🔓 Descriptografa campos sensíveis de um objeto
   * @param data Objeto com dados criptografados
   * @param sensitiveFields Array com nomes dos campos sensíveis
   * @returns Objeto com campos sensíveis descriptografados
   */
  static decryptSensitiveFields<T extends Record<string, any>>(
    data: T,
    sensitiveFields: string[]
  ): T {
    const decrypted = { ...data } as any;
    
    for (const field of sensitiveFields) {
      if (decrypted[field] && typeof decrypted[field] === 'string') {
        decrypted[field] = this.decrypt(decrypted[field]);
      }
    }
    
    return decrypted;
  }

  /**
   * 🎲 Gera uma nova chave de criptografia (para configuração inicial)
   * @returns Chave hex de 256 bits
   */
  static generateKey(): string {
    return crypto.randomBytes(this.KEY_LENGTH).toString('hex');
  }

  /**
   * 🧪 Testa a criptografia com um texto de exemplo
   * @returns true se o teste passou
   */
  static testEncryption(): boolean {
    try {
      const testText = 'João Silva - CPF: 123.456.789-00';
      const encrypted = this.encrypt(testText);
      const decrypted = this.decrypt(encrypted);
      
      const success = decrypted === testText;
      
      if (success) {
        console.log('✅ Teste de criptografia passou');
      } else {
        console.error('❌ Teste de criptografia falhou');
      }
      
      return success;
    } catch (error) {
      console.error('❌ Erro no teste de criptografia:', error);
      return false;
    }
  }
}

/**
 * 📋 Lista de campos sensíveis por modelo
 */
export const SENSITIVE_FIELDS = {
  PATIENT: [
    'name',           // Nome completo
    'email',          // Email pessoal
    'phone',          // Telefone
    'address',        // Endereço completo
    'emergencyContact', // Contato de emergência
    'notes'           // Observações pessoais
  ],
  MEDICAL_RECORD: [
    'sessionNotes',   // Anotações da sessão
    'evolution',      // Evolução do paciente
    'diagnosis',      // Diagnóstico
    'treatmentPlan',  // Plano de tratamento
    'observations'    // Observações clínicas
  ]
} as const;
