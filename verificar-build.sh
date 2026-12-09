#!/bin/bash

echo "🔍 Verificando build do TypeScript..."
echo ""

# 1. Verificar se dist/server.js existe
echo "1️⃣ Verificando se dist/server.js existe:"
if [ -f "dist/server.js" ]; then
    echo "✅ dist/server.js existe"
    ls -lh dist/server.js
else
    echo "❌ dist/server.js NÃO existe!"
    echo ""
    echo "2️⃣ Tentando compilar apenas server.ts para ver erros:"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    npx tsc src/server.ts --outDir dist --skipLibCheck --module commonjs --target ES2020 --esModuleInterop 2>&1 | head -50
    echo ""
    echo "3️⃣ Verificando se há erros de TypeScript:"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    npx tsc --noEmit --skipLibCheck 2>&1 | head -50
fi

echo ""
echo "4️⃣ Verificando estrutura do dist:"
if [ -d "dist" ]; then
    echo "✅ Diretório dist existe"
    echo "   Arquivos em dist/:"
    ls -la dist/ | head -20
else
    echo "❌ Diretório dist não existe!"
fi

echo ""
echo "✅ Verificação concluída!"

