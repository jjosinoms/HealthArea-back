# 🔧 Troubleshooting - Erro ao Gerar Link de Pagamento

## ❌ Erro: `{"success":false,"message":"Erro ao gerar link de pagamento"}`

Este documento ajuda a identificar e resolver o problema.

---

## 🔍 Passo 1: Verificar Logs do Servidor

O erro agora mostra mensagens mais específicas. Verifique os logs do servidor para ver a mensagem exata:

### **Mensagens Comuns:**

1. **"Token do Mercado Pago inválido. Verifique MERCADOPAGO_ACCESS_TOKEN"**
   - **Causa:** Token expirado ou incorreto
   - **Solução:** Verifique o token no painel do Mercado Pago

2. **"Token do Mercado Pago não configurado"**
   - **Causa:** Variável de ambiente não está definida
   - **Solução:** Configure `MERCADOPAGO_ACCESS_TOKEN` no `.env`

3. **"MERCADOPAGO_ACCESS_TOKEN não está configurado. Configure a variável de ambiente."**
   - **Causa:** Token não foi configurado ou está com valor padrão
   - **Solução:** Configure o token real

4. **"Dados inválidos: ..."**
   - **Causa:** Algum dado da preferência está incorreto
   - **Solução:** Verifique os dados enviados

---

## ✅ Checklist de Verificação

### **1. Variáveis de Ambiente**

Verifique se estão configuradas no `.env`:

```env
MERCADOPAGO_ACCESS_TOKEN=APP_USR-xxxxxxxxxxxxx
MERCADOPAGO_WEBHOOK_URL=https://seu-backend.com/api/mercadopago/webhook
FRONTEND_URL=https://seu-frontend.com
BACKEND_URL=https://seu-backend.com
```

**Como verificar:**
```bash
# No servidor, verifique se as variáveis estão definidas
echo $MERCADOPAGO_ACCESS_TOKEN
```

### **2. Token do Mercado Pago**

**Obter token válido:**
1. Acesse: https://www.mercadopago.com.br/developers/panel
2. Vá em **Suas integrações** > **Credenciais**
3. Copie o **Access Token** (produção ou teste)
4. Cole no `.env` como `MERCADOPAGO_ACCESS_TOKEN`

**Verificar se token está válido:**
```bash
# Teste o token fazendo uma requisição simples
curl -X GET "https://api.mercadopago.com/v1/payment_methods" \
  -H "Authorization: Bearer SEU_TOKEN_AQUI"
```

### **3. Reiniciar Servidor**

Após alterar variáveis de ambiente, **sempre reinicie o servidor**:

```bash
# Render/Vercel: Deploy novamente
# Local: Ctrl+C e npm start novamente
```

### **4. Verificar Logs Detalhados**

Os logs agora mostram mais informações:

```
🔧 Criando preferência Mercado Pago: {
  title: 'Renovação de Assinatura - Health Area',
  price: 79.9,
  userId: '...',
  payerEmail: '...',
  webhookUrl: '...',
  baseUrl: '...',
  hasToken: true/false  // ← Verifique se é true
}
```

Se `hasToken: false`, o token não está configurado.

---

## 🧪 Teste Manual

### **Teste 1: Verificar se token está funcionando**

```bash
# Substitua SEU_TOKEN pelo seu token
curl -X GET "https://api.mercadopago.com/v1/payment_methods" \
  -H "Authorization: Bearer SEU_TOKEN"
```

**Resposta esperada:** Lista de métodos de pagamento (JSON)

**Se der erro 401:** Token inválido ou expirado

### **Teste 2: Testar criação de preferência diretamente**

```bash
curl -X POST "https://api.mercadopago.com/checkout/preferences" \
  -H "Authorization: Bearer SEU_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "items": [
      {
        "title": "Teste",
        "quantity": 1,
        "unit_price": 10.00,
        "currency_id": "BRL"
      }
    ]
  }'
```

**Resposta esperada:** JSON com `init_point` e `id`

---

## 🐛 Problemas Comuns e Soluções

### **Problema 1: Token não configurado**

**Sintoma:**
```json
{
  "success": false,
  "message": "Token do Mercado Pago não configurado"
}
```

**Solução:**
1. Verifique se `MERCADOPAGO_ACCESS_TOKEN` está no `.env`
2. Verifique se não está com valor padrão `'SUA_ACCESS_TOKEN_AQUI'`
3. Reinicie o servidor

### **Problema 2: Token inválido**

**Sintoma:**
```json
{
  "success": false,
  "message": "Token do Mercado Pago inválido. Verifique MERCADOPAGO_ACCESS_TOKEN"
}
```

**Solução:**
1. Obtenha novo token no painel do Mercado Pago
2. Atualize `MERCADOPAGO_ACCESS_TOKEN` no `.env`
3. Reinicie o servidor

### **Problema 3: Erro 400 - Dados inválidos**

**Sintoma:**
```json
{
  "success": false,
  "message": "Dados inválidos: ..."
}
```

**Solução:**
1. Verifique logs do servidor para ver qual campo está inválido
2. Verifique se `price` é um número válido (ex: 79.90)
3. Verifique se `userId` é uma string válida
4. Verifique se `title` não está vazio

### **Problema 4: Erro de conexão**

**Sintoma:**
- Timeout
- Erro de rede
- "ECONNREFUSED"

**Solução:**
1. Verifique conectividade com internet
2. Verifique se API do Mercado Pago está acessível
3. Verifique firewall/proxy

---

## 📋 Checklist Rápido

- [ ] `MERCADOPAGO_ACCESS_TOKEN` está configurado no `.env`?
- [ ] Token não está com valor padrão `'SUA_ACCESS_TOKEN_AQUI'`?
- [ ] Token é válido (testou com curl)?
- [ ] Servidor foi reiniciado após alterar `.env`?
- [ ] Logs mostram `hasToken: true`?
- [ ] `MERCADOPAGO_WEBHOOK_URL` está configurado?
- [ ] `FRONTEND_URL` está configurado?

---

## 🔍 Como Verificar Logs

### **Render:**
1. Acesse o dashboard do Render
2. Vá em **Logs**
3. Procure por mensagens com `❌` ou `Error`

### **Vercel:**
1. Acesse o dashboard do Vercel
2. Vá em **Deployments** > **Functions** > **Logs**

### **Local:**
```bash
# Os logs aparecem no terminal onde o servidor está rodando
npm start
# ou
node dist/server.js
```

---

## 💡 Dica: Teste em Desenvolvimento

Se estiver em desenvolvimento, a mensagem de erro agora mostra mais detalhes:

```json
{
  "success": false,
  "message": "Erro: ...",
  "error": "Detalhes do erro aqui"
}
```

Use isso para identificar o problema exato.

---

## ✅ Após Corrigir

1. **Teste novamente** a geração do link
2. **Verifique os logs** para confirmar sucesso
3. **Teste o link gerado** acessando-o no navegador

Se ainda tiver problemas, compartilhe:
- Mensagem de erro completa
- Logs do servidor
- Status das variáveis de ambiente (sem mostrar valores sensíveis)

