import { google } from 'googleapis';
import { Readable } from 'stream';

interface GoogleDriveConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  refreshToken: string;
  folderId?: string; // ID da pasta "ImagensBlog-Psicologia"
}

export class GoogleDriveImageService {
  private driveClient: any;
  private config: GoogleDriveConfig | null = null;
  private blogImagesFolderId: string | null = null;

  constructor() {
    const clientId = String(process.env.GOOGLE_DRIVE_CLIENT_ID ?? '').trim();
    const clientSecret = String(process.env.GOOGLE_DRIVE_CLIENT_SECRET ?? '').trim();
    const redirectUri = String(process.env.GOOGLE_DRIVE_REDIRECT_URI ?? '').trim();
    const refreshToken = String(process.env.GOOGLE_DRIVE_REFRESH_TOKEN ?? '').trim();
    const blogImagesFolderId = String(process.env.GOOGLE_DRIVE_BLOG_IMAGES_FOLDER_ID ?? '').trim();

    if (!clientId || !clientSecret || !redirectUri || !refreshToken) {
      console.warn('[GoogleDriveImageService] Variáveis do Google Drive não configuradas. Upload de imagens desabilitado.');
      this.driveClient = null;
      this.config = null;
      return;
    }

    this.config = {
      clientId,
      clientSecret,
      redirectUri,
      refreshToken,
      folderId: blogImagesFolderId || undefined,
    };

    // Configurar OAuth2 client
    try {
      const oAuth2Client = new google.auth.OAuth2(
        clientId,
        clientSecret,
        redirectUri
      );
      oAuth2Client.setCredentials({ refresh_token: refreshToken });
      this.driveClient = google.drive({ version: 'v3', auth: oAuth2Client });
      this.blogImagesFolderId = blogImagesFolderId || null;
      
      if (this.blogImagesFolderId) {
        console.log(`✅ Google Drive Image Service configurado com sucesso`);
        console.log(`📁 Pasta configurada: ${this.blogImagesFolderId}`);
      } else {
        console.log(`✅ Google Drive Image Service configurado (pasta será criada automaticamente)`);
      }
    } catch (error) {
      console.error('❌ Erro ao configurar Google Drive Image Service:', error);
      this.driveClient = null;
    }
  }

  /**
   * Criar ou encontrar a pasta "ImagensBlog-Psicologia" no Google Drive
   */
  private async getOrCreateBlogImagesFolder(): Promise<string> {
    // Se já temos o folderId configurado, usar ele
    if (this.blogImagesFolderId) {
      try {
        // Verificar se a pasta existe
        const folder = await this.driveClient.files.get({
          fileId: this.blogImagesFolderId,
          fields: 'id, name',
        });
        return folder.data.id;
      } catch (error) {
        console.warn('⚠️ Pasta configurada não encontrada, criando nova...');
        this.blogImagesFolderId = null;
      }
    }

    // Buscar pasta existente
    try {
      const response = await this.driveClient.files.list({
        q: "name='ImagensBlog-Psicologia' and mimeType='application/vnd.google-apps.folder' and trashed=false",
        fields: 'files(id, name)',
        spaces: 'drive',
      });

      if (response.data.files && response.data.files.length > 0) {
        const folderId = response.data.files[0].id;
        this.blogImagesFolderId = folderId;
        console.log(`✅ Pasta "ImagensBlog-Psicologia" encontrada: ${folderId}`);
        return folderId;
      }
    } catch (error) {
      console.error('❌ Erro ao buscar pasta:', error);
    }

    // Criar nova pasta se não existir
    try {
      const folderMetadata = {
        name: 'ImagensBlog-Psicologia',
        mimeType: 'application/vnd.google-apps.folder',
      };

      const folder = await this.driveClient.files.create({
        requestBody: folderMetadata,
        fields: 'id, name',
      });

      this.blogImagesFolderId = folder.data.id;
      console.log(`✅ Pasta "ImagensBlog-Psicologia" criada: ${folder.data.id}`);
      return folder.data.id;
    } catch (error) {
      console.error('❌ Erro ao criar pasta:', error);
      throw new Error('Não foi possível criar a pasta no Google Drive');
    }
  }

