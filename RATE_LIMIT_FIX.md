# Rate Limit Fix - Solução para Erro 429

## Problema Identificado
O frontend estava fazendo muitas requisições simultâneas para `/api/auth/me` durante o page refresh, atingindo o limite de rate limiting (429 - Too Many Requests).

## Mudanças Implementadas

### 1. Backend - Ajustes no Rate Limiting (`backend/src/server.ts`)

#### Rate Limits Atualizados:
- **Geral (`/api/`)**: 300 requests por 15 minutos (era 200)
- **Login (`/api/auth/login`)**: 10 requests por 15 minutos
- **Auth Verification (`/api/auth/me`)**: 60 requests por minuto (NOVO)
- **Sessões Ativas**: 30 requests por minuto

#### Novo Rate Limiter para Verificação de Autenticação:
```typescript
const authVerificationLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minuto
  max: 60, // 60 requests por minuto
  message: "Muitas verificações de autenticação. Aguarde um momento.",
})
```

### 2. Frontend - Correção do Retry Logic

#### Error Recovery Interceptor (`Angular/...src/app/interceptors/error-recovery.interceptor.ts`)
- **ANTES**: Tentava retry em todos os erros de rede
- **AGORA**: Exclui erro 429 (rate limit) dos retries

```typescript
// Não tenta retry para rate limiting (429)
const shouldRetry = (error.status === 0 || error.status >= 500) && 
                   error.status !== 429 && 
                   retryCount < this.maxRetries;
```

#### Auth Service (`Angular/...src/app/services/auth.service.ts`)
- **ANTES**: Tentava retry em erros de rede durante carregamento de usuário
- **AGORA**: Exclui erro 429 dos retries no `loadCurrentUser()`

```typescript
// Exclui rate limiting (429) dos retries
if (this.retryCount < this.maxRetries && 
    (error.status === 0 || error.status >= 500) && 
    error.status !== 429) {
```

### 3. Endpoint de Debug (Desenvolvimento)
Adicionado endpoint para ajudar com debugging:
- `POST /debug/reset-rate-limits` - Informa sobre reset de rate limits

## Como Testar

### 1. Reiniciar o Backend
```bash
cd backend
npm start
```

### 2. Testar o Frontend
```bash
cd Angular/psicologia-system-angular
ng serve
```

### 3. Verificar se o Problema Foi Resolvido
- Faça refresh da página (F5) várias vezes
- Verifique no console se não há mais erros 429
- As mensagens de retry agora devem mostrar "Rate limit hit (429), not retrying"

## Logs para Monitorar

### Frontend (Console do Browser):
- ✅ `Rate limit hit (429), not retrying` - Indica que não está mais tentando retry em 429
- ✅ `Auth state recovered successfully` - Indica recuperação bem-sucedida
- ❌ `HTTP Error after retries: status: 429` - Se ainda aparecer, indica problema persistente

### Backend (Terminal):
- Monitor de requisições para `/api/auth/me`
- Verificar se rate limits estão sendo respeitados

## Configurações Recomendadas

### Para Produção:
- Rate limits podem ser ajustados conforme o uso real
- Considerar usar Redis para rate limiting em ambiente de múltiplos servidores

### Para Desenvolvimento:
- Os limits atuais são adequados para desenvolvimento local
- Use o endpoint `/debug/reset-rate-limits` se necessário

## Próximos Passos

1. **Monitorar**: Verifique se o erro 429 não ocorre mais
2. **Ajustar**: Se necessário, ajuste os limits conforme o padrão de uso
3. **Implementar**: Considere adicionar um toast/notificação amigável para usuários caso rate limit seja atingido
4. **Logs**: Implemente logging mais detalhado para monitoramento em produção

## Comandos Úteis

```bash
# Verificar status do servidor
curl http://localhost:5000/health

# Verificar variáveis de ambiente (desenvolvimento)
curl http://localhost:5000/debug/env

# Reset rate limits (desenvolvimento)
curl -X POST http://localhost:5000/debug/reset-rate-limits
```
