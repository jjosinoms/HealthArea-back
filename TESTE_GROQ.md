# 🧪 Teste de Configuração do Groq

Este documento explica como garantir que o sistema está usando **APENAS Groq** quando `GROQ_API_KEY` está configurada.

## ✅ Garantias Implementadas

O sistema foi configurado para garantir que:

1. **Quando `GROQ_API_KEY` está configurada:**
   - ✅ Apenas Groq é usado, independente do parâmetro `provider` na requisição
   - ✅ Outros provedores são completamente ignorados
   - ✅ Não há fallback para outros provedores
   - ✅ O método `getAvailableProviders()` retorna apenas `["groq"]`

2. **Quando `GROQ_API_KEY` NÃO está configurada:**
   - ⚠️ O sistema tenta usar outros provedores configurados
   - ⚠️ Fallback automático é ativado

## 🧪 Como Testar

### 1. Verificar Configuração no .env

Certifique-se de que `GROQ_API_KEY` está configurada:

```bash
# .env
GROQ_API_KEY=sua_chave_groq_aqui
GROQ_MODEL=llama-3.1-70b-versatile  # Opcional
```

### 2. Executar Script de Teste

O projeto inclui um script de teste automatizado:

```bash
# No diretório do backend
npm run test:groq
```

Ou diretamente:

```bash
node test-groq-api.js
```

### 3. Teste Manual via API

#### 3.1. Verificar Status

```bash
GET /api/ai/status
```

**Resposta esperada quando Groq está configurado:**
```json
{
  "success": true,
  "data": {
    "available": true,
    "provider": "Groq",
    "providerType": "groq",
    "availableProviders": ["groq"],
    "features": ["chat", "summarize", "suggest", "analyze"]
  }
}
```

✅ **Verificações:**
- `provider` deve ser `"Groq"`
- `providerType` deve ser `"groq"`
- `availableProviders` deve conter apenas `["groq"]`

#### 3.2. Testar Chat (forçando outro provedor)

```bash
POST /api/ai/chat
Authorization: Bearer {seu_token}
Content-Type: application/json

{
  "message": "Olá, você está funcionando?",
  "action": "general",
  "provider": "huggingface"  // Tentar forçar outro provedor
}
```

**Resposta esperada:**
```json
{
  "success": true,
  "data": {
    "response": "...",
    "provider": "Groq",  // ✅ Deve ser Groq mesmo especificando outro
    "cached": false
  }
}
```

✅ **Verificações:**
- `provider` na resposta deve ser `"Groq"` mesmo especificando outro na requisição
- Logs do servidor devem mostrar: `"⚠️ Provedor 'huggingface' foi especificado, mas será ignorado porque GROQ_API_KEY está configurada"`

### 4. Verificar Logs do Servidor

Ao iniciar o servidor, você deve ver:

```
✅ Groq configurado como provedor padrão de IA
```

Ao fazer uma requisição de chat:

```
📨 Nova mensagem recebida. Groq configurado: true
🤖 Groq configurado - usando APENAS Groq (ignorando provedor especificado se houver)
🔄 Chamando provedor: Groq
✅ Resposta recebida de Groq
```

## 🔍 Validações no Código

### 1. `AIProviderManager.call()`

```typescript
// Se Groq estiver configurado, usar APENAS ele
const groqApiKey = process.env.GROQ_API_KEY;
if (groqApiKey) {
  console.log('🤖 Groq configurado - usando APENAS Groq');
  providersToTry.push("groq");  // Apenas Groq na lista
  // Não adiciona outros provedores
}
```

### 2. `AIProviderManager.getAvailableProviders()`

```typescript
getAvailableProviders(): AIProvider[] {
  if (process.env.GROQ_API_KEY) {
    return ["groq"];  // Retorna apenas Groq
  }
  // ...
}
```

### 3. Tratamento de Erros

```typescript
// Se Groq falhar e estiver configurado, não tenta outros
if (process.env.GROQ_API_KEY) {
  console.error('❌ Groq falhou e está configurado como único provedor. Parando.');
  break;  // Para imediatamente, sem tentar outros
}
```

## 📝 Checklist de Verificação

- [ ] `GROQ_API_KEY` está configurada no `.env`
- [ ] Servidor inicia com mensagem: `✅ Groq configurado como provedor padrão de IA`
- [ ] `/api/ai/status` retorna `provider: "Groq"` e `availableProviders: ["groq"]`
- [ ] Chat funciona mesmo especificando `provider: "huggingface"` na requisição
- [ ] Resposta do chat sempre mostra `provider: "Groq"`
- [ ] Logs do servidor mostram que apenas Groq é usado
- [ ] Script de teste (`npm run test:groq`) passa com sucesso

## 🚨 Troubleshooting

### Problema: Sistema ainda usa outros provedores

**Solução:**
1. Verifique se `GROQ_API_KEY` está realmente configurada:
   ```bash
   echo $GROQ_API_KEY  # Linux/Mac
   # ou verifique o arquivo .env
   ```

2. Reinicie o servidor após configurar a variável

3. Verifique os logs do servidor ao iniciar

### Problema: Teste falha com erro de autenticação

**Solução:**
1. Configure `TEST_AUTH_TOKEN` no `.env` com um token válido
2. Ou faça login via API e use o token retornado

### Problema: Rate limit (429)

**Solução:**
- Aguarde alguns minutos
- O rate limit é por usuário (60 req/min) quando autenticado

## ✅ Conclusão

Com essas garantias implementadas, você pode ter certeza de que:

1. **Quando `GROQ_API_KEY` está configurada**, o sistema usa **APENAS Groq**
2. Outros provedores são completamente ignorados
3. Não há risco de usar outros provedores acidentalmente
4. O sistema é testável e verificável

