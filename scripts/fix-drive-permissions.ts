/**
 * Script para corrigir permissões de imagens já enviadas para o Google Drive
 * 
 * Execute este script para garantir que todas as imagens na pasta do blog
 * tenham permissão pública para serem exibidas diretamente.
 * 
 * Uso: npx ts-node scripts/fix-drive-permissions.ts
 */

// Carregar variáveis de ambiente
import * as dotenv from 'dotenv';
import * as path from 'path';

// Carregar .env do diretório raiz do projeto
dotenv.config({ path: path.join(__dirname, '..', '.env') });

import { getGoogleDriveImageService } from '../src/services/googleDriveImageService';
import { google } from 'googleapis';

async function fixDrivePermissions() {
  console.log('🔧 Iniciando correção de permissões do Google Drive...\n');

  const driveService = getGoogleDriveImageService();

  if (!driveService.isConfigured()) {
    console.error('❌ Google Drive não está configurado!');
    console.error('Verifique as variáveis GOOGLE_DRIVE_* no .env');
    process.exit(1);
  }

  const folderId = process.env.GOOGLE_DRIVE_BLOG_IMAGES_FOLDER_ID?.trim();
  
  if (!folderId) {
    console.error('❌ GOOGLE_DRIVE_BLOG_IMAGES_FOLDER_ID não configurado!');
    process.exit(1);
  }

  try {
    // Obter cliente do Drive (acesso privado)
    const clientId = String(process.env.GOOGLE_DRIVE_CLIENT_ID ?? '').trim();
    const clientSecret = String(process.env.GOOGLE_DRIVE_CLIENT_SECRET ?? '').trim();
    const redirectUri = String(process.env.GOOGLE_DRIVE_REDIRECT_URI ?? '').trim();
    const refreshToken = String(process.env.GOOGLE_DRIVE_REFRESH_TOKEN ?? '').trim();

    const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
    oAuth2Client.setCredentials({ refresh_token: refreshToken });
    const driveClient = google.drive({ version: 'v3', auth: oAuth2Client });

    console.log(`📁 Buscando arquivos na pasta: ${folderId}\n`);

    // Primeiro, verificar se a pasta existe
    try {
      const folderInfo = await driveClient.files.get({
        fileId: folderId,
        fields: 'id, name, mimeType',
      });
      console.log(`✅ Pasta encontrada: "${folderInfo.data.name}" (${folderId})\n`);
    } catch (error: any) {
      console.error(`❌ Erro ao acessar pasta: ${error.message}`);
      console.error(`⚠️ Verifique se o ID da pasta está correto: ${folderId}`);
      process.exit(1);
    }

    // Listar todos os arquivos na pasta
    console.log(`🔍 Buscando arquivos...`);
    const response = await driveClient.files.list({
      q: `'${folderId}' in parents and trashed=false`,
      fields: 'files(id, name, mimeType, size)',
      pageSize: 1000,
      orderBy: 'createdTime desc',
    });

    const files = response.data.files || [];
    console.log(`📊 Encontrados ${files.length} arquivo(s) na pasta\n`);
    
    if (files.length === 0) {
      console.log('⚠️ Nenhum arquivo encontrado. Possíveis causas:');
      console.log('   1. A pasta está vazia');
      console.log('   2. Os arquivos estão em outra pasta');
      console.log('   3. Os arquivos foram movidos ou deletados');
      console.log(`\n💡 Verifique manualmente: https://drive.google.com/drive/u/1/folders/${folderId}\n`);
      return;
    }
    
    // Mostrar lista de arquivos encontrados
    console.log('📋 Arquivos encontrados:');
    files.forEach((file, index) => {
      const size = file.size ? `(${(parseInt(file.size) / 1024).toFixed(2)} KB)` : '';
      console.log(`   ${index + 1}. ${file.name} ${size} [${file.mimeType}]`);
    });
    console.log('');

    if (files.length === 0) {
      console.log('✅ Nenhum arquivo para processar.');
      return;
    }

    let fixedCount = 0;
    let alreadyPublicCount = 0;
    let errorCount = 0;

    for (const file of files) {
      // Verificar apenas arquivos de imagem
      if (!file.mimeType?.startsWith('image/')) {
        console.log(`⏭️  Pulando ${file.name} (não é imagem)`);
        continue;
      }

      try {
        // Verificar permissões existentes
        const permsResponse = await driveClient.permissions.list({
          fileId: file.id!,
          fields: 'permissions(id, type, role)',
        });

        const hasPublicPerm = permsResponse.data.permissions?.some(
          (p: any) => p.type === 'anyone'
        );

        if (hasPublicPerm) {
          console.log(`✅ ${file.name} - Já tem permissão pública`);
          alreadyPublicCount++;
        } else {
          // Criar permissão pública
          await driveClient.permissions.create({
            fileId: file.id!,
            requestBody: {
              role: 'reader',
              type: 'anyone',
            },
          });
          console.log(`🔓 ${file.name} - Permissão pública adicionada`);
          fixedCount++;
        }
      } catch (error: any) {
        console.error(`❌ ${file.name} - Erro: ${error.message}`);
        errorCount++;
      }
    }

    console.log('\n📊 Resumo:');
    console.log(`   ✅ Já públicas: ${alreadyPublicCount}`);
    console.log(`   🔓 Corrigidas: ${fixedCount}`);
    console.log(`   ❌ Erros: ${errorCount}`);
    console.log(`\n✅ Processo concluído!`);

  } catch (error: any) {
    console.error('❌ Erro ao processar arquivos:', error);
    process.exit(1);
  }
}

// Executar script
fixDrivePermissions().catch(console.error);

