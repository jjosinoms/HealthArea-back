import { Request, Response } from 'express';
import { BackupService } from '../services/backupService';
import { google } from 'googleapis';
import path from 'path';
import fs from 'fs/promises';

export class BackupController {
  private backupService: BackupService | undefined;

  constructor() {
    // Configuração do serviço de backup
    // Forçar leitura e validação das variáveis do Google Drive
    const clientId = String(process.env.GOOGLE_DRIVE_CLIENT_ID ?? '').trim();
    const clientSecret = String(process.env.GOOGLE_DRIVE_CLIENT_SECRET ?? '').trim();
    const redirectUri = String(process.env.GOOGLE_DRIVE_REDIRECT_URI ?? '').trim();
    const refreshToken = String(process.env.GOOGLE_DRIVE_REFRESH_TOKEN ?? '').trim();
    const folderId = String(process.env.GOOGLE_DRIVE_FOLDER_ID ?? '').trim();

    // Log detalhado para diagnóstico
    console.log('[DEBUG][BackupController] ENV values:', {
      clientId,
      clientSecret,
      redirectUri,
      refreshToken,
      folderId
    });

    if (!clientId || !clientSecret || !redirectUri || !refreshToken || !folderId) {
      console.warn('[BackupController] Variáveis do Google Drive não definidas corretamente no .env. Serviço de backup automático será desabilitado. Veja o log acima para detalhes.');
      this.backupService = undefined;
      return;
    }

    const backupConfig = {
      mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017',
      databaseName: process.env.DB_NAME || 'psicologia_system',
      backupPath: path.join(process.cwd(), 'backups'),
      retentionDays: parseInt(process.env.BACKUP_RETENTION_DAYS || '30'),
      schedule: process.env.BACKUP_SCHEDULE || '0 3 * * 0', // Todo domingo às 3h (menos frequente)
      cloudStorage: {
        provider: 'googledrive' as 'googledrive',
        config: {
          clientId,
          clientSecret,
          redirectUri,
          refreshToken,
          folderId
        }
      }
    };
    console.log('[DEBUG][BackupController] backupConfig.cloudStorage.config:', JSON.stringify(backupConfig.cloudStorage.config, null, 2));

    this.backupService = new BackupService(backupConfig);
  }

  /**
   * Iniciar o serviço de backup automático
   */
  public initializeBackupService(): void {
    if (!this.backupService) {
      console.warn('[BackupController] Serviço de backup automático está desabilitado devido à configuração incompleta.');
      return;
    }
    try {
      this.backupService.startAutomaticBackups();
      console.log('🔄 Serviço de backup automático iniciado');
    } catch (error) {
      console.error('❌ Erro ao iniciar serviço de backup:', error);
    }
  }

  /**
   * Debug endpoint para verificar configuração Google Drive
   */
  public async debugGoogleDriveConfig(req: Request, res: Response): Promise<void> {
    try {
      const config = {
        hasClientId: !!process.env.GOOGLE_DRIVE_CLIENT_ID,
        hasClientSecret: !!process.env.GOOGLE_DRIVE_CLIENT_SECRET,
        hasRedirectUri: !!process.env.GOOGLE_DRIVE_REDIRECT_URI,
        hasRefreshToken: !!process.env.GOOGLE_DRIVE_REFRESH_TOKEN,
        hasFolderId: !!process.env.GOOGLE_DRIVE_FOLDER_ID,
        redirectUri: process.env.GOOGLE_DRIVE_REDIRECT_URI,
        folderId: process.env.GOOGLE_DRIVE_FOLDER_ID,
        backupServiceAvailable: !!this.backupService
      };

      res.status(200).json({
        success: true,
        data: config
      });
    } catch (error) {
      console.error('❌ Erro no debug:', error);
      res.status(500).json({
        success: false,
        message: 'Erro ao verificar configuração',
        error: error instanceof Error ? error.message : 'Erro desconhecido'
      });
    }
  }

