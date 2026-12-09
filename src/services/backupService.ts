// ...existing code...
import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';
import * as fs from 'fs/promises';
import * as cron from 'node-cron';
import { createWriteStream, createReadStream } from 'fs';
import archiver from 'archiver';
import { google } from 'googleapis';

// Importar AWS SDK apenas se necessário (para evitar warnings)
let AWS: any = null;
try {
  // Importar dinamicamente apenas se S3 estiver configurado
  if (process.env.AWS_ACCESS_KEY_ID || process.env.AWS_SECRET_ACCESS_KEY) {
    AWS = require('aws-sdk');
  }
} catch (error) {
  // AWS SDK não disponível ou não necessário
}

const execAsync = promisify(exec);

interface BackupConfig {
  mongoUri: string;
  databaseName: string;
  backupPath: string;
  retentionDays: number;
  s3Config?: {
    accessKeyId: string;
    secretAccessKey: string;
    bucketName: string;
    region: string;
  };
  cloudStorage?: {
    provider: 's3' | 'googledrive' | 'dropbox' | 'none';
    config?: any;
  };
  schedule: string; // Cron expression
}

export class BackupService {
  private config: BackupConfig;
  private s3?: any; // AWS.S3, mas opcional
  // Google Drive OAuth2 client
  private driveClient?: any;



