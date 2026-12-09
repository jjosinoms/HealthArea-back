import dotenv from "dotenv"
import { connectDB } from "../config/database"
import User from "../models/User"

// Carregar variáveis de ambiente
dotenv.config()

const createDemoUser = async () => {
  try {
    // Conectar ao banco
    await connectDB()

    // Verificar se usuário demo já existe
  const existingDemo = await User.findOne({ email: "demo@healtharea.com" })
    
    if (existingDemo) {
      console.log("✅ Usuário demo já existe!")
      console.log(`Nome: ${existingDemo.name}`)
      console.log(`Email: ${existingDemo.email}`)
      process.exit(0)
    }

    // Criar usuário demo
    console.log("🎭 Criando usuário demo...")
    const now = new Date();
    const demoUser = await User.create({
      name: "Usuário Demo",
  email: "demo@healtharea.com",
      password: process.env.SEED_USER_PASSWORD || "troque-esta-senha",
      role: "psychologist",
  crp: "06/99999",
      specialization: "Psicologia Clínica",
      isActive: true,
      profile: {
  crp: "06/99999",
        phone: "(11) 99999-9999",
        specialties: ["Psicologia Clínica", "Terapia Cognitivo-Comportamental"]
      },
      lgpdConsent: {
        dataProcessingConsent: true,
        marketingConsent: false,
        improvementConsent: false,
        consentDate: now,
        ipAddress: '127.0.0.1'
      }
    })

    console.log("✅ Usuário demo criado com sucesso!")
    console.log(`ID: ${demoUser._id}`)
    console.log(`Nome: ${demoUser.name}`)
    console.log(`Email: ${demoUser.email}`)
    console.log("Senha: definida em SEED_USER_PASSWORD")

    process.exit(0)
  } catch (error) {
    console.error("❌ Erro ao criar usuário demo:", error)
    process.exit(1)
  }
}

createDemoUser()
