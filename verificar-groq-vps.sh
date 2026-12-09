#!/bin/bash

echo "🔍 Verificando configuração do Groq na VPS..."
echo ""

# 1. Verificar se está no diretório correto
if [ ! -f "package.json" ]; then
    echo "❌ Erro: Execute este script no diretório do backend (psicologia_BACK2025)"
    exit 1
fi

# 2. Verificar código atualizado
echo "1️⃣ Verificando se o código foi atualizado..."
if grep -q "modelsToTry" src/services/aiProvider.ts; then
    echo "✅ Código com fallback automático encontrado"
else
    echo "❌ Código não atualizado! Faça: git pull"
    exit 1
fi

# 3. Verificar build
echo ""
echo "2️⃣ Verificando build..."
if [ -d "dist" ] && [ -f "dist/server.js" ]; then
    echo "✅ Build encontrado (dist/server.js existe)"
    BUILD_NEEDED=false
else
    echo "⚠️  Build não encontrado, será necessário fazer build"
    BUILD_NEEDED=true
fi

# 4. Verificar variáveis de ambiente
echo ""
echo "3️⃣ Verificando variáveis de ambiente..."
if [ -f ".env" ]; then
    if grep -q "GROQ_API_KEY" .env; then
        GROQ_KEY=$(grep "GROQ_API_KEY" .env | cut -d '=' -f2)
        if [ -n "$GROQ_KEY" ] && [ "$GROQ_KEY" != "" ]; then
            echo "✅ GROQ_API_KEY configurada"
        else
            echo "❌ GROQ_API_KEY está vazia no .env"
        fi
    else
        echo "❌ GROQ_API_KEY não encontrada no .env"
    fi
    
    if grep -q "GROQ_MODEL" .env; then
        GROQ_MODEL=$(grep "GROQ_MODEL" .env | cut -d '=' -f2)
        echo "⚠️  GROQ_MODEL configurado: $GROQ_MODEL"
        echo "   Recomendação: Remover ou atualizar se for modelo descontinuado"
    else
        echo "✅ GROQ_MODEL não configurado (usará fallback automático)"
    fi
else
    echo "❌ Arquivo .env não encontrado"
fi

# 5. Verificar se servidor está rodando
echo ""
echo "4️⃣ Verificando servidor..."
if command -v pm2 &> /dev/null; then
    if pm2 list | grep -q "online"; then
        echo "✅ PM2 está rodando"
        echo "   Para reiniciar: pm2 restart all"
    else
        echo "⚠️  PM2 não está rodando ou nenhum processo online"
    fi
else
    echo "⚠️  PM2 não encontrado (pode estar usando outro gerenciador)"
fi

# 6. Resumo e próximos passos
echo ""
echo "📋 Próximos passos:"
echo ""
if [ "$BUILD_NEEDED" = true ]; then
    echo "1. Fazer build: npm run build"
fi
echo "2. Reiniciar servidor: pm2 restart all (ou seu método de reiniciar)"
echo "3. Verificar logs: pm2 logs --lines 50"
echo ""
echo "✅ Verificação concluída!"