  constructor(config: BackupConfig) {
    // Log para depuração do objeto config completo recebido
    console.log('[DEBUG][BackupService] config recebido:', JSON.stringify(config, null, 2));
    if (config.cloudStorage?.provider === 'googledrive' && config.cloudStorage?.config) {
      console.log(`[DEBUG][BackupService] GOOGLE_DRIVE_FOLDER_ID:`, config.cloudStorage.config.folderId, typeof config.cloudStorage.config.folderId);
    }
    this.config = config;
    
    // Configurar AWS S3 se fornecido
    if (config.s3Config && AWS) {
      AWS.config.update({
        accessKeyId: config.s3Config.accessKeyId,
        secretAccessKey: config.s3Config.secretAccessKey,
        region: config.s3Config.region
      });
      this.s3 = new AWS.S3();
    } else if (config.s3Config && !AWS) {
      console.warn('⚠️ AWS S3 configurado mas AWS SDK não disponível. Instale aws-sdk se precisar usar S3.');
    }

    // Configurar Google Drive se fornecido
    if (config.cloudStorage?.provider === 'googledrive' && config.cloudStorage?.config) {
      console.log('🔧 Google Drive configurado - inicialização lazy para acelerar startup');
      // Não configurar OAuth imediatamente durante startup
      // Será configurado quando necessário nos métodos que precisam
      
      const { clientId, clientSecret, redirectUri, refreshToken } = config.cloudStorage.config;
      
      // Priorizar OAuth (funciona melhor com pastas pessoais)
      if (clientId && clientSecret && refreshToken) {
        console.log('🔑 Usando OAuth para Google Drive (prioridade)');
        console.log('📋 Google Drive OAuth config check:');
        console.log('- Client ID:', clientId ? 'OK' : 'MISSING');
        console.log('- Client Secret:', clientSecret ? 'OK' : 'MISSING');
        console.log('- Redirect URI:', redirectUri || 'MISSING');
        console.log('- Refresh Token:', refreshToken ? 'OK' : 'MISSING');
        console.log('- Folder ID:', config.cloudStorage.config.folderId || 'MISSING');
        
        try {
          const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
          oAuth2Client.setCredentials({ refresh_token: refreshToken });
          this.driveClient = google.drive({ version: 'v3', auth: oAuth2Client });
          console.log('✅ Google Drive OAuth configurado com sucesso');
        } catch (error) {
          console.error('❌ Erro ao configurar Google Drive OAuth:', error);
          this.driveClient = undefined;
        }
      } else if (process.env.GOOGLE_SERVICE_ACCOUNT_KEY) {
        // Fallback para Service Account (requer compartilhamento da pasta)
        try {
          console.log('� Usando Service Account para Google Drive (fallback)');
          console.log('⚠️ NOTA: Pasta deve ser compartilhada com: psi-backup-service@psicologia-backup-468205.iam.gserviceaccount.com');
          const serviceAccountKey = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_KEY);
          const auth = new google.auth.GoogleAuth({
            credentials: serviceAccountKey,
            scopes: ['https://www.googleapis.com/auth/drive.file']
          });
          this.driveClient = google.drive({ version: 'v3', auth });
          console.log('✅ Google Drive Service Account configurado com sucesso');
        } catch (error) {
          console.error('❌ Erro ao configurar Service Account:', error);
          this.driveClient = undefined;
        }
      } else {
        console.error('❌ Nenhuma credencial válida encontrada para Google Drive');
        this.driveClient = undefined;
      }
    } else {
      console.log('⚠️ Google Drive não configurado - cloudStorage provider ou config missing');
    }
  }

  /**
   * Inicializar backups automáticos
   */
  public startAutomaticBackups(): void {
    // Verificar se está rodando em ambiente serverless (Vercel)
    if (process.env.VERCEL || process.env.LAMBDA_TASK_ROOT || process.env.AWS_LAMBDA_FUNCTION_NAME) {
      console.log('🚫 Backup automático desabilitado em ambiente serverless (Vercel/Lambda)');
      console.log('💡 Use backup manual via API: POST /api/backup/create');
      return;
    }

    console.log(`🔄 Backup automático configurado para: ${this.config.schedule}`);
    
    cron.schedule(this.config.schedule, async () => {
      try {
        await this.performFullBackup();
      } catch (error) {
        console.error('❌ Erro no backup automático:', error);
        await this.notifyBackupError(error as Error);
      }
    });

    // Backup inicial apenas em produção tradicional (não serverless)
    if (process.env.NODE_ENV === 'production' && !process.env.VERCEL) {
      console.log('🏁 Realizando backup inicial...');
      setTimeout(async () => {
        await this.performInitialBackup();
      }, 10000); // Aguardar 10 segundos para estabilizar
    } else {
      console.log('ℹ️ Backup inicial desabilitado (desenvolvimento ou serverless)');
      console.log('💡 Para backup manual, use a interface admin ou API');
    }
  }

  /**
   * Realizar backup completo
   */
  public async performFullBackup(): Promise<string> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    
    // Em ambiente serverless, usar diretório temporário
    const isServerless = process.env.VERCEL || process.env.LAMBDA_TASK_ROOT;
    const backupDir = isServerless 
      ? path.join('/tmp', `backup-${timestamp}`) 
      : path.join(this.config.backupPath, `backup-${timestamp}`);
    
    console.log(`🚀 Iniciando backup completo: ${backupDir}`);
    console.log(`🏗️ Ambiente: ${isServerless ? 'Serverless' : 'Traditional Server'}`);

    try {
      // Criar diretório de backup
      await fs.mkdir(backupDir, { recursive: true });

      // 1. Backup do MongoDB (sempre funciona)
      const mongoBackupPath = await this.backupMongoDB(backupDir);
      
      // 2. Backup de arquivos apenas se não for serverless
      let filesBackupPath = '';
      if (!isServerless) {
        filesBackupPath = await this.backupFiles(backupDir);
      } else {
        console.log('⚠️ Backup de arquivos ignorado em ambiente serverless');
      }
      
      // 3. Criar arquivo compactado
      const zipFileName = `backup-${timestamp}.zip`;
      const zipFilePath = isServerless 
        ? path.join('/tmp', zipFileName)
        : `${backupDir}.zip`;
        
      await this.createZipArchive(backupDir, zipFilePath);
      
      // 4. Upload para cloud storage (se configurado)
      let cloudUploadSuccess = false;
      
      if (this.config.cloudStorage?.provider === 's3' && this.s3) {
        await this.uploadToS3(zipFilePath, zipFileName);
        cloudUploadSuccess = true;
        console.log('☁️ Backup enviado para S3 com sucesso');
      } else if (this.config.cloudStorage?.provider === 'googledrive') {
        console.log('📁 Iniciando upload para Google Drive...');
        try {
          if (!this.driveClient) {
            console.error('❌ Google Drive client não inicializado');
            throw new Error('Google Drive client não disponível');
          }
          await this.uploadToGoogleDrive(zipFilePath, zipFileName);
          cloudUploadSuccess = true;
          console.log('✅ Backup enviado para Google Drive com sucesso');
        } catch (err) {
          console.error('❌ ERRO ao enviar backup para Google Drive:', err);
          console.error('❌ Erro detalhado:', err instanceof Error ? err.message : err);
          // Continue com backup local mesmo se Google Drive falhar
        }
      } else if (this.config.cloudStorage?.provider === 'dropbox') {
        // TODO: Implementar Dropbox  
        console.log('📦 Dropbox não implementado ainda');
      }
      if (isServerless && !cloudUploadSuccess) {
        console.log('⚠️ ATENÇÃO: Em ambiente serverless é recomendado configurar cloud storage para persistir backups');
      }
      // 5. Limpeza de backups antigos (apenas em servidor tradicional)
      if (!isServerless) {
        await this.cleanOldBackups();
      }
      // 6. Verificar integridade
      await this.verifyBackupIntegrity(zipFilePath);
      console.log(`✅ Backup completo finalizado: ${zipFilePath}`);
      await this.notifyBackupSuccess(zipFilePath, await this.getBackupSize(zipFilePath));
      return zipFilePath;
    } catch (error) {
      console.error('❌ Erro durante backup:', error);
      throw error;
    }
  }

  /**
   * Backup do MongoDB usando conexão direta
   */
  private async backupMongoDB(backupDir: string): Promise<string> {
    const mongoBackupPath = path.join(backupDir, 'mongodb');
    await fs.mkdir(mongoBackupPath, { recursive: true });

    console.log('📦 Fazendo backup do MongoDB...');

    try {
      // Conectar ao MongoDB se não estiver conectado
      const { connectDB } = await import('../config/database');
      const mongoose = await import('mongoose');
      
      if (!mongoose.default.connection.readyState) {
        await connectDB();
      }
      
      // Fazer backup das collections principais (incluindo todas as novas funcionalidades)
      const collections = [
        'users',
        'patients', 
        'appointments',
        'sessions', // Sessões de terapia
        'records', // Prontuários gerais
        'medicalrecords', // Prontuários médicos
        'finances',
        'subscriptions',
        'activesessions', // Sessões ativas
        'devices', // Dispositivos
        'notifications', // Notificações
        'treatmentplans', // Planos de tratamento (psicólogos)
        'medicalprescriptions', // Prescrições (médicos)
        'medicalexaminations', // Exames (médicos)
        'nutritionplans', // Planos nutricionais
        'bodymeasurements', // Medidas corporais
        'nutritionassessments', // Avaliações nutricionais
        'dentalrecords', // Prontuários odontológicos
        'dentaltreatments', // Tratamentos odontológicos
        'dentalmaterials' // Materiais odontológicos
      ];
      
      const backupData: any = {
        timestamp: new Date().toISOString(),
        collections: {}
      };
      
      for (const collectionName of collections) {
        try {
          const db = mongoose.default.connection.db;
          if (!db) {
            throw new Error('Conexão com MongoDB não estabelecida');
          }
          
          const collection = db.collection(collectionName);
          const documents = await collection.find({}).toArray();
          backupData.collections[collectionName] = documents;
          console.log(`✅ Backup da collection ${collectionName}: ${documents.length} documentos`);
        } catch (error) {
          console.log(`⚠️ Collection ${collectionName} não encontrada ou vazia`);
          backupData.collections[collectionName] = [];
        }
      }
      
      // Salvar backup em arquivo JSON
      const backupFile = path.join(mongoBackupPath, 'backup.json');
      await fs.writeFile(backupFile, JSON.stringify(backupData, null, 2));
      
      // Criar arquivo de metadados
      const metadata = {
        timestamp: new Date().toISOString(),
        database: this.config.databaseName,
        collections: Object.keys(backupData.collections),
        totalDocuments: Object.values(backupData.collections).reduce((total: number, docs: any) => total + docs.length, 0),
        backupMethod: 'mongoose-direct'
      };
      
      await fs.writeFile(path.join(mongoBackupPath, 'metadata.json'), JSON.stringify(metadata, null, 2));
      
      console.log(`✅ Backup MongoDB concluído: ${metadata.totalDocuments} documentos`);
      return mongoBackupPath;
      
    } catch (error) {
      console.error('❌ Erro no backup MongoDB:', error);
      throw error;
    }
  }

  /**
   * Backup de arquivos do sistema
   * Inclui código fonte, configurações e arquivos importantes
   */
  private async backupFiles(backupDir: string): Promise<string> {
    const filesBackupPath = path.join(backupDir, 'files');
    await fs.mkdir(filesBackupPath, { recursive: true });

    console.log('📁 Fazendo backup de arquivos do sistema...');

    try {
      // ============================================
      // 1. BACKUP DO CÓDIGO FONTE (src/)
      // ============================================
      const srcPath = path.join(process.cwd(), 'src');
      try {
        await fs.access(srcPath);
        const srcBackupPath = path.join(filesBackupPath, 'src');
        console.log('📦 Fazendo backup do código fonte (src/)...');
        await this.copyDirectoryWithExclusions(srcPath, srcBackupPath, [
          'node_modules',
          'dist',
          '.git',
          '__tests__',
          '*.test.ts',
          '*.spec.ts',
          '*.backup',
          '.DS_Store',
          '*.log'
        ]);
        console.log('✅ Código fonte copiado');
      } catch (error) {
        console.log(`⚠️ Diretório src/ não encontrado (ignorando)`);
      }

      // ============================================
      // 2. BACKUP DE DIRETÓRIOS DE DADOS
      // ============================================
      const directoriesToBackup = [
        path.join(process.cwd(), 'uploads'),
        path.join(process.cwd(), 'logs')
      ];

      for (const dir of directoriesToBackup) {
        try {
          await fs.access(dir);
          const destPath = path.join(filesBackupPath, path.basename(dir));
          await this.copyDirectory(dir, destPath);
          console.log(`✅ Diretório copiado: ${path.basename(dir)}`);
        } catch (error) {
          console.log(`⚠️ Diretório não encontrado (ignorando): ${path.basename(dir)}`);
        }
      }

      // ============================================
      // 3. BACKUP DE ARQUIVOS DE CONFIGURAÇÃO
      // ============================================
      const configFilesToBackup = [
        path.join(process.cwd(), '.env'),
        path.join(process.cwd(), 'package.json'),
        path.join(process.cwd(), 'tsconfig.json'),
        path.join(process.cwd(), '.gitignore'),
        path.join(process.cwd(), 'README.md'),
        path.join(process.cwd(), 'DEPLOY.md'),
        path.join(process.cwd(), 'ENV_SETUP.md')
      ];

      for (const filePath of configFilesToBackup) {
        try {
          await fs.access(filePath);
          const fileName = path.basename(filePath);
          const destPath = path.join(filesBackupPath, fileName);
          await fs.copyFile(filePath, destPath);
          console.log(`✅ Arquivo de configuração copiado: ${fileName}`);
        } catch (error) {
          // Ignorar arquivos opcionais silenciosamente
        }
      }

      // ============================================
      // 4. BACKUP DE SCRIPTS IMPORTANTES
      // ============================================
      const scriptsPath = path.join(process.cwd(), 'scripts');
      try {
        await fs.access(scriptsPath);
        const scriptsBackupPath = path.join(filesBackupPath, 'scripts');
        await this.copyDirectory(scriptsPath, scriptsBackupPath);
        console.log('✅ Scripts copiados');
      } catch (error) {
        console.log(`⚠️ Diretório scripts/ não encontrado (ignorando)`);
      }

      // ============================================
      // 5. BACKUP DE DOCUMENTAÇÃO RELEVANTE
      // ============================================
      const docsToBackup = [
        'CHECKLIST_PRONTIDAO_SAAS.md',
        'SOLUCAO_ASSINATURA_EXPIRADA.md',
        'COMO_GERAR_LINK_PAGAMENTO_RENOVACAO.md',
        'API_DOCUMENTATION.md',
        'OTIMIZACOES_IMPLEMENTADAS.md'
      ];

      const docsBackupPath = path.join(filesBackupPath, 'documentation');
      await fs.mkdir(docsBackupPath, { recursive: true });

      for (const docFile of docsToBackup) {
        try {
          const docPath = path.join(process.cwd(), docFile);
          await fs.access(docPath);
          const destPath = path.join(docsBackupPath, docFile);
          await fs.copyFile(docPath, destPath);
          console.log(`✅ Documentação copiada: ${docFile}`);
        } catch (error) {
          // Ignorar documentos opcionais
        }
      }

      // ============================================
      // 6. BACKUP DE METADADOS DO SISTEMA
      // ============================================
      await this.createSystemMetadata(filesBackupPath);

      console.log('✅ Backup de arquivos do sistema concluído');
      return filesBackupPath;
    } catch (error) {
      console.error('❌ Erro no backup de arquivos:', error);
      throw error;
    }
  }

  /**
   * Copiar diretório com exclusões (ignora arquivos/diretórios específicos)
   */
  private async copyDirectoryWithExclusions(
    sourceDir: string,
    destDir: string,
    exclusions: string[]
  ): Promise<void> {
    await fs.mkdir(destDir, { recursive: true });

    const entries = await fs.readdir(sourceDir, { withFileTypes: true });

    for (const entry of entries) {
      const sourcePath = path.join(sourceDir, entry.name);
      const destPath = path.join(destDir, entry.name);

      // Verificar se deve ser excluído
      const shouldExclude = exclusions.some(exclusion => {
        if (exclusion.includes('*')) {
          // Padrão glob simples
          const pattern = exclusion.replace('*', '.*');
          const regex = new RegExp(pattern);
          return regex.test(entry.name);
        }
        return entry.name === exclusion || entry.name.includes(exclusion);
      });

      if (shouldExclude) {
        console.log(`⏭️ Ignorando: ${entry.name}`);
        continue;
      }

      if (entry.isDirectory()) {
        await this.copyDirectoryWithExclusions(sourcePath, destPath, exclusions);
      } else {
        await fs.copyFile(sourcePath, destPath);
      }
    }
  }

  /**
   * Criar arquivo ZIP do backup
   */
  private async createZipArchive(sourceDir: string, outputPath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const output = createWriteStream(outputPath);
      const archive = archiver('zip', { zlib: { level: 9 } });

      output.on('close', () => {
        console.log(`✅ Arquivo ZIP criado: ${archive.pointer()} bytes`);
        resolve(outputPath);
      });

      archive.on('error', (err: Error) => {
        reject(err);
      });

      archive.pipe(output);
      archive.directory(sourceDir, false);
      archive.finalize();
    });
  }

  /**
   * Upload para AWS S3
   */
  private async uploadToS3(filePath: string, key: string): Promise<void> {
    if (!this.s3 || !this.config.s3Config) {
      return;
    }

    console.log('☁️ Fazendo upload para S3...');

    try {
      const fileStream = createReadStream(filePath);
      
      const uploadParams: any = { // AWS.S3.PutObjectRequest quando AWS está disponível
        Bucket: this.config.s3Config.bucketName,
        Key: key,
        Body: fileStream,
        ServerSideEncryption: 'AES256',
        StorageClass: 'STANDARD_IA' // Classe de armazenamento mais barata para backups
      };

      await this.s3.upload(uploadParams).promise();
      console.log(`✅ Upload para S3 concluído: ${key}`);
    } catch (error) {
      console.error('❌ Erro no upload S3:', error);
      throw error;
    }
  }

  /**
   * Limpeza de backups antigos
   */
  private async cleanOldBackups(): Promise<void> {
    console.log('🧹 Limpando backups antigos...');

    try {
      const files = await fs.readdir(this.config.backupPath);
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - this.config.retentionDays);

      for (const file of files) {
        const filePath = path.join(this.config.backupPath, file);
        const stats = await fs.stat(filePath);
        
        if (stats.mtime < cutoffDate) {
          await fs.rm(filePath, { recursive: true, force: true });
          console.log(`🗑️ Backup antigo removido: ${file}`);
        }
      }

      // Limpeza no S3 também
      if (this.s3) {
        await this.cleanOldS3Backups();
      }
    } catch (error) {
      console.error('❌ Erro na limpeza de backups:', error);
    }
  }

  /**
   * Limpeza de backups antigos no S3
   */
  private async cleanOldS3Backups(): Promise<void> {
    if (!this.s3 || !this.config.s3Config) return;

    try {
      const listParams = {
        Bucket: this.config.s3Config.bucketName,
        Prefix: 'backup-'
      };

      const objects = await this.s3.listObjectsV2(listParams).promise();
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - this.config.retentionDays);

      if (objects.Contents) {
        for (const object of objects.Contents) {
          if (object.LastModified && object.LastModified < cutoffDate && object.Key) {
            await this.s3.deleteObject({
              Bucket: this.config.s3Config.bucketName,
              Key: object.Key
            }).promise();
            console.log(`🗑️ Backup S3 antigo removido: ${object.Key}`);
          }
        }
      }
    } catch (error) {
      console.error('❌ Erro na limpeza S3:', error);
    }
  }

  /**
   * Verificar integridade do backup
   */
  private async verifyBackupIntegrity(zipFilePath: string): Promise<boolean> {
    try {
      const stats = await fs.stat(zipFilePath);
      
      if (stats.size === 0) {
        throw new Error('Arquivo de backup está vazio');
      }

      // Verificações adicionais podem ser implementadas aqui
      console.log(`✅ Integridade do backup verificada: ${this.formatBytes(stats.size)}`);
      return true;
    } catch (error) {
      console.error('❌ Falha na verificação de integridade:', error);
      throw error;
    }
  }

  /**
   * Criar metadados do sistema
   */
  private async createSystemMetadata(backupDir: string): Promise<void> {
    const metadata = {
      timestamp: new Date().toISOString(),
      systemVersion: process.env.npm_package_version || '1.0.0',
      nodeVersion: process.version,
      databaseName: this.config.databaseName,
      backupType: 'full',
      retentionDays: this.config.retentionDays
    };

    const metadataPath = path.join(backupDir, 'metadata.json');
    await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));
  }

  /**
   * Copiar diretório recursivamente
   */
  private async copyDirectory(src: string, dest: string): Promise<void> {
    try {
      await fs.mkdir(dest, { recursive: true });
      const entries = await fs.readdir(src, { withFileTypes: true });

      for (const entry of entries) {
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);

        if (entry.isDirectory()) {
          await this.copyDirectory(srcPath, destPath);
        } else {
          await fs.copyFile(srcPath, destPath);
        }
      }
    } catch (error) {
      console.error(`Erro ao copiar ${src} para ${dest}:`, error);
      throw error;
    }
  }

  /**
   * Obter tamanho do backup
   */
  private async getBackupSize(filePath: string): Promise<number> {
    const stats = await fs.stat(filePath);
    return stats.size;
  }

  /**
   * Formatar bytes para leitura humana
   */
  private formatBytes(bytes: number, decimals = 2): string {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];

    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }

  /**
   * Notificação de sucesso do backup
   */
  private async notifyBackupSuccess(filePath: string, size: number): Promise<void> {
    console.log(`🎉 BACKUP REALIZADO COM SUCESSO!`);
    console.log(`📁 Arquivo: ${filePath}`);
    console.log(`📏 Tamanho: ${this.formatBytes(size)}`);
    console.log(`⏰ Data: ${new Date().toLocaleString('pt-BR')}`);
  }

  /**
   * Notificação de erro do backup
   */
  private async notifyBackupError(error: Error): Promise<void> {
    console.error(`🚨 FALHA NO BACKUP!`);
    console.error(`❌ Erro: ${error.message}`);
    console.error(`⏰ Data: ${new Date().toLocaleString('pt-BR')}`);
  }

  /**
   * Backup inicial (manual)
   */
  private async performInitialBackup(): Promise<void> {
    console.log('🏁 Realizando backup inicial...');
    try {
      await this.performFullBackup();
    } catch (error) {
      console.error('❌ Falha no backup inicial:', error);
    }
  }

  /**
   * Restaurar backup
   * 
   * @param backupFilePath - Caminho para o arquivo de backup (pode ser diretório ou arquivo ZIP)
   * @param options - Opções de restauração
   */
  public async restoreBackup(
    backupFilePath: string, 
    options: { 
      dropExisting?: boolean; // Se true, limpa collections antes de restaurar
      collections?: string[]; // Collections específicas para restaurar (opcional)
      dryRun?: boolean; // Se true, apenas simula sem fazer alterações
    } = {}
  ): Promise<{ restored: number; collections: Record<string, number> }> {
    console.log(`🔄 Iniciando restauração do backup: ${backupFilePath}`);
    
    try {
      const mongoose = await import('mongoose');
      const { connectDB } = await import('../config/database');
      
      // Conectar ao MongoDB se não estiver conectado
      if (!mongoose.default.connection.readyState) {
        await connectDB();
      }

      // Verificar se é arquivo ZIP ou diretório
      let backupDir = backupFilePath;
      const stats = await fs.stat(backupFilePath);
      
      if (stats.isFile() && backupFilePath.endsWith('.zip')) {
        // Extrair ZIP primeiro (usando unzipper ou similar)
        console.log('📦 Extraindo arquivo ZIP...');
        // Por enquanto, assumimos que é um diretório já extraído
        throw new Error('Restauração de ZIP ainda não implementada. Extraia o ZIP manualmente primeiro.');
      }

      // Ler arquivo de backup
      const backupFile = path.join(backupDir, 'mongodb', 'backup.json');
      const metadataFile = path.join(backupDir, 'mongodb', 'metadata.json');
      
      // Verificar se arquivos existem
      try {
        await fs.access(backupFile);
      } catch {
        throw new Error(`Arquivo de backup não encontrado: ${backupFile}`);
      }

      const backupContent = await fs.readFile(backupFile, 'utf-8');
      const backupData = JSON.parse(backupContent);

      // Ler metadados se existir
      let metadata = null;
      try {
        const metadataContent = await fs.readFile(metadataFile, 'utf-8');
        metadata = JSON.parse(metadataContent);
        console.log(`📋 Metadados do backup: ${metadata.totalDocuments} documentos de ${metadata.collections.length} collections`);
      } catch {
        console.log('⚠️ Arquivo de metadados não encontrado, continuando...');
      }

      if (!backupData.collections) {
        throw new Error('Formato de backup inválido: campo "collections" não encontrado');
      }

      const db = mongoose.default.connection.db;
      if (!db) {
        throw new Error('Conexão com MongoDB não estabelecida');
      }

      const collectionsToRestore = options.collections || Object.keys(backupData.collections);
      const result: Record<string, number> = {};
      let totalRestored = 0;

      if (options.dryRun) {
        console.log('🧪 MODO DRY RUN - Nenhuma alteração será feita');
      }

      // Restaurar cada collection
      for (const collectionName of collectionsToRestore) {
        if (!backupData.collections[collectionName]) {
          console.log(`⚠️ Collection ${collectionName} não encontrada no backup, pulando...`);
          continue;
        }

        const documents = backupData.collections[collectionName];
        if (!Array.isArray(documents) || documents.length === 0) {
          console.log(`⚠️ Collection ${collectionName} está vazia no backup, pulando...`);
          result[collectionName] = 0;
          continue;
        }

        try {
          const collection = db.collection(collectionName);

          if (options.dropExisting) {
            console.log(`🗑️ Limpando collection ${collectionName}...`);
            if (!options.dryRun) {
              await collection.deleteMany({});
            }
          }

          if (options.dryRun) {
            console.log(`🧪 [DRY RUN] Restauraria ${documents.length} documentos em ${collectionName}`);
            result[collectionName] = documents.length;
            totalRestored += documents.length;
          } else {
            // Inserir documentos
            // Usar insertMany com ordered: false para continuar mesmo se alguns falharem
            const insertResult = await collection.insertMany(documents, { ordered: false });
            result[collectionName] = insertResult.insertedCount;
            totalRestored += insertResult.insertedCount;
            console.log(`✅ Restaurados ${result[collectionName]} documentos em ${collectionName}`);
          }
        } catch (error: any) {
          console.error(`❌ Erro ao restaurar collection ${collectionName}:`, error.message);
          
          // Se alguns documentos foram inseridos, continuar
          if (error.result && error.result.insertedCount > 0) {
            result[collectionName] = error.result.insertedCount;
            totalRestored += error.result.insertedCount;
            console.log(`⚠️ Restaurados parcialmente ${result[collectionName]} documentos em ${collectionName}`);
          } else {
            result[collectionName] = 0;
          }
        }
      }

      console.log(`✅ Restauração concluída: ${totalRestored} documentos restaurados`);
      return { restored: totalRestored, collections: result };
    } catch (error) {
      console.error('❌ Erro na restauração:', error);
      throw error;
    }
  }

  /**
   * Verifica e renova o token do Google Drive se necessário
   */
  private async verifyAndRefreshGoogleDriveToken(): Promise<void> {
    if (!this.driveClient) return;
    
    try {
      console.log('[GoogleDrive] Verificando token...');
      // Tentar uma operação simples para verificar se o token está válido
      await this.driveClient.files.list({ pageSize: 1 });
      console.log('[GoogleDrive] Token válido');
    } catch (error: any) {
      console.log('[GoogleDrive] Token inválido, tentando renovar...');
      
      if (error.code === 401 || error.message?.includes('unauthorized')) {
        try {
          // Recriar o cliente OAuth2 com os dados atuais
          const { clientId, clientSecret, redirectUri, refreshToken } = this.config.cloudStorage!.config;
          const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
          oAuth2Client.setCredentials({ refresh_token: refreshToken });
          
          // Forçar renovação do token
          console.log('[GoogleDrive] Tentando obter novo access token...');
          const tokenResponse = await oAuth2Client.getAccessToken();
          console.log('[GoogleDrive] Access token obtido:', tokenResponse.token ? 'SIM' : 'NÃO');
          
          // Recriar o cliente do Drive
          this.driveClient = google.drive({ version: 'v3', auth: oAuth2Client });
          
          console.log('[GoogleDrive] Token renovado com sucesso');
        } catch (refreshError: any) {
          console.error('[GoogleDrive] Falha ao renovar token:', refreshError.message);
          
          // Se for erro de unauthorized_client, significa que precisa reautorizar
          if (refreshError.message?.includes('unauthorized_client')) {
            console.log('🔗 [GoogleDrive] Refresh token expirado. Gerando URL de reautorização...');
            
            const { clientId, clientSecret, redirectUri } = this.config.cloudStorage!.config;
            const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
            
            const authUrl = oAuth2Client.generateAuthUrl({
              access_type: 'offline',
              scope: ['https://www.googleapis.com/auth/drive.file'],
              prompt: 'consent'
            });
            
            console.log('🔗 Para reativar o Google Drive, acesse esta URL e gere um novo refresh token:');
            console.log('🔗', authUrl);
            console.log('🔗 Depois atualize o GOOGLE_DRIVE_REFRESH_TOKEN no arquivo .env');
            
            // Desabilitar temporariamente o Google Drive
            this.driveClient = undefined;
          }
          
          throw new Error(`Google Drive indisponível: ${refreshError.message}`);
        }
      } else {
        throw error;
      }
    }
  }

  /**
   * Upload do arquivo de backup para Google Drive
   */
  private async uploadToGoogleDrive(filePath: string, fileName: string): Promise<void> {
    console.log('[DEBUG] process.env.GOOGLE_DRIVE_FOLDER_ID:', process.env.GOOGLE_DRIVE_FOLDER_ID);
    console.log('[DEBUG] this.config.cloudStorage.config.folderId:', this.config.cloudStorage?.config?.folderId);
    if (!this.driveClient) throw new Error('Google Drive não configurado');
    
    // Verificar e renovar token se necessário
    await this.verifyAndRefreshGoogleDriveToken();
    
    const folderId = this.config.cloudStorage?.config?.folderId;
    console.log(`[GoogleDrive] Iniciando upload: ${fileName} para folderId: ${folderId}`);
    const fileMetadata = {
      name: fileName,
      parents: folderId ? [folderId] : undefined
    };
    const media = {
      mimeType: 'application/zip',
      body: createReadStream(filePath)
    };
    try {
      const response = await this.driveClient.files.create({
        requestBody: fileMetadata,
        media
      });
      console.log(`[GoogleDrive] Upload concluído: ${fileName} (id: ${response.data.id || 'sem id'})`);
    } catch (err) {
      console.error(`[GoogleDrive] Falha no upload: ${fileName}`, err);
      throw err;
    }
  }
}
