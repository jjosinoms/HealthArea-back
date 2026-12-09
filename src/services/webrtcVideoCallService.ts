import { ExpressPeerServer } from 'peer';
import type { Express, Request } from 'express';
import crypto from 'crypto';

export interface WebRTCRoomData {
  roomId: string;
  psychologistPeerId: string;
  patientPeerId: string;
  token: string;
  expiresAt: Date;
  publicUrl: string;
}

export class WebRTCVideoCallService {
  private static readonly TOKEN_EXPIRY_HOURS = 24;
  private static rooms: Map<string, WebRTCRoomData> = new Map();
  private static connectedPeers: Map<string, { peerId: string; timestamp: Date }> = new Map();

  /**
   * Configura servidor PeerJS no Express
   */
  static setupPeerServer(app: Express, server: any) {
    try {
      // Criar o ExpressPeerServer
      // Quando montado com app.use('/peerjs', ...), NÃO especificar path nas opções
      // O ExpressPeerServer criará rotas relativas ao mount point
      const peerServer = ExpressPeerServer(server, {
        allow_discovery: true,
        proxied: process.env.NODE_ENV === 'production'
        // SSL é gerenciado pela plataforma (Render.com), não precisa ser configurado aqui
        // path não deve ser especificado quando usando app.use('/peerjs', ...)
        // Nota: pingInterval não é suportado pelo ExpressPeerServer, o keep-alive é gerenciado automaticamente
      });

      // Montar explicitamente em /peerjs
      // Isso faz com que todas as rotas do PeerJS sejam acessíveis em /peerjs/*
      app.use('/peerjs', peerServer);
      
      console.log('✅ Servidor PeerJS configurado em /peerjs');
      console.log('📡 PeerJS routes disponíveis: /peerjs/id, /peerjs/offer, /peerjs/candidate, etc.');
      console.log('🔧 Configurações: proxied=' + (process.env.NODE_ENV === 'production') + ', ssl=' + (process.env.NODE_ENV === 'production'));
      
      // Adicionar handler de debug para verificar se as rotas estão sendo criadas
      app.get('/peerjs/debug', (req, res) => {
        res.json({
          status: 'PeerJS server is running',
          path: '/peerjs',
          timestamp: new Date().toISOString(),
          proxied: process.env.NODE_ENV === 'production',
          ssl: process.env.NODE_ENV === 'production',
          note: 'Se você está vendo isso, o PeerJS está configurado corretamente'
        });
      });
    } catch (error) {
      console.error('❌ Erro ao configurar PeerJS:', error);
      throw error;
    }

    // Limpar salas expiradas a cada hora
    setInterval(() => {
      this.cleanExpiredRooms();
    }, 60 * 60 * 1000);
  }

  /**
   * Cria uma sala de videochamada
   */
  static createRoom(sessionId: string, psychologistName: string): WebRTCRoomData {
    // Gerar IDs únicos
    const timestamp = Date.now().toString(36);
    const randomPart = crypto.randomBytes(8).toString('hex');
    const roomId = `room-${sessionId}-${timestamp}-${randomPart}`;
    const psychologistPeerId = `psych-${sessionId}-${timestamp}`;
    const patientPeerId = `patient-${sessionId}-${timestamp}`;

    // Token de acesso
    const token = crypto.randomBytes(32).toString('hex');

    // Expiração
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + this.TOKEN_EXPIRY_HOURS);

    // URL pública
    const baseUrl = process.env.FRONTEND_URL || "http://localhost:4200";
    const publicUrl = `${baseUrl}/video-call/${token}`;

    const roomData: WebRTCRoomData = {
      roomId,
      psychologistPeerId,
      patientPeerId,
      token,
      expiresAt,
      publicUrl
    };

    // Salvar sala
    this.rooms.set(token, roomData);
    this.rooms.set(roomId, roomData);

    console.log(`✅ Sala WebRTC criada: ${roomId}`);

