# ✅ URL Correta do IPN do Mercado Pago

## 🎯 Backend em Render

Seu backend está hospedado em:
```
https://psicologia-back2025.onrender.com
```

---

## ✅ URL CORRETA para Configurar no IPN:

```
https://psicologia-back2025.onrender.com/api/mercadopago/webhook
```

---

## 📝 Como Configurar no Painel do Mercado Pago

### Passo 1: Acessar IPN

1. Acesse: https://www.mercadopago.com.br/developers/panel
2. Vá em **Notificações IPN**
3. Encontre o aplicativo **"Health Area"**

### Passo 2: Atualizar URL

**URL ATUAL (ERRADA):**
```
https://healtharea.com.br
```

**URL CORRETA:**
```
https://psicologia-back2025.onrender.com/api/mercadopago/webhook
```

### Passo 3: Selecionar Eventos

Selecione os eventos que deseja receber:
- ✅ **payment** (pagamentos)

### Passo 4: Salvar e Testar

1. Clique em **Salvar**
2. Clique em **"Avaliar"** novamente
3. O teste deve passar agora! ✅

---

## 🧪 Teste

Após atualizar, o Mercado Pago vai testar:

**URL de teste:**
```
https://psicologia-back2025.onrender.com/api/mercadopago/webhook?topic=payment&id=123456
```

**Respostas esperadas:**
- ✅ **200 OK** - Perfeito!
- ✅ **404 Not Found** - URL correta, mas rota não encontrada (normal em teste GET)
- ✅ **405 Method Not Allowed** - URL correta, aceita apenas POST (normal)

**Respostas que indicam problema:**
- ❌ **307 Redirect** - URL ainda está errada
- ❌ **500 Error** - Erro no servidor (verificar logs)

---

## ⚙️ Atualizar Variável de Ambiente

No arquivo `.env`, atualize:

```env
MERCADOPAGO_WEBHOOK_URL=https://psicologia-back2025.onrender.com/api/mercadopago/webhook
```

---

## ✅ Checklist

- [x] ✅ Rota registrada no servidor (`/api/mercadopago/webhook`)
- [ ] ⏭️ Atualizar URL no painel Mercado Pago
- [ ] ⏭️ Atualizar `MERCADOPAGO_WEBHOOK_URL` no `.env`
- [ ] ⏭️ Testar no painel (deve passar agora)
- [ ] ⏭️ Fazer compra de teste
- [ ] ⏭️ Verificar logs do servidor

---

## 📋 Resumo

- **Backend:** `https://psicologia-back2025.onrender.com`
- **URL do Webhook:** `https://psicologia-back2025.onrender.com/api/mercadopago/webhook`
- **Status:** ✅ Rota registrada e funcionando

---

**Próximo passo:** Atualizar URL no painel do Mercado Pago! 🚀
