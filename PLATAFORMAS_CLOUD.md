# ☁️ Configuração para Plataformas Cloud

## ✅ Compatibilidade com Render, Vercel, Heroku, etc.

O sistema foi configurado para **detectar automaticamente** quando está rodando em plataformas cloud e **não bloquear** o servidor caso haja pequenos problemas de validação.

### Como Funciona

1. **Detecção Automática**: O sistema detecta se está rodando em:
   - Render (`RENDER`)
   - Vercel (`VERCEL`)
   - Heroku (`HEROKU`, `DYNO`)
   - Railway (`RAILWAY_ENVIRONMENT`)
   - AWS Lambda (`AWS_LAMBDA_FUNCTION_NAME`, `LAMBDA_TASK_ROOT`)

2. **Validação Flexível**: Em plataformas cloud:
   - ✅ **Valida** todas as variáveis obrigatórias
   - ⚠️ **Avisa** sobre problemas, mas **não bloqueia** o servidor
   - 📋 **Lista** as variáveis obrigatórias que precisam ser configuradas

3. **Em Desenvolvimento Local**: 
   - ❌ **Bloqueia** o servidor se houver erros críticos
   - ✅ Força correção antes de iniciar

## 📋 Variáveis Obrigatórias no Render

Certifique-se de configurar estas variáveis no painel do Render:

### 🔴 Críticas (Obrigatórias)
- `JWT_SECRET` - Mínimo 32 caracteres em produção
- `MONGODB_URI` - URI completa do MongoDB Atlas
- `NODE_ENV` - Deve ser `production`
- `FRONTEND_URL` - URL do frontend (opcional em cloud, mas recomendado)

### 🟡 Importantes (Recomendadas)
- `MERCADOPAGO_ACCESS_TOKEN` - Para pagamentos funcionarem
- `MERCADOPAGO_WEBHOOK_URL` - Para notificações de pagamento
- `PORT` - Geralmente definido automaticamente pelo Render

### 🟢 Opcionais
- `BCRYPT_ROUNDS` - Padrão: 12
- `JWT_EXPIRES_IN` - Padrão: 8h
- Variáveis de backup (Google Drive, AWS S3)
- Variáveis de email

## 🚀 Deploy no Render

### 1. Configurar Variáveis de Ambiente

No painel do Render, vá em **Environment** e adicione:

```env
NODE_ENV=production
JWT_SECRET=seu_secret_gerado_com_32_caracteres_minimo
MONGODB_URI=mongodb+srv://usuario:senha@cluster.mongodb.net/database
FRONTEND_URL=https://seu-frontend.com.br
MERCADOPAGO_ACCESS_TOKEN=seu_token_do_mercadopago
MERCADOPAGO_WEBHOOK_URL=https://seu-backend.onrender.com/api/mercadopago/webhook
```

### 2. Build Command

```bash
npm install && npm run build
```

### 3. Start Command

```bash
npm start
```

## ⚠️ O que Acontece no Render

### Se todas as variáveis estiverem configuradas:
```
✅ Todas as variáveis de ambiente estão configuradas corretamente
🚀 Servidor iniciando...
```

### Se algumas variáveis estiverem faltando:
```
⚠️  AVISO: Algumas variáveis de ambiente podem estar faltando.
💡 Certifique-se de que todas as variáveis obrigatórias estão configuradas no painel da plataforma.
📋 Variáveis obrigatórias:
   - JWT_SECRET
   - MONGODB_URI
   - NODE_ENV
   - FRONTEND_URL

⚠️  Continuando mesmo com erros de validação (plataforma cloud detectada).
⚠️  Se o servidor falhar, verifique as variáveis de ambiente no painel da plataforma.
🚀 Servidor iniciando...
```

## ✅ Conclusão

**Não vai dar erro** se você tiver as variáveis configuradas no Render. O sistema:
- ✅ Detecta automaticamente que está no Render
- ✅ Valida todas as variáveis
- ✅ Avisa sobre problemas, mas não bloqueia
- ✅ Permite que o servidor inicie mesmo com alguns avisos

**Importante**: Certifique-se de que pelo menos `JWT_SECRET`, `MONGODB_URI` e `NODE_ENV` estão configurados no Render.

