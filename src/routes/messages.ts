import express from "express";
import {
  generateAccessLink,
  validateAccessToken,
  getConversations,
  getConversation,
  getOrCreateConversation,
  getMessages,
  sendMessage,
  markMessageAsRead,
  markAllAsRead,
  searchMessages,
  archiveConversation,
  reopenConversation,
  closeConversation,
  togglePatientSend,
  getPriorityMessages,
  markMessageAsResponded,
  deleteMessage,
  uploadMessageFile,
  getMessageFile,
} from "../controllers/messageController";
import multer from "multer";
import { authenticate, authorize, optionalAuthenticate } from "../middleware/auth";
import { blockExpiredSubscription } from "../middleware/subscriptionBlock";
import { httpCache, noCache } from "../middleware/cache";
import { 
  chatMessageRateLimit, 
  chatReadRateLimit, 
  accessLinkRateLimit 
} from "../middleware/chatRateLimit";

const router = express.Router();

// Configurar multer para usar memória (arquivo será salvo no MongoDB)
const storage = multer.memoryStorage();

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB máximo (limite do MongoDB para documentos)
  },
  fileFilter: (req, file, cb) => {
    // Aceitar apenas imagens, PDFs e documentos comuns
    const allowedMimes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/gif',
      'image/webp',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
    ];
    
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Tipo de arquivo não permitido. Apenas imagens, PDFs e documentos são aceitos.'));
    }
  }
});

// ========== ROTAS PÚBLICAS (Acesso via token do paciente OU profissional autenticado) ==========
// Validação de token de acesso (público)
router.get("/access/:token", validateAccessToken);

// Rotas que podem ser acessadas por pacientes (via token) OU profissionais (via JWT)
// O middleware optionalAuthenticate tenta autenticar mas não bloqueia se falhar
// O controller valida permissões adicionais (token de paciente ou professionalId)
router.post(
  "/conversations", 
  optionalAuthenticate, 
  noCache, 
  getOrCreateConversation
);

router.get(
  "/conversations/:conversationId", 
  optionalAuthenticate, 
  chatReadRateLimit,
  httpCache({ ttl: 2 }), 
  getConversation
);

router.get(
  "/conversations/:conversationId/messages", 
  optionalAuthenticate, 
  chatReadRateLimit,
  httpCache({ ttl: 2 }), 
  getMessages
);

router.post(
  "/conversations/:conversationId/messages", 
  optionalAuthenticate, 
  chatMessageRateLimit,
  noCache, 
  sendMessage
);

// Upload de arquivo para mensagem (pode ser acessado por paciente via token OU profissional autenticado)
router.post(
  "/upload",
  optionalAuthenticate,
  upload.single('file'),
  uploadMessageFile
);

// Servir arquivo do banco de dados (pode ser acessado por paciente via token OU profissional autenticado)
router.get(
  "/files/:fileId",
  optionalAuthenticate,
  getMessageFile
);

router.put(
  "/messages/:messageId/read", 
  optionalAuthenticate, 
  noCache, 
  markMessageAsRead
);

router.put(
  "/conversations/:conversationId/read-all", 
  optionalAuthenticate, 
  noCache, 
  markAllAsRead
);

// ========== ROTAS PRIVADAS (Apenas Profissional autenticado) ==========
// Middleware de autenticação OBRIGATÓRIA para todas as rotas abaixo
router.use(authenticate);
router.use(authorize("psychologist", "doctor", "dentist", "nutritionist", "admin"));

// Gerar link de acesso (apenas profissional)
router.post(
  "/generate-access-link",
  accessLinkRateLimit,
  noCache,
  blockExpiredSubscription,
  generateAccessLink
);

// Listar conversas (apenas profissional)
router.get("/conversations", httpCache({ ttl: 60 }), getConversations);

// Buscar mensagens
router.get("/search", httpCache({ ttl: 60 }), searchMessages);

// Arquivar conversa
router.put(
  "/conversations/:conversationId/archive",
  noCache,
  blockExpiredSubscription,
  archiveConversation
);

// Reabrir conversa
router.put(
  "/conversations/:conversationId/reopen",
  noCache,
  blockExpiredSubscription,
  reopenConversation
);

// Fechar conversa (paciente não pode mais enviar)
router.put(
  "/conversations/:conversationId/close",
  noCache,
  blockExpiredSubscription,
  closeConversation
);

// Bloquear/Desbloquear envio de mensagens do paciente
router.put(
  "/conversations/:conversationId/toggle-patient-send",
  noCache,
  blockExpiredSubscription,
  togglePatientSend
);

// Obter mensagens prioritárias pendentes
router.get(
  "/priority-messages",
  httpCache({ ttl: 30 }),
  getPriorityMessages
);

// Marcar mensagem prioritária como respondida
router.put(
  "/messages/:messageId/respond",
  noCache,
  markMessageAsResponded
);

// Deletar mensagem (apenas profissional)
router.delete(
  "/messages/:messageId",
  noCache,
  blockExpiredSubscription,
  deleteMessage
);

export default router;

