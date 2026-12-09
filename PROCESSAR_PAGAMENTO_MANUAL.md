# 🔧 Processar Pagamento Manualmente

Este guia explica como processar manualmente um pagamento aprovado no Mercado Pago quando o webhook não foi executado automaticamente.

## 📋 Situação

O pagamento foi aprovado no Mercado Pago, mas o webhook não processou automaticamente. Isso pode acontecer por:
- Webhook não foi chamado pelo Mercado Pago
- Webhook falhou ao processar
- Problemas de rede/conectividade

## ✅ Solução: Processar Manualmente

### Opção 1: Via API (Recomendado)

Use o endpoint criado para processar pagamentos manualmente:

```bash
curl -X POST https://psicologia-back2025.onrender.com/api/mercadopago/processar-pagamento \
  -H "Content-Type: application/json" \
  -d '{
    "paymentId": "132406854756"
  }'
```

**Substitua `132406854756` pelo ID do pagamento que você precisa processar.**

### Opção 2: Via Postman/Insomnia

1. **Método**: POST
2. **URL**: `https://psicologia-back2025.onrender.com/api/mercadopago/processar-pagamento`
3. **Headers**:
   ```
   Content-Type: application/json
   ```
4. **Body** (JSON):
   ```json
   {
     "paymentId": "132406854756"
   }
   ```

### Resposta Esperada

**Sucesso (200)**:
```json
{
  "success": true,
  "message": "Pagamento processado com sucesso",
  "data": {
    "user": {
      "id": "...",
      "email": "usuario@email.com",
      "name": "Nome do Usuário",
      "isActive": true,
      "subscriptionStatus": "active"
    },
    "payment": {
      "id": "132406854756",
      "status": "approved",
      "amount": 79.9
    }
  }
}
```

**Erro (400/500)**:
```json
{
  "success": false,
  "message": "Mensagem de erro específica"
}
```

## 🔍 Como Encontrar o ID do Pagamento

O ID do pagamento pode ser encontrado em:
1. **Email de confirmação do Mercado Pago** - mostra "N.º da transação"
2. **Painel do Mercado Pago** - na lista de pagamentos
3. **Notificação do Mercado Pago** - na tela de confirmação

## 📝 O que o Processamento Faz

Quando você processa um pagamento manualmente, o sistema:

1. ✅ Busca o pagamento no Mercado Pago
2. ✅ Verifica se o pagamento está aprovado
3. ✅ Identifica o usuário (por metadata, external_reference ou email)
4. ✅ Ativa a conta do usuário
5. ✅ Define assinatura como ativa por 1 mês
6. ✅ **Envia email de confirmação** com instruções de acesso

## 🚨 Resolver Pagamento Específico

Para o pagamento **132406854756** que já foi aprovado:

```bash
curl -X POST https://psicologia-back2025.onrender.com/api/mercadopago/processar-pagamento \
  -H "Content-Type: application/json" \
  -d '{"paymentId": "132406854756"}'
```

Isso vai:
- ✅ Ativar a conta do usuário
- ✅ Enviar email de boas-vindas com instruções de acesso

## 📧 Verificar Email Enviado

Após processar, verifique:
1. Caixa de entrada do email do usuário
2. Pasta de spam/lixo eletrônico
3. Se não chegou, o processamento pode ser repetido (não duplica ativação)

## 🔄 Melhorias Implementadas

O webhook agora:
- ✅ Suporta múltiplos formatos de notificação
- ✅ Busca usuário por metadata, external_reference ou email
- ✅ Processa pagamentos via Pix corretamente
- ✅ Reenvia email se necessário
- ✅ Evita duplicação de ativação

## 📞 Suporte

Se o processamento manual falhar, verifique:
1. Se o ID do pagamento está correto
2. Se o pagamento realmente foi aprovado no Mercado Pago
3. Se o usuário existe no sistema
4. Logs do servidor para mais detalhes

