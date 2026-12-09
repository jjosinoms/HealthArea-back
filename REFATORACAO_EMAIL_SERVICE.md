# 🔄 Refatoração - Unificação do Serviço de Email

## ✅ Mudança Realizada

Unificamos todos os emails em **um único serviço** (`src/utils/emailService.js`) ao invés de criar um serviço separado.

---

## 📁 Estrutura Unificada

### Arquivo: `src/utils/emailService.js`

**Funções disponíveis:**
1. ✅ `enviarLembrete()` - Email de lembretes de sessão (já existia)
2. ✅ `enviarEmailCadastro()` - Email de cadastro (novo)
3. ✅ `enviarEmailPagamentoAprovado()` - Email de pagamento (novo)

---

## 🔧 Configuração

### Transporter Unificado

```javascript
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER || 'lembretes.healtharea@gmail.com',
    pass: process.env.EMAIL_PASS || ''
  }
});
```

**Vantagens:**
- ✅ Usa variáveis de ambiente
- ✅ Mesmo transporter para todos os emails
- ✅ Configuração centralizada
- ✅ Fallback para email padrão

---

## 📝 Uso nos Controllers

### 1. Email de Cadastro

**Arquivo:** `src/controllers/authController.ts`

```typescript
const { enviarEmailCadastro } = require('../utils/emailService');

await enviarEmailCadastro({
  name: newUser.name,
  email: newUser.email,
  password: password,
  loginUrl,
  paymentUrl: pagamento.init_point
});
```

### 2. Email de Pagamento Aprovado

**Arquivo:** `src/controllers/publicController.ts`

```typescript
const { enviarEmailPagamentoAprovado } = require('../utils/emailService');

await enviarEmailPagamentoAprovado({
  name: user.name,
  email: user.email,
  loginUrl,
  paymentAmount: user.paymentAmount || 79.90,
  paymentMethod: user.paymentMethod
});
```

### 3. Email de Lembrete (já existia)

**Arquivo:** `src/controllers/sessionController.ts`

```typescript
const { enviarLembrete } = require('../utils/emailService');

await enviarLembrete({
  nome: paciente.name,
  email: paciente.email,
  data,
  hora,
  psicologo: psicologo.name,
  linkVideo
});
```

---

## ✅ Vantagens da Unificação

1. **Consistência:**
   - ✅ Mesmo padrão de código
   - ✅ Mesma configuração
   - ✅ Mesmo tratamento de erros

2. **Manutenibilidade:**
   - ✅ Um único arquivo para gerenciar
   - ✅ Fácil de atualizar configurações
   - ✅ Código mais organizado

3. **Reutilização:**
   - ✅ Não duplica código
   - ✅ Usa o mesmo transporter
   - ✅ Mesmas variáveis de ambiente

---

## 📋 Arquivos Modificados

1. ✅ `src/utils/emailService.js` - Adicionadas funções de cadastro e pagamento
2. ✅ `src/controllers/authController.ts` - Usa `enviarEmailCadastro`
3. ✅ `src/controllers/publicController.ts` - Usa `enviarEmailPagamentoAprovado`

---

## 🗑️ Arquivo Removido (Opcional)

O arquivo `src/services/credentialsEmailService.ts` pode ser removido se não for mais usado em outros lugares.

**Verificar antes de remover:**
- Buscar referências: `grep -r "credentialsEmailService" src/`
- Se não houver outras referências, pode deletar

---

## ✅ Status

- ✅ Serviço unificado
- ✅ Controllers atualizados
- ✅ Configuração centralizada
- ✅ Pronto para uso

---

**Refatoração concluída!** 🚀