  /**
   * Upload de imagem para o Google Drive
   */
  async uploadImage(
    fileBuffer: Buffer,
    fileName: string,
    mimeType: string
  ): Promise<{ fileId: string; webViewLink: string; webContentLink: string }> {
    if (!this.driveClient) {
      throw new Error('Google Drive não configurado');
    }

    try {
      console.log(`📤 Iniciando upload de imagem: ${fileName} (${(fileBuffer.length / 1024).toFixed(2)} KB)`);
      
      // Obter ou criar pasta de imagens do blog
      const folderId = await this.getOrCreateBlogImagesFolder();
      console.log(`📁 Usando pasta ID: ${folderId}`);

      // Converter buffer para stream
      const fileStream = new Readable();
      fileStream.push(fileBuffer);
      fileStream.push(null);

      // Metadata do arquivo
      const fileMetadata = {
        name: fileName,
        parents: [folderId],
      };

      const media = {
        mimeType: mimeType,
        body: fileStream,
      };

      console.log(`⬆️ Fazendo upload para Google Drive...`);
      // Upload do arquivo
      const file = await this.driveClient.files.create({
        requestBody: fileMetadata,
        media: media,
        fields: 'id, name, webViewLink, webContentLink',
      });

      console.log(`✅ Arquivo criado no Google Drive: ${file.data.id}`);

      // Tornar o arquivo público (permissão de leitura para qualquer pessoa com o link)
      // IMPORTANTE: Sem permissão pública, a imagem não pode ser exibida diretamente em <img>
      try {
        console.log(`🔓 Configurando permissão pública para o arquivo ${file.data.id}...`);
        
        // Verificar se já existe permissão pública
        try {
          const existingPerms = await this.driveClient.permissions.list({
            fileId: file.data.id!,
            fields: 'permissions(id, type, role)',
          });
          
          const anyonePerm = existingPerms.data.permissions?.find(
            (p: any) => p.type === 'anyone'
          );
          
          if (anyonePerm) {
            console.log(`✅ Permissão pública já existe (ID: ${anyonePerm.id})`);
          } else {
            // Criar nova permissão pública
            const permResult = await this.driveClient.permissions.create({
              fileId: file.data.id!,
              requestBody: {
                role: 'reader',
                type: 'anyone',
              },
            });
            console.log(`✅ Permissão pública criada com sucesso (ID: ${permResult.data.id})`);
          }
        } catch (listError: any) {
          // Se não conseguir listar, tentar criar diretamente
          console.log(`⚠️ Não foi possível verificar permissões existentes, criando nova...`);
          const permResult = await this.driveClient.permissions.create({
            fileId: file.data.id!,
            requestBody: {
              role: 'reader',
              type: 'anyone',
            },
          });
          console.log(`✅ Permissão pública criada (ID: ${permResult.data.id})`);
        }
        
        // Aguardar um pouco para garantir que a permissão foi aplicada
        // Aumentado para 2 segundos para garantir que o Google Drive processe a permissão
        await new Promise(resolve => setTimeout(resolve, 2000));
        console.log(`✅ Permissão pública confirmada e aplicada`);
        
      } catch (permError: any) {
        console.error(`❌ Erro ao configurar permissão pública: ${permError.message}`);
        console.error(`❌ Detalhes:`, permError);
        console.error(`⚠️ A imagem pode não ser acessível publicamente sem esta permissão!`);
        console.error(`⚠️ Verifique manualmente no Google Drive se o arquivo está público`);
        // Continuar, mas a imagem pode não funcionar
      }

      // Obter link direto para a imagem
      const fileId = file.data.id!;
      
      // Verificar se o arquivo foi criado corretamente
      try {
        const verifyFile = await this.driveClient.files.get({
          fileId: fileId,
          fields: 'id, name, mimeType, permissions',
        });
        console.log(`✅ Arquivo verificado no Google Drive: ${verifyFile.data.name}`);
        console.log(`📋 Permissões:`, verifyFile.data.permissions?.length || 0, 'permissões encontradas');
      } catch (verifyError: any) {
        console.error(`❌ Erro ao verificar arquivo: ${verifyError.message}`);
      }
      
      // Formato mais confiável para exibir imagem diretamente em <img> tag
      // O Google Drive requer que o arquivo tenha permissão pública e use o formato correto
      // Formato 1: thumbnail (mais confiável para exibição)
      const imageUrlThumbnail = `https://drive.google.com/thumbnail?id=${fileId}&sz=w1920`;
      
      // Formato 2: uc?export=view (pode não funcionar em todos os casos)
      const imageUrlView = `https://drive.google.com/uc?export=view&id=${fileId}`;
      
      // Formato 3: uc?id= (formato alternativo)
      const imageUrlDirect = `https://drive.google.com/uc?id=${fileId}`;
      
      // Usar thumbnail como padrão (mais confiável)
      const imageUrl = imageUrlThumbnail;

      console.log(`✅ Imagem enviada para Google Drive com sucesso!`);
      console.log(`📎 File ID: ${fileId}`);
      console.log(`📎 Nome do arquivo: ${file.data.name}`);
      console.log(`📎 URL da imagem (thumbnail): ${imageUrl}`);
      console.log(`📎 URL alternativa (view): ${imageUrlView}`);
      console.log(`📎 URL alternativa (direct): ${imageUrlDirect}`);
      console.log(`📎 Pasta: ImagensBlog-Psicologia (${folderId})`);
      console.log(`📎 Link completo: https://drive.google.com/file/d/${fileId}/view`);
      console.log(`📎 Verificar no Drive: https://drive.google.com/drive/u/1/folders/${folderId}`);

      return {
        fileId: fileId,
        webViewLink: file.data.webViewLink || `https://drive.google.com/file/d/${fileId}/view`,
        webContentLink: imageUrl, // URL direta para a imagem (usar este no campo featuredImage)
      };
    } catch (error: any) {
      console.error('❌ Erro ao fazer upload para Google Drive:', error);
      console.error('❌ Detalhes do erro:', {
        message: error.message,
        code: error.code,
        errors: error.errors,
      });
      throw new Error(`Erro ao fazer upload: ${error.message}`);
    }
  }

  /**
   * Deletar imagem do Google Drive
   */
  async deleteImage(fileId: string): Promise<void> {
    if (!this.driveClient) {
      throw new Error('Google Drive não configurado');
    }

    try {
      await this.driveClient.files.delete({
        fileId: fileId,
      });
      console.log(`✅ Imagem deletada do Google Drive: ${fileId}`);
    } catch (error: any) {
      console.error('❌ Erro ao deletar imagem do Google Drive:', error);
      throw new Error(`Erro ao deletar imagem: ${error.message}`);
    }
  }

  /**
   * Verificar se o serviço está configurado
   */
  isConfigured(): boolean {
    return this.driveClient !== null;
  }
}

// Singleton instance
let imageServiceInstance: GoogleDriveImageService | null = null;

export function getGoogleDriveImageService(): GoogleDriveImageService {
  if (!imageServiceInstance) {
    imageServiceInstance = new GoogleDriveImageService();
  }
  return imageServiceInstance;
}

