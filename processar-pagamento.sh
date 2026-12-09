#!/bin/bash
# Script Bash para processar pagamento manualmente
# Uso: ./processar-pagamento.sh 132406854756

PAYMENT_ID=$1

if [ -z "$PAYMENT_ID" ]; then
    echo "❌ Erro: ID do pagamento é obrigatório"
    echo "Uso: ./processar-pagamento.sh <PAYMENT_ID>"
    exit 1
fi

echo "🔧 Processando pagamento: $PAYMENT_ID"
echo "📤 Enviando requisição..."

curl -X POST "https://psicologia-back2025.onrender.com/api/mercadopago/processar-pagamento" \
  -H "Content-Type: application/json" \
  -d "{\"paymentId\": \"$PAYMENT_ID\"}" \
  -w "\n\nStatus HTTP: %{http_code}\n"

echo ""
echo "✅ Concluído!"

