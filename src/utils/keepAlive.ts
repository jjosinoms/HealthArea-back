import mongoose from 'mongoose';
import { connectDB } from '../config/database';

// Keep-alive system para evitar cold starts
class KeepAliveSystem {
  private intervalId: NodeJS.Timeout | null = null;
  private isRunning = false;

  // Ping periódico para manter a conexão aquecida
  async ping() {
    try {
      if (mongoose.connection.readyState !== 1) {
        console.log('🔄 [KEEP-ALIVE] Database disconnected, reconnecting...');
        await connectDB();
        return;
      }

      // Ping simples e rápido
      const start = Date.now();
      await mongoose.connection.db?.admin().ping();
      const time = Date.now() - start;
      
      console.log(`💓 [KEEP-ALIVE] Database ping successful (${time}ms)`);
    } catch (error) {
      console.error('❌ [KEEP-ALIVE] Ping failed:', error);
      try {
        await connectDB();
      } catch (reconnectError) {
        console.error('❌ [KEEP-ALIVE] Reconnection failed:', reconnectError);
      }
    }
  }

  // Iniciar keep-alive automático
  start() {
    if (this.isRunning) return;
    
    this.isRunning = true;
    console.log('🚀 [KEEP-ALIVE] Starting keep-alive system...');
    
    // Ping a cada 4 minutos (240s) - antes do timeout do MongoDB
    this.intervalId = setInterval(() => {
      this.ping();
    }, 4 * 60 * 1000);
  }

  // Parar keep-alive
  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    console.log('⏹️ [KEEP-ALIVE] Keep-alive system stopped');
  }
}

export const keepAlive = new KeepAliveSystem();

// Warm-up function para uso em endpoints
export const warmUpDatabase = async (maxWaitTime = 3000): Promise<boolean> => {
  const start = Date.now();
  
  try {
    // Se já está conectado, fazer ping rápido
    if (mongoose.connection.readyState === 1) {
      await Promise.race([
        mongoose.connection.db?.admin().ping(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Ping timeout')), 1000))
      ]);
      console.log(`✅ [WARM-UP] Database ready (${Date.now() - start}ms)`);
      return true;
    }
    
    // Se não está conectado, tentar conectar rapidamente
    console.log('🔄 [WARM-UP] Database not connected, warming up...');
    await Promise.race([
      connectDB(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Warm-up timeout')), maxWaitTime))
    ]);
    
    console.log(`✅ [WARM-UP] Database warmed up (${Date.now() - start}ms)`);
    return true;
  } catch (error) {
    console.error(`❌ [WARM-UP] Failed after ${Date.now() - start}ms:`, error);
    return false;
  }
};
