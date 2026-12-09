import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import { verifyToken } from "../utils/jwt";
import ActiveSession from "../models/ActiveSession";

// Instância global do Socket.io
let io: Server | null = null;

// Mapas para rastrear conexões
const userSockets = new Map<string, Set<string>>(); // userId -> Set<socketId>
const socketUsers = new Map<string, string>(); // socketId -> userId
const conversationRooms = new Map<string, Set<string>>(); // conversationId -> Set<socketId>

/**
 * Inicializa o servidor Socket.io
 */
export const initializeSocketServer = (httpServer: HttpServer, corsOrigins: string[]): Server => {
  io = new Server(httpServer, {
    cors: {
      origin: corsOrigins,
      methods: ["GET", "POST"],
      credentials: true,
    },
    path: "/socket.io",
    transports: ["websocket", "polling"],
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  io.on("connection", async (socket: Socket) => {
    console.log(`🔌 Socket conectado: ${socket.id}`);

    // Autenticação via token JWT
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    const patientToken = socket.handshake.auth?.patientToken || socket.handshake.query?.patientToken;

    let userId: string | null = null;
    let userType: "professional" | "patient" = "patient";

    // Autenticação para profissionais (JWT)
    if (token && typeof token === "string") {
      try {
        const decoded = verifyToken(token);
        userId = decoded.userId;
        userType = "professional";

        // Verificar sessão ativa
        const activeSession = await ActiveSession.findOne({
          userId,
          token,
          isActive: true,
        });

        if (!activeSession) {
          console.log(`❌ Sessão inválida para socket ${socket.id}`);
          socket.disconnect();
          return;
        }

        // Atualizar última atividade
        await ActiveSession.updateOne(
          { userId, isActive: true },
          { $set: { lastActivity: new Date() } }
        );
      } catch (error) {
        console.log(`❌ Token inválido para socket ${socket.id}`);
        socket.disconnect();
        return;
      }
    }
    // Autenticação para pacientes (token de acesso ao chat)
    else if (patientToken && typeof patientToken === "string") {
      // Pacientes usam o token de acesso ao chat como identificador
      userId = `patient:${patientToken}`;
      userType = "patient";
    }

    if (!userId) {
      console.log(`❌ Socket ${socket.id} sem autenticação válida`);
      socket.disconnect();
      return;
    }

    // Registrar socket
    if (!userSockets.has(userId)) {
      userSockets.set(userId, new Set());
    }
    userSockets.get(userId)!.add(socket.id);
    socketUsers.set(socket.id, userId);

    console.log(`✅ Socket ${socket.id} autenticado como ${userType}: ${userId}`);

    // Evento: Entrar em uma sala de conversa
    socket.on("join:conversation", (conversationId: string) => {
      socket.join(`conversation:${conversationId}`);
      
      if (!conversationRooms.has(conversationId)) {
        conversationRooms.set(conversationId, new Set());
      }
      conversationRooms.get(conversationId)!.add(socket.id);
      
      console.log(`📥 Socket ${socket.id} entrou na conversa ${conversationId}`);
      
      // Notificar outros na sala que usuário está online
      socket.to(`conversation:${conversationId}`).emit("user:online", {
        userId,
        userType,
        conversationId,
      });
    });

    // Evento: Sair de uma sala de conversa
    socket.on("leave:conversation", (conversationId: string) => {
      socket.leave(`conversation:${conversationId}`);
      conversationRooms.get(conversationId)?.delete(socket.id);
      
      console.log(`📤 Socket ${socket.id} saiu da conversa ${conversationId}`);
      
      // Notificar outros na sala que usuário saiu
      socket.to(`conversation:${conversationId}`).emit("user:offline", {
        userId,
        userType,
        conversationId,
      });
    });

    // Evento: Usuário está digitando
    socket.on("typing:start", (conversationId: string) => {
      socket.to(`conversation:${conversationId}`).emit("typing:start", {
        userId,
        userType,
        conversationId,
      });
    });

    // Evento: Usuário parou de digitar
    socket.on("typing:stop", (conversationId: string) => {
      socket.to(`conversation:${conversationId}`).emit("typing:stop", {
        userId,
        userType,
        conversationId,
      });
    });

    // Evento: Mensagens lidas
    socket.on("messages:read", (conversationId: string) => {
      socket.to(`conversation:${conversationId}`).emit("messages:read", {
        userId,
        userType,
        conversationId,
      });
    });

    // Desconexão
    socket.on("disconnect", () => {
      console.log(`🔌 Socket desconectado: ${socket.id}`);
      
      const disconnectedUserId = socketUsers.get(socket.id);
      if (disconnectedUserId) {
        userSockets.get(disconnectedUserId)?.delete(socket.id);
        if (userSockets.get(disconnectedUserId)?.size === 0) {
          userSockets.delete(disconnectedUserId);
        }
      }
      socketUsers.delete(socket.id);
      
      // Remover de todas as salas de conversa
      for (const [convId, sockets] of conversationRooms.entries()) {
        if (sockets.has(socket.id)) {
          sockets.delete(socket.id);
          // Notificar outros na sala
          socket.to(`conversation:${convId}`).emit("user:offline", {
            userId,
            conversationId: convId,
          });
        }
      }
    });
  });

  console.log("🔌 Socket.io inicializado com sucesso");
  return io;
};

/**
 * Emite evento de nova mensagem para uma conversa
 */
export const emitNewMessage = (conversationId: string, message: any) => {
  if (!io) return;
  
  io.to(`conversation:${conversationId}`).emit("message:new", {
    conversationId,
    message,
  });
  
  console.log(`📨 Mensagem emitida para conversa ${conversationId}`);
};

/**
 * Emite evento de conversa atualizada
 */
export const emitConversationUpdate = (conversationId: string, conversation: any) => {
  if (!io) return;
  
  io.to(`conversation:${conversationId}`).emit("conversation:updated", {
    conversationId,
    conversation,
  });
};

/**
 * Emite evento para um usuário específico
 */
export const emitToUser = (userId: string, event: string, data: any) => {
  if (!io) return;
  
  const sockets = userSockets.get(userId);
  if (sockets) {
    for (const socketId of sockets) {
      io.to(socketId).emit(event, data);
    }
  }
};

/**
 * Emite evento de mensagem deletada para uma conversa
 */
export const emitMessageDeleted = (conversationId: string, messageId: string) => {
  if (!io) return;
  
  io.to(`conversation:${conversationId}`).emit("message:deleted", {
    conversationId,
    messageId,
  });
  
  console.log(`🗑️ Evento de mensagem deletada emitido para conversa ${conversationId}`);
};

/**
 * Verifica se um usuário está online
 */
export const isUserOnline = (userId: string): boolean => {
  return userSockets.has(userId) && userSockets.get(userId)!.size > 0;
};

/**
 * Obtém instância do Socket.io
 */
export const getIO = (): Server | null => io;

export default {
  initializeSocketServer,
  emitNewMessage,
  emitConversationUpdate,
  emitToUser,
  isUserOnline,
  getIO,
};

