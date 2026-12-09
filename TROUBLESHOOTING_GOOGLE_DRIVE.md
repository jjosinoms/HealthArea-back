# Troubleshooting - Upload de Imagens para Google Drive

## Problemas Comuns

### 1. Imagem não aparece na pasta do Google Drive

**Possíveis causas:**
- Google Drive não está configurado corretamente
- Pasta não está sendo encontrada/criada
- Erro silencioso no upload

**Solução:**
1. Verifique os logs do servidor ao fazer upload
2. Procure por mensagens como:
   - `✅ Imagem enviada para Google Drive: {fileId}`
   - `📎 URL da imagem: {url}`
   - `📁 Usando pasta ID: {folderId}`

3. Verifique as variáveis de ambiente:
```env
GOOGLE_DRIVE_CLIENT_ID=seu_client_id
GOOGLE_DRIVE_CLIENT_SECRET=seu_client_secret
GOOGLE_DRIVE_REDIRECT_URI=seu_redirect_uri
GOOGLE_DRIVE_REFRESH_TOKEN=seu_refresh_token
GOOGLE_DRIVE_BLOG_IMAGES_FOLDER_ID=1VZZlIHrz0owxi0a1a7ByZX8AglKvsRQm
```

4. Verifique se a pasta existe no Google Drive:
   - Acesse: https://drive.google.com/drive/u/1/folders/1VZZlIHrz0owxi0a1a7ByZX8AglKvsRQm
   - Verifique se você tem acesso à pasta

### 2. Thumbnail não aparece

**Possíveis causas:**
- URL da imagem não está sendo salva no banco
- URL do Google Drive não está acessível publicamente
- Erro ao carregar a imagem

**Solução:**
1. Verifique se a URL está sendo salva:
   - Após fazer upload, verifique o console do navegador
   - Deve aparecer: `📎 URL recebida: {url}`
   - Verifique se `formData.featuredImage` tem a URL

2. Verifique se a imagem está pública:
   - A URL do Google Drive deve ser: `https://drive.google.com/uc?export=view&id={fileId}`
   - Teste a URL diretamente no navegador

3. Verifique os logs de erro:
   - Console do navegador: `❌ Erro ao fazer upload:`
   - Console do servidor: `❌ Erro ao fazer upload para Google Drive:`

### 3. Erro: "Google Drive não configurado"

**Solução:**
1. Verifique se todas as variáveis estão definidas no `.env`
2. Reinicie o servidor após adicionar as variáveis
3. Verifique se o refresh token ainda é válido

### 4. Erro: "Não foi possível criar a pasta"

**Solução:**
1. Verifique as permissões da conta do Google Drive
2. Verifique se a API do Google Drive está habilitada
3. Use o ID da pasta existente: `GOOGLE_DRIVE_BLOG_IMAGES_FOLDER_ID=1VZZlIHrz0owxi0a1a7ByZX8AglKvsRQm`

## Como Verificar se Está Funcionando

1. **Faça upload de uma imagem**
2. **Verifique os logs do servidor:**
   ```
   📤 Iniciando upload de imagem: nome-arquivo.png (123.45 KB)
   📁 Usando pasta ID: 1VZZlIHrz0owxi0a1a7ByZX8AglKvsRQm
   ⬆️ Fazendo upload para Google Drive...
   ✅ Arquivo criado no Google Drive: {fileId}
   🔓 Permissão pública configurada para o arquivo
   ✅ Imagem enviada para Google Drive com sucesso!
   📎 File ID: {fileId}
   📎 URL da imagem: https://drive.google.com/uc?export=view&id={fileId}
   ```

3. **Verifique o console do navegador:**
   ```
   ✅ Resposta do upload: {success: true, data: {...}}
   📎 URL recebida: https://drive.google.com/uc?export=view&id={fileId}
   ```

4. **Verifique no Google Drive:**
   - Acesse a pasta: https://drive.google.com/drive/u/1/folders/1VZZlIHrz0owxi0a1a7ByZX8AglKvsRQm
   - Deve ver a imagem lá

5. **Verifique no banco de dados:**
   - O campo `featuredImage` deve conter a URL do Google Drive
   - Exemplo: `https://drive.google.com/uc?export=view&id=1ABC123...`

## Teste Manual

1. Abra o console do navegador (F12)
2. Faça upload de uma imagem
3. Verifique se aparece:
   - `✅ Resposta do upload:` com a URL
   - `📎 URL recebida:` com a URL completa
4. Verifique se a imagem aparece no preview
5. Salve o post e verifique se a thumbnail aparece no card

