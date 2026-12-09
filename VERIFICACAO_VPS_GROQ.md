# 🔍 Verificação: Groq não funciona na VPS

## ✅ Checklist de Verificação

### 1. **Código Atualizado**

```bash
# Na VPS, verificar se o código foi atualizado
cd /caminho/do/backend
git status
git log --oneline -5  # Ver últimos commits
```

**Verificar se o arquivo foi atualizado:**
```bash
grep -A 5 "modelsToTry" src/services/aiProvider.ts
```

Deve mostrar a lista de modelos com fallback automático.

### 2. **Build do TypeScript**

Se o projeto usa TypeScript compilado, precisa fazer build:

```bash
cd /caminho/do/backend
npm run build
```

Ou se usar ts-node em produção:
```bash
# Verificar se está usando código compilado ou ts-node
```

### 3. **Reiniciar o Servidor**

Após atualizar o código, **sempre reiniciar o servidor**:

```bash
# Se usar PM2
pm2 restart all
# ou
pm2 restart nome-do-app

# Se usar systemd
sudo systemctl restart seu-servico

# Se usar nodemon (desenvolvimento)
# Apenas salvar o arquivo já reinicia
```

### 4. **Variáveis de Ambiente**

Verificar se `GROQ_API_KEY` está configurada na VPS:

```bash
# Verificar .env na VPS
cat .env | grep GROQ

# Deve mostrar:
# GROQ_API_KEY=sua_chave_aqui
```

**Importante:** Se `GROQ_MODEL` estiver configurado com modelo descontinuado, remover ou atualizar:

```bash
# Remover linha (recomendado - deixa fallback automático funcionar)
# ou atualizar para:
GROQ_MODEL=llama-3.1-8b-instant
```

### 5. **Logs do Servidor**

Verificar logs para ver qual erro está ocorrendo:

```bash
# Se usar PM2
pm2 logs

# Se usar systemd
sudo journalctl -u seu-servico -f

# Se usar nodemon, logs aparecem no terminal
```

**Procurar por:**
- `🔄 Tentando modelo:` - Deve mostrar tentativas de modelos
- `✅ Modelo X funcionou!` - Modelo que funcionou
- `⚠️ Modelo X foi descontinuado` - Modelo descontinuado
- `❌ Provedor groq falhou` - Erro do Groq

### 6. **Verificar Versão do Node.js**

```bash
node --version
npm --version
```

Certifique-se de que a versão é compatível.

### 7. **Testar Diretamente na VPS**

```bash
# Fazer uma requisição de teste
curl -X POST http://localhost:PORTA/api/ai/chat \
  -H "Content-Type: application/json" \
  -H "Cookie: authToken=seu_token" \
  -d '{"message": "teste"}'
```

## 🔧 Solução Rápida

### Passo a passo completo:

```bash
# 1. Ir para o diretório do backend
cd /caminho/do/backend

# 2. Fazer pull das atualizações
git pull origin main  # ou master, dependendo da branch

# 3. Verificar se o arquivo foi atualizado
grep "modelsToTry" src/services/aiProvider.ts

# 4. Se usar TypeScript compilado, fazer build
npm run build

# 5. Verificar variáveis de ambiente
cat .env | grep GROQ

# 6. Remover GROQ_MODEL se estiver com modelo descontinuado
# Editar .env e remover ou comentar a linha GROQ_MODEL

# 7. Reiniciar o servidor
pm2 restart all
# ou
sudo systemctl restart seu-servico

# 8. Verificar logs
pm2 logs --lines 50
```

## 🚨 Problemas Comuns

### Problema: Código não foi atualizado
**Solução:** Fazer `git pull` e verificar se o arquivo `aiProvider.ts` tem a lógica de fallback

### Problema: Servidor não foi reiniciado
**Solução:** Sempre reiniciar após atualizar código

### Problema: GROQ_MODEL com modelo descontinuado
**Solução:** Remover `GROQ_MODEL` do .env ou atualizar para modelo válido

### Problema: Build não foi feito
**Solução:** Se usar TypeScript compilado, fazer `npm run build`

### Problema: Variáveis de ambiente diferentes
**Solução:** Verificar se `.env` na VPS tem `GROQ_API_KEY` configurada

## ✅ Verificação Final

Após seguir os passos, verificar nos logs:

1. ✅ Deve aparecer: `🔄 Tentando modelo: X`
2. ✅ Se modelo descontinuado: `⚠️ Modelo X foi descontinuado, tentando próximo modelo...`
3. ✅ Deve aparecer: `✅ Modelo Y funcionou!`
4. ✅ Resposta deve ser retornada com sucesso

Se ainda não funcionar, compartilhe os logs do servidor para diagnóstico mais específico.

