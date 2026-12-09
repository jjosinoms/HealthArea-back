import { execSync } from "child_process"

console.log("🔧 Instalando dependências do backend...")

try {
  // Install dependencies
  execSync("npm install", { stdio: "inherit" })

  console.log("✅ Dependências instaladas com sucesso!")
  console.log("\n📋 Próximos passos:")
  console.log("1. Execute: npm run seed (para popular o banco)")
  console.log("2. Execute: npm run dev (para iniciar o servidor)")
} catch (error) {
  console.error("❌ Erro ao instalar dependências:", error)
  process.exit(1)
}