    return roomData;
  }

  /**
   * Busca sala por token
   */
  static getRoomByToken(token: string): WebRTCRoomData | undefined {
    return this.rooms.get(token);
  }

  /**
   * Busca sala por roomId
   */
  static getRoomById(roomId: string): WebRTCRoomData | undefined {
    return this.rooms.get(roomId);
  }

  /**
   * Valida se token ainda é válido
   */
  static isTokenValid(expiresAt: Date): boolean {
    return new Date() < expiresAt;
  }

  /**
   * Remove sala expirada
   */
  static deleteRoom(roomId: string) {
    const room = this.rooms.get(roomId);
    if (room) {
      this.rooms.delete(room.token);
      this.rooms.delete(roomId);
      console.log(`🗑️ Sala removida: ${roomId}`);
    }
  }

  /**
   * Limpa salas expiradas
   */
  static cleanExpiredRooms() {
    const now = new Date();
    let cleaned = 0;

    this.rooms.forEach((room, key) => {
      if (room.expiresAt < now) {
        this.rooms.delete(key);
        cleaned++;
      }
    });

    if (cleaned > 0) {
      console.log(`🧹 ${cleaned} salas expiradas limpas`);
    }
  }

  /**
   * Obtém URL base do backend (sem /peerjs, pois o frontend adiciona no path)
   * @param req - Requisição HTTP para detectar host automaticamente
   */
  static getPeerServerUrl(req: Request): string {
    // Detectar protocolo: verificar headers de proxy primeiro, depois req.secure
    const forwardedProto = req.get('x-forwarded-proto');
    const protocol = forwardedProto === 'https' || 
                    (forwardedProto && forwardedProto.includes('https')) ||
                    req.secure ? 'https' : 'http';
    
    // Detectar host: priorizar x-forwarded-host (proxy), depois host
    const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:5000';
    
    // Remover porta padrão se presente (80 para http, 443 para https)
    const cleanHost = host.replace(/:80$/, '').replace(/:443$/, '');
    const backendUrl = `${protocol}://${cleanHost}`;
    
    // Retornar apenas a URL base (sem /peerjs) - o frontend adiciona /peerjs no path
    return backendUrl;
  }

  /**
   * Gera mensagem para compartilhar
   */
  static generateShareMessage(
    publicUrl: string,
    psychologistName: string,
    sessionDate: string,
    sessionTime: string
  ): string {
    return `🎥 *Sessão Online de Psicologia*\n\n` +
           `Psicólogo(a): ${psychologistName}\n` +
           `Data: ${sessionDate}\n` +
           `Horário: ${sessionTime}\n\n` +
           `Clique no link para entrar na videochamada:\n${publicUrl}\n\n` +
           `⚠️ Este link é válido apenas para esta sessão e expira em 24h.`;
  }

  /**
   * Gera mensagem para email
   */
  static generateEmailMessage(
    publicUrl: string,
    psychologistName: string,
    sessionDate: string,
    sessionTime: string
  ): string {
    return `
      <h2>🎥 Sessão Online de Psicologia</h2>
      <p><strong>Psicólogo(a):</strong> ${psychologistName}</p>
      <p><strong>Data:</strong> ${sessionDate}</p>
      <p><strong>Horário:</strong> ${sessionTime}</p>
      <br>
      <p>Clique no botão abaixo para entrar na videochamada:</p>
      <a href="${publicUrl}" style="background-color: #4CAF50; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
        Entrar na Videochamada
      </a>
      <br><br>
      <p><small>⚠️ Este link é válido apenas para esta sessão e expira em 24 horas.</small></p>
    `;
  }

  /**
   * Registra Peer ID de um participante conectado
   */
  static registerPeer(roomId: string, peerId: string): void {
    // 1. Limpar peers antigos da mesma sala (mais de 5 minutos) antes de registrar novo
    this.cleanOldPeersInRoom(roomId, 5);
    // 2. Limitar a 2 peers por sala (manter apenas os 2 mais recentes)
    this.limitPeersPerRoom(roomId);
    // 3. Registrar por peerId único
    const key = `${roomId}-${peerId}`;
    this.connectedPeers.set(key, {
      peerId,
      timestamp: new Date()
    });
    console.log(`✅ Peer registrado: ${peerId.substring(0, 8)}... na sala ${roomId}`);
  }

  /**
   * Obtém Peer ID do outro participante (qualquer peer diferente do meu)
   */
  static getOtherPeer(roomId: string, myPeerId: string): string | null {
    // Buscar qualquer peer na mesma sala que não seja eu mesmo
    const roomPrefix = `${roomId}-`;
    
    // Log de debug - mostrar todos os peers registrados
    const allPeersInRoom: string[] = [];
    this.connectedPeers.forEach((value, key) => {
      if (key.startsWith(roomPrefix)) {
        allPeersInRoom.push(value.peerId);
      }
    });
    
    console.log(`🔍 DEBUG - Buscando outro peer:`, {
      roomId,
      myPeerId: myPeerId.substring(0, 8) + '...',
      totalPeersInRoom: allPeersInRoom.length,
      allPeersInRoom: allPeersInRoom.map(p => p.substring(0, 8) + '...')
    });
    
    // Retornar o primeiro peer diferente de mim
    for (const otherPeerId of allPeersInRoom) {
      if (otherPeerId !== myPeerId) {
        console.log(`✅ Outro peer encontrado: ${otherPeerId.substring(0, 8)}...`);
        return otherPeerId;
      }
    }
    
    console.log(`⏳ Nenhum outro peer conectado ainda`);
    return null;
  }

  /**
   * Remove registro de Peer desconectado
   */
  static unregisterPeer(roomId: string, peerId: string): void {
    const key = `${roomId}-${peerId}`;
    this.connectedPeers.delete(key);
    console.log(`🗑️ Peer removido: ${peerId} da sala ${roomId}`);
  }

  /**
   * Obtém estatísticas de debug
   */
  static getDebugStats(): any {
    const peers = Array.from(this.connectedPeers.entries()).map(([key, value]) => ({
      key,
      peerId: value.peerId,
      timestamp: value.timestamp
    }));
    return {
      totalPeers: this.connectedPeers.size,
      peers
    };
  }

  /**
   * Obtém todos os Peer IDs conectados em uma sala
   */
  static getAllPeersInRoom(roomId: string): Array<{ peerId: string }> {
    const peers: Array<{ peerId: string }> = [];
    const roomPrefix = `${roomId}-`;
    this.connectedPeers.forEach((value, key) => {
      if (key.startsWith(roomPrefix)) {
        peers.push({ peerId: value.peerId });
      }
    });
    console.log(`📋 Peers na sala ${roomId}:`, peers.length);
    return peers;
  }

  /**
   * Limpa peers antigos (mais de 2 horas)
   */
  static cleanOldPeers(): void {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    let cleaned = 0;

    this.connectedPeers.forEach((peer, key) => {
      if (peer.timestamp < twoHoursAgo) {
        this.connectedPeers.delete(key);
        cleaned++;
      }
    });

    if (cleaned > 0) {
      console.log(`🧹 ${cleaned} peers antigos removidos`);
    }
  }

  /**
   * Limpa peers antigos de uma sala específica
   */
  static cleanOldPeersInRoom(roomId: string, minutesOld: number = 10): void {
    const now = new Date();
    const cutoffTime = new Date(now.getTime() - minutesOld * 60 * 1000);
    const roomPrefix = `${roomId}-`;
    
    let removed = 0;
    this.connectedPeers.forEach((value, key) => {
      if (key.startsWith(roomPrefix) && value.timestamp < cutoffTime) {
        this.connectedPeers.delete(key);
        removed++;
        console.log(`🗑️ Peer antigo removido: ${value.peerId.substring(0, 8)}... (${Math.floor((now.getTime() - value.timestamp.getTime()) / 60000)} min atrás)`);
      }
    });
    
    if (removed > 0) {
      console.log(`🧹 ${removed} peers antigos removidos da sala ${roomId}`);
    }
  }

  /**
   * Limita número de peers por sala (máximo 2)
   */
  static limitPeersPerRoom(roomId: string): void {
    const roomPrefix = `${roomId}-`;
    const peersInRoom: Array<{key: string, timestamp: Date}> = [];
    
    this.connectedPeers.forEach((value, key) => {
      if (key.startsWith(roomPrefix)) {
        peersInRoom.push({key, timestamp: value.timestamp});
      }
    });
    
    // Se tem mais de 2, manter apenas os 2 mais recentes
    if (peersInRoom.length > 2) {
      peersInRoom.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
      const toRemove = peersInRoom.slice(2); // Remove todos exceto os 2 primeiros (mais recentes)
      
      toRemove.forEach(({key}) => {
        const peer = this.connectedPeers.get(key);
        if (peer) {
          this.connectedPeers.delete(key);
          console.log(`🗑️ Peer removido (limite de 2/sala): ${peer.peerId.substring(0, 8)}...`);
        }
      });
      
      console.log(`⚠️ Sala tinha ${peersInRoom.length} peers, mantidos apenas os 2 mais recentes`);
    }
  }
}
