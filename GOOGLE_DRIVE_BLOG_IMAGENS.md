# Configuração do Google Drive para Imagens do Blog

## Visão Geral

As imagens do blog são armazenadas no Google Drive na pasta **"ImagensBlog-Psicologia"** ao invés do sistema de arquivos local. Isso é necessário porque o backend está hospedado na Vercel (serverless), que não permite armazenamento de arquivos localmente.

## Configuração

### 1. Variáveis de Ambiente

As mesmas credenciais do Google Drive usadas para backup são reutilizadas. Adicione também uma variável opcional para especificar o ID da pasta:

```env
# Credenciais Google Drive (já existentes)
GOOGLE_DRIVE_CLIENT_ID=seu_client_id
GOOGLE_DRIVE_CLIENT_SECRET=seu_client_secret
GOOGLE_DRIVE_REDIRECT_URI=seu_redirect_uri
GOOGLE_DRIVE_REFRESH_TOKEN=seu_refresh_token

# ID da pasta "ImagensBlog-Psicologia" (opcional - será criada automaticamente se não especificar)
# Pasta configurada: https://drive.google.com/drive/u/1/folders/1VZZlIHrz0owxi0a1a7ByZX8AglKvsRQm
GOOGLE_DRIVE_BLOG_IMAGES_FOLDER_ID=1VZZlIHrz0owxi0a1a7ByZX8AglKvsRQm
```

### 2. Como Obter o ID da Pasta

1. Acesse o Google Drive
2. Crie ou localize a pasta "ImagensBlog-Psicologia"
3. Abra a pasta e copie o ID da URL:
   - URL: `https://drive.google.com/drive/folders/1ABC123xyz...`
   - O ID é a parte após `/folders/`
4. Cole o ID na variável `GOOGLE_DRIVE_BLOG_IMAGES_FOLDER_ID`

**Nota:** Se não especificar o ID, o sistema criará automaticamente a pasta "ImagensBlog-Psicologia" na raiz do Google Drive.

### 3. Permissões

A pasta "ImagensBlog-Psicologia" deve estar acessível pela conta do Google Drive configurada. As imagens são automaticamente configuradas como "qualquer pessoa com o link pode ver" para permitir acesso público.

## Funcionamento

1. **Upload de Imagem:**
   - Usuário faz upload via formulário
   - Imagem é enviada como buffer para o servidor
   - Servidor faz upload para Google Drive na pasta "ImagensBlog-Psicologia"
   - Retorna URL pública da imagem

2. **URL da Imagem:**
   - Formato: `https://drive.google.com/uc?export=view&id={fileId}`
   - Esta URL pode ser usada diretamente em tags `<img>`

3. **Armazenamento:**
   - Apenas a URL é salva no banco de dados (campo `featuredImage`)
   - A imagem física fica no Google Drive
   - Economiza espaço no MongoDB

## Vantagens

✅ Funciona em ambiente serverless (Vercel)  
✅ Não ocupa espaço no banco de dados  
✅ Backup automático (Google Drive)  
✅ URLs públicas para acesso direto  
✅ Escalável e confiável  

## Troubleshooting

### Erro: "Google Drive não configurado"
- Verifique se todas as variáveis `GOOGLE_DRIVE_*` estão configuradas
- Verifique se o refresh token ainda é válido

### Erro: "Não foi possível criar a pasta"
- Verifique as permissões da conta do Google Drive
- Verifique se a API do Google Drive está habilitada

### Imagens não aparecem
- Verifique se a URL retornada está correta
- Verifique se a imagem foi configurada como pública no Google Drive

