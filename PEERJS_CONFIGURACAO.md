# Configuração PeerJS - Guia Completo

## ✅ Configurações Implementadas

### 1. **Backend - ExpressPeerServer**

#### Arquivo: `src/services/webrtcVideoCallService.ts`

```typescript
const peerServer = ExpressPeerServer(server, {
  allow_discovery: true,
  proxied: process.env.NODE_ENV === 'production', // Importante para Render.com
  ssl: process.env.NODE_ENV === 'production', // HTTPS em produção
});

app.use('/peerjs', peerServer);
```

**Pontos importantes:**
- ✅ `proxied: true` em produção (necessário para Render.com)
- ✅ `ssl: true` em produção (HTTPS)
- ✅ Montado em `/peerjs` sem especificar `path` nas opções
- ✅ Configurado ANTES de qualquer middleware

### 2. **Backend - Middleware de Segurança**

#### Arquivo: `src/server.ts`

**Helmet (desabilitado para PeerJS):**
```typescript
app.use((req, res, next) => {
  if (req.path.startsWith('/peerjs')) {
    return next(); // PeerJS gerencia seus próprios headers
  }
  helmet({ ... })(req, res, next);
});
```

**CORS (pulado para PeerJS):**
```typescript
app.use((req, res, next) => {
  if (req.path.startsWith('/peerjs')) {
    return next(); // ExpressPeerServer gerencia CORS
  }
  cors({ ... })(req, res, next);
});
```

**HTTPS Enforcement (pulado para PeerJS):**
```typescript
if (req.path.startsWith('/peerjs')) {
  return next(); // Skip HTTPS enforcement
}
```

**Rate Limiting (pulado para PeerJS):**
```typescript
skip: (req) => req.path.startsWith('/peerjs')
```

### 3. **Frontend - Cliente PeerJS**

#### Arquivos: 
- `src/app/pages/video-call/video-call.component.ts`
- `src/app/pages/video-call/video-call-webrtc.component.ts`

```typescript
this.peer = new Peer({
  host: peerServerUrl.hostname,
  port: parseInt(peerServerUrl.port) || (peerServerUrl.protocol === 'https:' ? 443 : 80),
  path: '/peerjs', // ✅ IMPORTANTE: Deve corresponder ao mount point do servidor
  secure: peerServerUrl.protocol === 'https:'
});
```

### 4. **Ordem de Configuração (CRÍTICO)**

A ordem no `server.ts` é essencial:

1. ✅ Criar servidor HTTP primeiro
2. ✅ Configurar PeerJS ANTES de qualquer middleware
3. ✅ Middlewares de segurança pulam rotas `/peerjs`
4. ✅ Middleware `notFound` pula rotas `/peerjs`

## 🔍 Verificação de Funcionamento

### Endpoint de Debug
Acesse: `https://seu-dominio.com/peerjs/debug`

Deve retornar:
```json
{
  "status": "PeerJS server is running",
  "path": "/peerjs",
  "timestamp": "...",
  "proxied": true,
  "ssl": true
}
```

### Rotas PeerJS Disponíveis
- `/peerjs/id` - Obter ID do peer
- `/peerjs/offer` - Ofertas WebRTC
- `/peerjs/candidate` - Candidatos ICE
- `/peerjs/answer` - Respostas WebRTC

## ⚠️ Problemas Comuns e Soluções

### 1. Erro 404 em `/peerjs/id`
**Causa:** Cliente não especifica `path: '/peerjs'`
**Solução:** Adicionar `path: '/peerjs'` na configuração do Peer

### 2. WebSocket não conecta
**Causa:** Helmet bloqueando WebSockets
**Solução:** Já implementado - helmet é pulado para `/peerjs`

### 3. CORS errors
**Causa:** CORS middleware interferindo
**Solução:** Já implementado - CORS é pulado para `/peerjs`

### 4. Problemas no Render.com
**Causa:** Proxy reverso não configurado
**Solução:** `proxied: true` em produção

## 📋 Checklist de Deploy

- [ ] Backend compilado (`npm run build`)
- [ ] Frontend compilado (`npm run build`)
- [ ] Variável `NODE_ENV=production` configurada
- [ ] Servidor reiniciado após mudanças
- [ ] Testar endpoint `/peerjs/debug`
- [ ] Testar conexão PeerJS do frontend
- [ ] Verificar logs do servidor para erros

## 🔧 Variáveis de Ambiente Necessárias

```env
NODE_ENV=production
PORT=5000
BACKEND_URL=https://seu-dominio.com
FRONTEND_URL=https://seu-frontend.com
```

## 📚 Referências

- [PeerJS Documentation](https://peerjs.com/docs)
- [ExpressPeerServer GitHub](https://github.com/peers/peerjs-server)
- [Render.com WebSocket Guide](https://render.com/docs/websockets)