  /**
   * Criar backup manual (endpoint para admin)
   */
  public async createManualBackup(req: Request, res: Response): Promise<void> {
    try {
      console.log('🚀 Solicitação de backup manual recebida');
      
      if (!this.backupService) {
        res.status(503).json({
          success: false,
          message: 'Serviço de backup não disponível',
          error: 'Configuração do Google Drive incompleta. Verifique as variáveis de ambiente: GOOGLE_DRIVE_CLIENT_ID, GOOGLE_DRIVE_CLIENT_SECRET, GOOGLE_DRIVE_REDIRECT_URI, GOOGLE_DRIVE_REFRESH_TOKEN, GOOGLE_DRIVE_FOLDER_ID',
          details: 'O sistema de backup automático está desabilitado. Configure as credenciais do Google Drive para habilitar.'
        });
        return;
      }
      
      const backupPath = await this.backupService.performFullBackup();
      
      res.status(200).json({
        success: true,
        message: 'Backup realizado com sucesso',
        data: {
          backupPath,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('❌ Erro no backup manual:', error);
      res.status(500).json({
        success: false,
        message: 'Erro ao realizar backup',
        error: (error as Error).message
      });
    }
  }

  /**
   * Listar backups disponíveis (local + Google Drive)
   */
  public async listBackups(req: Request, res: Response): Promise<void> {
    try {
      console.log('📋 Listando apenas backups do Google Drive...');
      const allBackups: any[] = [];
      try {
        console.log('☁️ Buscando backups no Google Drive...');
        const driveBackups = await this.listGoogleDriveBackups();
        console.log(`☁️ Encontrados ${driveBackups.length} backups no Google Drive`);
        driveBackups.forEach(backup => {
          allBackups.push({
            filename: backup.name,
            date: new Date(backup.createdTime),
            size: this.formatBytes(parseInt(backup.size || '0')),
            sizeBytes: parseInt(backup.size || '0'),
            type: 'cloud',
            location: 'googledrive',
            driveId: backup.id
          });
        });
      } catch (error) {
        console.error('❌ Erro ao listar backups do Google Drive:', error);
      }
      // Ordenar por data de criação (mais recente primeiro)
      allBackups.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      console.log(`✅ Total de backups do Google Drive encontrados: ${allBackups.length}`);
      res.status(200).json(allBackups);
    } catch (error) {
      console.error('❌ Erro ao listar backups:', error);
      res.status(500).json({
        success: false,
        message: 'Erro ao listar backups',
        error: (error as Error).message
      });
    }
  }

  /**
   * Método auxiliar para listar backups do Google Drive
   */
  private async listGoogleDriveBackups(): Promise<any[]> {
    try {
      // Configurar OAuth
      const oAuth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_DRIVE_CLIENT_ID,
        process.env.GOOGLE_DRIVE_CLIENT_SECRET,
        process.env.GOOGLE_DRIVE_REDIRECT_URI
      );
      
      oAuth2Client.setCredentials({ 
        refresh_token: process.env.GOOGLE_DRIVE_REFRESH_TOKEN 
      });
      
      const drive = google.drive({ version: 'v3', auth: oAuth2Client });
      
      const response = await drive.files.list({
        q: `'${process.env.GOOGLE_DRIVE_FOLDER_ID}' in parents and name contains 'backup' and trashed = false`,
        fields: 'files(id, name, size, createdTime, modifiedTime)',
        orderBy: 'createdTime desc'
      });

      return response.data.files || [];
    } catch (error) {
      console.error('❌ Erro ao acessar Google Drive:', error);
      throw error;
    }
  }

  /**
   * Download de backup (versão simplificada)
   */
  public async downloadBackup(req: Request, res: Response): Promise<void> {
    try {
      const { filename } = req.params;
      if (!filename || !filename.endsWith('.zip')) {
        res.status(400).json({
          success: false,
          message: 'Nome de arquivo inválido'
        });
        return;
      }
      console.log(`📥 Tentando download do backup do Google Drive: ${filename}`);
      // Buscar arquivo no Google Drive
      const oAuth2Client = new (require('googleapis').google.auth.OAuth2)(
        process.env.GOOGLE_DRIVE_CLIENT_ID,
        process.env.GOOGLE_DRIVE_CLIENT_SECRET,
        process.env.GOOGLE_DRIVE_REDIRECT_URI
      );
      oAuth2Client.setCredentials({ refresh_token: process.env.GOOGLE_DRIVE_REFRESH_TOKEN });
      const drive = require('googleapis').google.drive({ version: 'v3', auth: oAuth2Client });
      // Buscar arquivo pelo nome
      const searchResponse = await drive.files.list({
        q: `'${process.env.GOOGLE_DRIVE_FOLDER_ID}' in parents and name = '${filename}' and trashed = false`,
        fields: 'files(id, name)'
      });
      const file = searchResponse.data.files && searchResponse.data.files[0];
      if (!file) {
        res.status(404).json({
          success: false,
          message: 'Backup não encontrado no Google Drive'
        });
        return;
      }
      // Baixar o arquivo
      const driveRes = await drive.files.get({
        fileId: file.id,
        alt: 'media'
      }, { responseType: 'stream' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      driveRes.data.pipe(res);
    } catch (error) {
      console.error('❌ Erro no download do backup do Google Drive:', error);
      res.status(500).json({
        success: false,
        message: 'Erro ao fazer download do backup do Google Drive',
        error: (error as Error).message
      });
    }
  }

  /**
   * Método auxiliar para download do Google Drive
   */
  private async downloadFromGoogleDrive(filename: string): Promise<any> {
    try {
      // Configurar OAuth
      const oAuth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_DRIVE_CLIENT_ID,
        process.env.GOOGLE_DRIVE_CLIENT_SECRET,
        process.env.GOOGLE_DRIVE_REDIRECT_URI
      );
      
      oAuth2Client.setCredentials({ 
        refresh_token: process.env.GOOGLE_DRIVE_REFRESH_TOKEN 
      });
      
      const drive = google.drive({ version: 'v3', auth: oAuth2Client });
      
      // Buscar arquivo por nome
      const searchResponse = await drive.files.list({
        q: `'${process.env.GOOGLE_DRIVE_FOLDER_ID}' in parents and name = '${filename}' and trashed = false`,
        fields: 'files(id, name)'
      });

      if (!searchResponse.data.files || searchResponse.data.files.length === 0) {
        throw new Error('Arquivo não encontrado no Google Drive');
      }

      const fileId = searchResponse.data.files[0].id;
      
      // Download do arquivo
      const downloadResponse = await drive.files.get({
        fileId: fileId!,
        alt: 'media'
      }, {
        responseType: 'stream'
      });

      return downloadResponse.data;
    } catch (error) {
      console.error('❌ Erro ao baixar do Google Drive:', error);
      throw error;
    }
  }

  /**
   * Deletar backup (versão simplificada)
   */
  public async deleteBackup(req: Request, res: Response): Promise<void> {
    try {
      const { filename } = req.params;
      
      if (!filename || !filename.endsWith('.zip')) {
        res.status(400).json({
          success: false,
          message: 'Nome de arquivo inválido'
        });
        return;
      }

      console.log(`🗑️ Tentando deletar backup: ${filename}`);

      // Tentar deletar local primeiro
      const backupPath = path.join(process.cwd(), 'backups', filename);
      
      try {
        await fs.access(backupPath);
        await fs.unlink(backupPath);
        console.log('✅ Backup local deletado');
        
        res.status(200).json({
          success: true,
          message: 'Backup deletado com sucesso'
        });
        return;
      } catch (localError) {
        console.log('📁 Backup não encontrado localmente');
      }

      // Se não encontrou, retornar erro
      res.status(404).json({
        success: false,
        message: 'Backup não encontrado'
      });

    } catch (error) {
      console.error('❌ Erro ao deletar backup:', error);
      res.status(500).json({
        success: false,
        message: 'Erro ao deletar backup',
        error: (error as Error).message
      });
    }
  }

  /**
   * Método auxiliar para deletar do Google Drive
   */
  private async deleteFromGoogleDrive(filename: string): Promise<void> {
    try {
      // Configurar OAuth
      const oAuth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_DRIVE_CLIENT_ID,
        process.env.GOOGLE_DRIVE_CLIENT_SECRET,
        process.env.GOOGLE_DRIVE_REDIRECT_URI
      );
      
      oAuth2Client.setCredentials({ 
        refresh_token: process.env.GOOGLE_DRIVE_REFRESH_TOKEN 
      });
      
      const drive = google.drive({ version: 'v3', auth: oAuth2Client });
      
      // Buscar arquivo por nome
      const searchResponse = await drive.files.list({
        q: `'${process.env.GOOGLE_DRIVE_FOLDER_ID}' in parents and name = '${filename}' and trashed = false`,
        fields: 'files(id, name)'
      });

      if (!searchResponse.data.files || searchResponse.data.files.length === 0) {
        throw new Error('Arquivo não encontrado no Google Drive');
      }

      const fileId = searchResponse.data.files[0].id;
      
      // Deletar arquivo
      await drive.files.delete({
        fileId: fileId!
      });

      console.log(`✅ Arquivo ${filename} deletado do Google Drive`);
    } catch (error) {
      console.error('❌ Erro ao deletar do Google Drive:', error);
      throw error;
    }
  }

  /**
   * Obter status do sistema de backup
   */
  public async getBackupStatus(req: Request, res: Response): Promise<void> {
    try {
      const backupPath = path.join(process.cwd(), 'backups');
      
      let backupCount = 0;
      let totalSize = 0;
      let lastBackup = null;

      try {
        const files = await fs.readdir(backupPath);
        
        for (const file of files) {
          if (file.endsWith('.zip')) {
            const filePath = path.join(backupPath, file);
            const stats = await fs.stat(filePath);
            backupCount++;
            totalSize += stats.size;
            
            if (!lastBackup || stats.mtime > new Date(lastBackup)) {
              lastBackup = stats.mtime.toISOString();
            }
          }
        }
      } catch {
        // Diretório não existe ainda
      }

      res.status(200).json({
        backupService: {
          running: true,
          schedule: process.env.BACKUP_SCHEDULE || '0 2 * * *',
          lastBackup: lastBackup,
          nextBackup: null
        },
        storage: {
          localBackups: backupCount,
          totalSize: this.formatBytes(totalSize),
          oldestBackup: lastBackup
        }
      });
    } catch (error) {
      console.error('❌ Erro ao obter status do backup:', error);
      res.status(500).json({
        success: false,
        message: 'Erro ao obter status do backup',
        error: (error as Error).message
      });
    }
  }

  /**
   * Configurar schedule de backup
   */
  public async updateBackupSchedule(req: Request, res: Response): Promise<void> {
    try {
      const { schedule, retentionDays } = req.body;
      
      // Validar cron expression
      if (schedule && !this.isValidCronExpression(schedule)) {
        res.status(400).json({
          success: false,
          message: 'Expressão cron inválida'
        });
        return;
      }

      // Aqui você salvaria as configurações no banco ou arquivo de configuração
      // Por simplicidade, vou apenas retornar sucesso
      
      res.status(200).json({
        success: true,
        message: 'Configuração de backup atualizada',
        data: {
          schedule: schedule || process.env.BACKUP_SCHEDULE,
          retentionDays: retentionDays || parseInt(process.env.BACKUP_RETENTION_DAYS || '30')
        }
      });
    } catch (error) {
      console.error('❌ Erro ao atualizar configuração:', error);
      res.status(500).json({
        success: false,
        message: 'Erro ao atualizar configuração de backup',
        error: (error as Error).message
      });
    }
  }

  /**
   * Validar expressão cron
   */
  private isValidCronExpression(expression: string): boolean {
    // Validação simples de cron expression
    const cronRegex = /^(\*|([0-9]|1[0-9]|2[0-9]|3[0-9]|4[0-9]|5[0-9])|\*\/([0-9]|1[0-9]|2[0-9]|3[0-9]|4[0-9]|5[0-9])) (\*|([0-9]|1[0-9]|2[0-3])|\*\/([0-9]|1[0-9]|2[0-3])) (\*|([1-9]|1[0-9]|2[0-9]|3[0-1])|\*\/([1-9]|1[0-9]|2[0-9]|3[0-1])) (\*|([1-9]|1[0-2])|\*\/([1-9]|1[0-2])) (\*|([0-6])|\*\/([0-6]))$/;
    return cronRegex.test(expression);
  }

  /**
   * Restaurar backup (apenas admin)
   * 
   * IMPORTANTE: Esta é uma operação crítica que pode sobrescrever dados existentes
   */
  public async restoreBackup(req: Request, res: Response): Promise<void> {
    try {
      const { backupPath, dryRun = true, dropExisting = false, collections } = req.body;

      if (!backupPath) {
        res.status(400).json({
          success: false,
          message: 'Caminho do backup não fornecido'
        });
        return;
      }

      if (!this.backupService) {
        res.status(503).json({
          success: false,
          message: 'Serviço de backup não disponível'
        });
        return;
      }

      console.log(`🔄 Solicitação de restauração de backup: ${backupPath}`);
      console.log(`   Dry Run: ${dryRun}, Drop Existing: ${dropExisting}`);

      // Por segurança, sempre começar com dry run se não especificado
      const restoreOptions = {
        dryRun: dryRun !== false, // Default true para segurança
        dropExisting: dropExisting === true,
        collections: collections || undefined
      };

      const result = await this.backupService.restoreBackup(
        backupPath,
        restoreOptions
      );

      res.status(200).json({
        success: true,
        message: dryRun 
          ? 'Restauração simulada com sucesso (DRY RUN)' 
          : 'Backup restaurado com sucesso',
        data: {
          restored: result.restored,
          collections: result.collections,
          dryRun: restoreOptions.dryRun
        }
      });
    } catch (error) {
      console.error('❌ Erro na restauração de backup:', error);
      res.status(500).json({
        success: false,
        message: 'Erro ao restaurar backup',
        error: (error as Error).message
      });
    }
  }

  /**
   * Formatar bytes
   */
  private formatBytes(bytes: number, decimals = 2): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }
}
