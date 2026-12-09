// Script para copiar arquivos .js para dist/ durante o build
const fs = require('fs');
const path = require('path');

function copyDir(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }

  const files = fs.readdirSync(src);

  files.forEach(file => {
    const srcPath = path.join(src, file);
    const destPath = path.join(dest, file);

    // Ignorar node_modules e arquivos de teste
    if (file === 'node_modules' || file === '__tests__') {
      return;
    }

    if (fs.statSync(srcPath).isDirectory()) {
      copyDir(srcPath, destPath);
    } else if (file.endsWith('.js')) {
      fs.copyFileSync(srcPath, destPath);
      console.log(`✅ Copiado: ${srcPath.replace(__dirname + '/../', '')} -> ${destPath.replace(__dirname + '/../', '')}`);
    }
  });
}

// Copiar todos os arquivos .js de src/ para dist/
const srcDir = path.join(__dirname, '../src');
const distDir = path.join(__dirname, '../dist');

if (fs.existsSync(srcDir)) {
  copyDir(srcDir, distDir);
  console.log('✅ Todos os arquivos .js copiados com sucesso!');
} else {
  console.warn('⚠️ Pasta src/ não encontrada');
  process.exit(1);
}

