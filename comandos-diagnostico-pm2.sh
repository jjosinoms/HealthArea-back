#!/bin/bash

echo "🔍 Diagnosticando erro do PM2..."
echo ""

echo "1️⃣ Verificando logs de erro:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
pm2 logs psi-sistema-backend --lines 50 --err --nostream
echo ""

echo "2️⃣ Verificando se dist/server.js existe:"
if [ -f "dist/server.js" ]; then
    echo "✅ dist/server.js existe"
    ls -lh dist/server.js
else
    echo "❌ dist/server.js NÃO existe!"
    echo "   Execute: npm run build"
fi
echo ""

echo "3️⃣ Verificando variáveis de ambiente críticas:"
if [ -f ".env" ]; then
    echo "✅ .env existe"
    if grep -q "MONGODB_URI" .env; then
        echo "✅ MONGODB_URI configurada"
    else
        echo "❌ MONGODB_URI não encontrada"
    fi
    if grep -q "JWT_SECRET" .env; then
        echo "✅ JWT_SECRET configurada"
    else
        echo "❌ JWT_SECRET não encontrada"
    fi
    if grep -q "GROQ_API_KEY" .env; then
        echo "✅ GROQ_API_KEY configurada"
    else
        echo "⚠️  GROQ_API_KEY não encontrada (opcional)"
    fi
else
    echo "❌ Arquivo .env não encontrado!"
fi
echo ""

echo "4️⃣ Tentando executar manualmente (últimas 20 linhas):"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if [ -f "dist/server.js" ]; then
    timeout 5 node dist/server.js 2>&1 | tail -20 || echo "Erro ao executar (timeout ou crash)"
else
    echo "❌ dist/server.js não existe, não é possível testar"
fi
echo ""

echo "✅ Diagnóstico concluído!"
echo ""
echo "📋 Próximos passos:"
echo "   1. Se dist/server.js não existe: npm run build"
echo "   2. Se houver erros nos logs: corrigir e reiniciar"
echo "   3. Reiniciar: pm2 restart psi-sistema-backend"
echo "   4. Ver logs em tempo real: pm2 logs psi-sistema-backend"

