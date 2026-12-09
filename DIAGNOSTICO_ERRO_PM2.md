# 🔍 Diagnóstico: PM2 Status "errored"

## 🚨 Problema Identificado

O servidor está com status `errored` no PM2. Isso significa que o processo está falhando ao iniciar.

## 📋 Passos para Diagnosticar

### 1. Ver Logs de Erro

```bash
# Ver últimos logs de erro
pm2 logs psi-sistema-backend --lines 100 --err

# Ou ver todos os logs
pm2 logs psi-sistema-backend --lines 100
```

### 2. Verificar se o Build foi Feito

```bash
# Verificar se dist/server.js existe
ls -la dist/server.js

# Se não existir, fazer build
npm run build
```

### 3. Verificar Variáveis de Ambiente

```bash
# Verificar se .env existe e tem variáveis necessárias
cat .env | grep -E "MONGODB_URI|JWT_SECRET|GROQ_API_KEY"
```

### 4. Tentar Iniciar Manualmente

```bash
# Tentar iniciar manualmente para ver o erro
node dist/server.js
```

Isso mostrará o erro exato que está impedindo o servidor de iniciar.

### 5. Verificar Porta

```bash
# Verificar se a porta está em uso
netstat -tulpn | grep :5000
# ou
lsof -i :5000
```

## 🔧 Soluções Comuns

### Erro: "Cannot find module"
**Solução:**
```bash
npm install
npm run build
pm2 restart psi-sistema-backend
```

### Erro: "MongoDB connection failed"
**Solução:**
- Verificar se `MONGODB_URI` está correta no `.env`
- Verificar se o MongoDB está acessível

### Erro: "JWT_SECRET is required"
**Solução:**
- Verificar se `JWT_SECRET` está configurado no `.env`
- Deve ter pelo menos 32 caracteres

### Erro: "EADDRINUSE" (porta em uso)
**Solução:**
```bash
# Parar processo na porta
pm2 stop psi-sistema-backend
# ou matar processo manualmente
kill -9 $(lsof -t -i:5000)
```

### Erro de TypeScript/Build
**Solução:**
```bash
npm run build
# Verificar se há erros no build
# Se houver, corrigir e fazer build novamente
```

## ✅ Passos para Corrigir

1. **Ver logs:**
   ```bash
   pm2 logs psi-sistema-backend --lines 50
   ```

2. **Fazer build (se necessário):**
   ```bash
   npm run build
   ```

3. **Reiniciar:**
   ```bash
   pm2 restart psi-sistema-backend
   ```

4. **Verificar status:**
   ```bash
   pm2 status
   ```

5. **Se ainda estiver errored, deletar e recriar:**
   ```bash
   pm2 delete psi-sistema-backend
   pm2 start dist/server.js --name psi-sistema-backend
   ```

## 📝 Compartilhar Logs

Se ainda não funcionar, compartilhe:
- Saída de `pm2 logs psi-sistema-backend --lines 100`
- Saída de `node dist/server.js` (se conseguir executar manualmente)
- Conteúdo relevante do `.env` (sem expor senhas/chaves completas)

