# ✅ Comandos Corretos para VPS

## 🔧 Verificar Erros de TypeScript

```bash
# Usar npx (com 'n') ou caminho completo
npx tsc --noEmit --skipLibCheck

# OU usar o caminho completo do TypeScript
node ./node_modules/typescript/bin/tsc --noEmit --skipLibCheck
```

## 🔨 Fazer Build

```bash
# Build completo
npm run build

# OU manualmente passo a passo
npm run clean
node ./node_modules/typescript/bin/tsc --skipLibCheck
npm run copy-js
```

## 📋 Verificar se Build Funcionou

```bash
# Verificar se dist/server.js existe
ls -la dist/server.js

# Ver estrutura do dist
ls -la dist/ | head -20
```

## 🔄 Reiniciar PM2

```bash
# Reiniciar
pm2 restart psi-sistema-backend

# Ver status
pm2 status

# Ver logs
pm2 logs psi-sistema-backend --lines 50
```

## 🚨 Se dist/server.js não existir

```bash
# 1. Limpar tudo
npm run clean
rm -rf dist .tsbuildinfo

# 2. Verificar erros (usar npx ou caminho completo)
node ./node_modules/typescript/bin/tsc --noEmit --skipLibCheck

# 3. Se não houver erros, fazer build
npm run build

# 4. Verificar se foi criado
ls -la dist/server.js

# 5. Se existir, reiniciar
pm2 restart psi-sistema-backend
```

## 🔍 Diagnosticar Erro no PM2 (status: errored)

```bash
# 1. Ver logs detalhados do erro
pm2 logs psi-sistema-backend --lines 100 --nostream

# 2. Verificar se o arquivo dist/server.js existe
ls -la dist/server.js

# 3. Se não existir, fazer build novamente
npm run build

# 4. Verificar erros de TypeScript antes do build
node ./node_modules/typescript/bin/tsc --noEmit --skipLibCheck

# 5. Se build funcionou, parar e iniciar novamente (não apenas restart)
pm2 stop psi-sistema-backend
pm2 start dist/server.js --name psi-sistema-backend
pm2 save

# 6. Verificar status
pm2 status
pm2 logs psi-sistema-backend --lines 20
```

