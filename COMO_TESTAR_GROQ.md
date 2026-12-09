# 🧪 Como Testar a Configuração do Groq

## ⚡ Teste Rápido

### 1. Configure as variáveis no `.env`

```bash
# URL do servidor (escolha uma opção)
API_URL=https://backend.healtharea.com.br
# ou para local:
# API_URL=http://localhost:5000

# Chave do Groq (obrigatória)
GROQ_API_KEY=sua_chave_groq_aqui

# Token de autenticação (obrigatório para testar endpoints)
TEST_AUTH_TOKEN=seu_token_jwt_aqui
```

### 2. Execute o teste

```bash
npm run test:groq
```

Ou:

```bash
node test-groq-api.js
```

## 🔑 Como Obter o Token de Autenticação

### Opção 1: Via API de Login

```bash
POST https://backend.healtharea.com.br/api/auth/login
Content-Type: application/json

{
  "email": "seu_email@exemplo.com",
  "password": "sua_senha"
}
```

A resposta incluirá um token. Use esse token em `TEST_AUTH_TOKEN`.

### Opção 2: Usar Token do Navegador

1. Faça login no sistema pelo navegador
2. Abra o DevTools (F12)
3. Vá em Application > Cookies
4. Copie o valor do cookie `authToken` ou `token`
5. Use esse valor em `TEST_AUTH_TOKEN`

## 📋 O que o Script Testa

1. ✅ Verifica se `GROQ_API_KEY` está configurada
2. ✅ Testa o endpoint `/api/ai/status` (requer autenticação)
3. ✅ Verifica se apenas Groq está disponível
4. ✅ Testa o endpoint `/api/ai/chat` (requer autenticação)
5. ✅ Confirma que apenas Groq é usado (mesmo forçando outro provedor)

## 🚨 Troubleshooting

### Erro: "Erro ao conectar com a API"

**Causa:** Servidor não está acessível na URL configurada.

**Solução:**
1. Verifique se o servidor está rodando
2. Configure `API_URL` no `.env` com a URL correta:
   - Produção: `API_URL=https://backend.healtharea.com.br`
   - Local: `API_URL=http://localhost:5000`

### Erro: "401 Unauthorized"

**Causa:** Token de autenticação inválido ou não configurado.

**Solução:**
1. Configure `TEST_AUTH_TOKEN` no `.env`
2. Obtenha um token válido fazendo login via API
3. Certifique-se de que o token não expirou

### Erro: "429 Too Many Requests"

**Causa:** Rate limit atingido.

**Solução:**
- Aguarde alguns minutos antes de tentar novamente
- O rate limit é de 60 requisições por minuto por usuário

## ✅ Resultado Esperado

Quando tudo está configurado corretamente, você deve ver:

```
✅ GROQ_API_KEY configurada
✅ Provedor padrão é Groq
✅ Apenas Groq está disponível (correto!)
✅ Sistema está usando Groq (mesmo com provider=huggingface na requisição)
```

## 📝 Exemplo de Configuração Completa no .env

```bash
# Servidor
API_URL=https://backend.healtharea.com.br

# Groq
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxx
GROQ_MODEL=llama-3.1-70b-versatile

# Autenticação para testes
TEST_AUTH_TOKEN=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

