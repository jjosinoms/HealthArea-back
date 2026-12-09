import mongoose from "mongoose"

let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 5;

// Função para aguardar até que o banco esteja realmente conectado
export const waitForConnection = async (maxWaitTime: number = 30000): Promise<boolean> => {
  const startTime = Date.now();
  
  while (Date.now() - startTime < maxWaitTime) {
    const state = mongoose.connection.readyState;
    
    if (state === 1) { // Conectado
      console.log("✅ Database connection confirmed");
      return true;
    }
    
    if (state === 0) { // Desconectado - tentar reconectar
      console.log("🔄 Database disconnected, attempting reconnection...");
      try {
        await connectDB();
      } catch (error) {
        console.error("❌ Reconnection failed:", error);
      }
    }
    
    if (state === 2) { // Conectando - aguardar
      console.log("⏳ Database connecting, waiting...");
    }
    
    // Aguardar 1 segundo antes da próxima verificação
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  console.error("❌ Database connection timeout after", maxWaitTime, "ms");
  return false;
};

export const connectDB = async (): Promise<void> => {
  try {
    console.log('🔍 [DB-DEBUG] process.env.MONGODB_URI:', process.env.MONGODB_URI);
    // Se já está conectado, não precisa conectar novamente
    if (mongoose.connection.readyState === 1) {
      console.log("✅ MongoDB já conectado")
      return
    }

    // Configurações otimizadas para servidor 2GB RAM + 1 CPU
    // Pool de conexões: 8 em produção (ideal para 12-15 usuários simultâneos)
    // Balanceado entre performance e consumo de memória
    const mongoOptions = {
      maxPoolSize: process.env.NODE_ENV === 'production' ? 8 : 3, // Otimizado para 2GB RAM
      minPoolSize: process.env.NODE_ENV === 'production' ? 1 : 1,  // 1 conexão mínima para economizar RAM
      serverSelectionTimeoutMS: 6000, // 6 segundos (reduzido para 1 CPU)
      socketTimeoutMS: 10000, // 10 segundos (reduzido - libera recursos mais rápido)
      connectTimeoutMS: 6000, // 6 segundos para conectar
      bufferCommands: false,
      retryWrites: true,
      family: 4,
      maxIdleTimeMS: 15000, // 15s - otimizado para economizar RAM
      heartbeatFrequencyMS: 20000 // 20s - menos frequente para economizar CPU
    }

    console.log("🔄 Conectando ao MongoDB...")
    try {
      await mongoose.connect(process.env.MONGODB_URI as string, mongoOptions)
      console.log(`✅ MongoDB conectado - Pool: ${mongoOptions.maxPoolSize} conexões`)
    } catch (err) {
      console.error('❌ [DB-DEBUG] Erro ao conectar no MongoDB:', err);
      throw err;
    }
    
    reconnectAttempts = 0;

    // Handle connection events
    mongoose.connection.on("error", (err) => {
      console.error("❌ Erro na conexão MongoDB:", err.message)
    })

    mongoose.connection.on("disconnected", () => {
      console.log("⚠️ MongoDB desconectado")
      
      // Tentar reconectar automaticamente
      if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
        reconnectAttempts++;
        console.log(`🔄 Tentativa de reconexão ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS} em 5 segundos...`)
        setTimeout(() => {
          connectDB().catch(err => {
            console.error("❌ Falha na reconexão:", err.message)
          })
        }, 5000)
      } else {
        console.error("❌ Máximo de tentativas de reconexão atingido")
      }
    })

    mongoose.connection.on("reconnected", () => {
      console.log("🔄 MongoDB reconectado")
    })

    // Graceful shutdown
    process.on("SIGINT", async () => {
      await mongoose.connection.close()
      console.log("🔌 Conexão MongoDB fechada devido ao encerramento da aplicação")
      process.exit(0)
    })
  } catch (error) {
    console.error("❌ Erro ao conectar com MongoDB:", error)
    process.exit(1)
  }
}
