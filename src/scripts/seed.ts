import dotenv from "dotenv"
import { connectDB } from "../config/database"
import User from "../models/User"
import Patient from "../models/Patient"
import Session from "../models/Session"
import MedicalRecord from "../models/MedicalRecord"

// Carregar variáveis de ambiente
dotenv.config()

const seedData = async () => {
  try {
    // Conectar ao banco
    await connectDB()

    // Limpar dados existentes
    console.log("🗑️ Limpando dados existentes...")
    await Promise.all([
      User.deleteMany({}),
      Patient.deleteMany({}),
      Session.deleteMany({}),
      MedicalRecord.deleteMany({}),
    ])

    // Criar usuário administrador
    console.log("👤 Criando usuário administrador...")
    const now = new Date();
    const admin = await User.create({
      name: "Administrador",
      email: "admin@psicoclinica.com",
      password: process.env.SEED_USER_PASSWORD || "troque-esta-senha",
      role: "admin",
      lgpdConsent: {
        dataProcessingConsent: true,
        marketingConsent: false,
        improvementConsent: false,
        consentDate: now,
        ipAddress: '127.0.0.1'
      }
    })

    // Criar psicólogos
    console.log("👨‍⚕️ Criando psicólogos...")
    const psychologist1 = await User.create({
      name: "Dra. Ana Silva",
      email: "ana@psicoclinica.com",
      password: process.env.SEED_USER_PASSWORD || "troque-esta-senha",
      role: "psychologist",
  crp: "06/12345",
      specialization: "Terapia Cognitivo-Comportamental",
      lgpdConsent: {
        dataProcessingConsent: true,
        marketingConsent: false,
        improvementConsent: false,
        consentDate: now,
        ipAddress: '127.0.0.1'
      }
    })

    const psychologist2 = await User.create({
      name: "Dr. Carlos Santos",
      email: "carlos@psicoclinica.com",
      password: process.env.SEED_USER_PASSWORD || "troque-esta-senha",
      role: "psychologist",
  crp: "06/78901",
      specialization: "Psicanálise",
      lgpdConsent: {
        dataProcessingConsent: true,
        marketingConsent: false,
        improvementConsent: false,
        consentDate: now,
        ipAddress: '127.0.0.1'
      }
    })

    // Criar usuário demo
    console.log("🎭 Criando usuário demo...")
    const demoUser = await User.create({
      name: "Usuário Demo",
  email: "demo@healtharea.com",
      password: process.env.SEED_USER_PASSWORD || "troque-esta-senha",
      role: "psychologist",
  crp: "06/99999",
      specialization: "Psicologia Clínica",
      lgpdConsent: {
        dataProcessingConsent: true,
        marketingConsent: false,
        improvementConsent: false,
        consentDate: now,
        ipAddress: '127.0.0.1'
      }
    })

    // Criar pacientes
    console.log("🏥 Criando pacientes...")
    const patient1 = await Patient.create({
      name: "Maria Silva",
      email: "maria@email.com",
      phone: "(11) 99999-9999",
      birthDate: new Date("1985-03-15"),
      address: "Rua das Flores, 123 - São Paulo/SP",
      emergencyContact: "João Silva - (11) 88888-8888",
      status: "active",
      psychologistId: psychologist1._id,
      notes: "Paciente colaborativa, pontual",
    })

    const patient2 = await Patient.create({
      name: "Pedro Santos",
      email: "pedro@email.com",
      phone: "(11) 77777-7777",
      birthDate: new Date("1990-07-22"),
      address: "Av. Paulista, 456 - São Paulo/SP",
      emergencyContact: "Ana Santos - (11) 66666-6666",
      status: "active",
      psychologistId: psychologist1._id,
      notes: "Primeira consulta marcada",
    })

    const patient3 = await Patient.create({
      name: "Julia Costa",
      email: "julia@email.com",
      phone: "(11) 55555-5555",
      birthDate: new Date("1992-12-10"),
      address: "Rua Augusta, 789 - São Paulo/SP",
      emergencyContact: "Roberto Costa - (11) 44444-4444",
      status: "active",
      psychologistId: psychologist2._id,
      notes: "Paciente ansiosa, necessita acompanhamento",
    })

    // Paciente extra para Dr. Carlos Santos
    const patient4 = await Patient.create({
      name: "Lucas Pereira",
      email: "lucas@email.com",
      phone: "(11) 33333-3333",
      birthDate: new Date("1995-05-20"),
      address: "Rua Bela Vista, 321 - São Paulo/SP",
      emergencyContact: "Marina Pereira - (11) 22222-2222",
      status: "active",
      psychologistId: psychologist2._id,
      notes: "Paciente novo, primeira consulta marcada",
    })

    // Criar sessões
    console.log("📅 Criando sessões...")
    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)
    const nextWeek = new Date(today)
    nextWeek.setDate(nextWeek.getDate() + 7)

    const session1 = await Session.create({
      patientId: patient1._id,
      psychologistId: psychologist1._id,
      date: today,
      time: "14:00",
      duration: 50,
      status: "completed",
      value: 150,
      notes: "Sessão produtiva, paciente demonstrou progresso",
      paymentStatus: "paid",
    })

    const session2 = await Session.create({
      patientId: patient2._id,
      psychologistId: psychologist1._id,
      date: tomorrow,
      time: "15:00",
      duration: 50,
      status: "scheduled",
      value: 150,
      notes: "",
      paymentStatus: "pending",
    })

    const session3 = await Session.create({
      patientId: patient1._id,
      psychologistId: psychologist1._id,
      date: nextWeek,
      time: "14:00",
      duration: 50,
      status: "scheduled",
      value: 150,
      notes: "",
      paymentStatus: "pending",
    })

    const session4 = await Session.create({
      patientId: patient3._id,
      psychologistId: psychologist2._id,
      date: today,
      time: "16:00",
      duration: 50,
      status: "completed",
      value: 180,
      notes: "Primeira sessão, estabelecimento de rapport",
      paymentStatus: "paid",
    })

    // Sessões para Dr. Carlos Santos
    const session5 = await Session.create({
      patientId: patient3._id,
      psychologistId: psychologist2._id,
      date: tomorrow,
      time: "10:00",
      duration: 50,
      status: "scheduled",
      value: 180,
      notes: "Sessão agendada para acompanhamento semanal",
      paymentStatus: "pending",
    })

    const session6 = await Session.create({
      patientId: patient4._id,
      psychologistId: psychologist2._id,
      date: nextWeek,
      time: "11:00",
      duration: 50,
      status: "scheduled",
      value: 180,
      notes: "Primeira sessão de avaliação",
      paymentStatus: "pending",
    })

    // Criar prontuários
    console.log("📋 Criando prontuários...")
    await MedicalRecord.create({
      patientId: patient1._id,
      psychologistId: psychologist1._id,
      sessionId: session1._id,
      date: today,
      sessionNotes:
        "Paciente relatou melhora significativa nos sintomas de ansiedade. Demonstrou maior capacidade de enfrentamento das situações estressantes.",
      evolution: "Evolução positiva no tratamento. Paciente mais confiante e com melhor autoestima.",
      diagnosis: "F41.1 - Transtorno de ansiedade generalizada (CID-10)",
      treatmentPlan:
        "Continuar com terapia cognitivo-comportamental, exercícios de relaxamento e técnicas de mindfulness.",
      observations: "Paciente motivada para o tratamento, boa aderência às técnicas propostas.",
    })

    await MedicalRecord.create({
      patientId: patient3._id,
      psychologistId: psychologist2._id,
      sessionId: session4._id,
      date: yesterday, // sempre no passado
      sessionNotes:
        "Primeira sessão de avaliação. Paciente apresentou sintomas de ansiedade social e dificuldades de relacionamento.",
      evolution: "Primeira sessão - estabelecimento de vínculo terapêutico",
      diagnosis: "F40.1 - Fobia social (CID-10)",
      treatmentPlan: "Psicoterapia psicanalítica, trabalho com questões de autoestima e habilidades sociais.",
      observations: "Paciente colaborativa, demonstrou insight sobre suas dificuldades.",
    })

    // Prontuário extra para Dr. Carlos Santos
    await MedicalRecord.create({
      patientId: patient4._id,
      psychologistId: psychologist2._id,
      sessionId: session6._id,
      date: today, // nunca no futuro
      sessionNotes:
        "Primeira sessão de avaliação. Paciente relatou dificuldades de adaptação no trabalho.",
      evolution: "Paciente apresentou boa abertura para o processo terapêutico.",
      diagnosis: "Z73.0 - Estado de estresse",
      treatmentPlan: "Acompanhamento semanal, técnicas de enfrentamento de estresse.",
      observations: "Paciente motivado a buscar mudanças.",
    })

    console.log("✅ Dados de exemplo criados com sucesso!")
    console.log("\n📊 Resumo:")
    console.log(`- 1 Administrador: admin@psicoclinica.com`)
    console.log(`- 2 Psicólogos: ana@psicoclinica.com, carlos@psicoclinica.com`)
    console.log(`- 3 Pacientes`)
    console.log(`- 4 Sessões`)
    console.log(`- 2 Prontuários`)
    console.log("\n🔑 Senha dos usuarios de teste definida em SEED_USER_PASSWORD")

    process.exit(0)
  } catch (error) {
    console.error("❌ Erro ao criar dados de exemplo:", error)
    process.exit(1)
  }
}

// Executar seed
seedData()
