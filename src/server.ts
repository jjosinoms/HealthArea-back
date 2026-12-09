import express from "express"
import http from "http"
import cors from "cors"
import helmet from "helmet"
import morgan from "morgan"
import compression from "compression"
import cookieParser from "cookie-parser"
import rateLimit from "express-rate-limit"
import mongoose from "mongoose"
import dotenv from "dotenv"
import path from "path"

// Load environment variables FIRST - before any other imports that use them
dotenv.config()

// Inicializar Sentry ANTES de qualquer outra coisa
import { initSentry } from "./config/sentry"
initSentry()

import { connectDB } from "./config/database"
import { keepAlive } from "./utils/keepAlive"

import { errorHandler } from "./middleware/errorHandler"
import { notFound } from "./middleware/notFound"
import { databaseProtection } from "./middleware/errorIsolation"
import { enforceHTTPS, addHTTPSecurityHeaders } from "./middleware/httpsEnforcer"
import { 
  productionResilienceMiddleware, 
  autoReconnectMiddleware, 
  performanceLogMiddleware,
  deduplicationMiddleware 
} from "./middleware/productionResilience"

// Routes
import authRoutes from "./routes/auth"
import userRoutes from "./routes/users"
import patientRoutes from "./routes/patients"
import sessionRoutes from "./routes/sessions"
import medicalRecordRoutes from "./routes/medicalRecords"
import dashboardRoutes from "./routes/dashboard"
import financesRoutes from "./routes/finances"
import subscriptionRoutes from "./routes/subscriptions"
import activeSessionRoutes from "./routes/activeSessions"
import healthRoutes from "./routes/healthRoutes"
import analyticsRoutes from "./routes/analytics"
import { backupRoutes } from "./routes/backup"
import testRoutes from "./routes/test"
import circuitBreakerRoutes from "./routes/circuitBreaker"
import videoCallRoutes from "./routes/videoCall"
import notificationRoutes from "./routes/notificationRoutes"
import securityMonitoringRoutes from "./routes/securityMonitoring"
import hotmartRoutes from "./routes/hotmart"
import doctorRoutes from "./routes/doctors"
import nutritionistRoutes from "./routes/nutritionists"
import dentistRoutes from "./routes/dentists"
import psychologistRoutes from "./routes/psychologists"
import foodRoutes from "./routes/foods"
import recipeRoutes from "./routes/recipes"
import nutritionPlanTemplateRoutes from "./routes/nutritionPlanTemplates"
import sharedNutritionPlanRoutes from "./routes/sharedNutritionPlans"
import deviceRoutes from "./routes/devices"
import adminRoutes from "./routes/admin"
import messageRoutes from "./routes/messages"
import chatFormRoutes from "./routes/chatForms"
import dataExportRoutes from "./routes/dataExport"
import aiRoutes from "./routes/ai"
import reminderRoutes from "./routes/reminders"
import blogRoutes from "./routes/blog"
import { WebRTCVideoCallService } from "./services/webrtcVideoCallService"
import { initializeSocketServer } from "./services/socketService"
// BackupController importado dinamicamente após dotenv.config()

const app = express()
// Corrige problemas de proxy (Vercel, Express Rate Limit)
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000

// Create HTTP server IMMEDIATELY for PeerJS (before any middleware)
const httpServer = http.createServer(app);

// Configure PeerJS Server FIRST - before ANY other middleware
// This is critical because PeerJS uses WebSockets that can be blocked by security middleware
WebRTCVideoCallService.setupPeerServer(app, httpServer);

// CORS origins para Socket.io (será configurado após corsOrigins ser definido)
let socketIOInitialized = false;

// Connect to MongoDB - forma mais simples
if (
  mongoose.connection.readyState === 0 &&
  process.env.NODE_ENV !== 'test'
) {
  connectDB()
    .then(() => {
      console.log('🚀 Initializing keep-alive system...');
      keepAlive.start();
      
      // Iniciar serviço de limpeza de arquivos antigos
      const { startCleanupJob } = require('./services/formResponseCleanupService');
      startCleanupJob();
    })
    .catch(err => console.error('❌ MongoDB connection error:', err))
}

// Sentry middleware removido temporariamente

// Cookie parser - necessário para ler cookies httpOnly
app.use(cookieParser());

// Middleware para compatibilidade com Brave Browser e resiliência em produção
app.use(productionResilienceMiddleware);
app.use(autoReconnectMiddleware);
app.use(performanceLogMiddleware);
app.use(deduplicationMiddleware);

app.use((req, res, next) => {
  // Headers básicos para CORS em navegadores rigorosos
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  next();
});

// Security middleware simplificado - configure helmet to allow PeerJS
// IMPORTANTE: Desabilitar algumas políticas do helmet para permitir WebSockets do PeerJS
app.use((req, res, next) => {
  // Para rotas PeerJS, pular helmet completamente (WebSockets precisam de headers específicos)
  if (req.path.startsWith('/peerjs')) {
    return next(); // PeerJS gerencia seus próprios headers
  }
  // Para outras rotas, aplicar helmet normalmente
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'connect-src': ["'self'", 'wss:', 'ws:', 'https:'],
      },
    },
  })(req, res, next);
})

// Enforce HTTPS in production (must be before other routes)
// Skip HTTPS enforcement for PeerJS routes (they handle their own security)
if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
    if (req.path.startsWith('/peerjs')) {
      return next(); // Skip HTTPS enforcement for PeerJS
    }
    enforceHTTPS(req, res, next);
  });
  app.use((req, res, next) => {
    if (req.path.startsWith('/peerjs')) {
      return next(); // Skip security headers for PeerJS
    }
    addHTTPSecurityHeaders(req, res, next);
  });
}

// CORS configuration with environment-based origins
const corsOrigins = process.env.NODE_ENV === "production" 
  ? [
      "https://jonz.com.br", 
      "https://www.jonz.com.br",
      "https://backpsi.jonz.com.br",
      "https://psi.jonz.com.br",
      "https://www.psi.jonz.com.br",
      "https://www.healtharea.com.br",
      "https://healtharea.com.br",


    ]
  : [
      "http://localhost:3000", 
      "http://localhost:5000", 
      "http://localhost:4200",
      "http://127.0.0.1:4200",
      "http://localhost:4201",
      "https://psi.jonz.com.br",
      "https://healtharea.com.br",

    ];

// CORS configuration - pular para rotas PeerJS (ExpressPeerServer gerencia CORS)
app.use((req, res, next) => {
  // PeerJS gerencia seus próprios headers CORS
  if (req.path.startsWith('/peerjs')) {
    return next();
  }
  cors({
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'x-csrf-token', 'X-CSRF-Token', 'x-content-type-options', 'x-xss-protection', 'x-frame-options'],
    exposedHeaders: ['Authorization'],
    optionsSuccessStatus: 200,
    preflightContinue: false,
  })(req, res, next);
})

// Inicializar Socket.io para chat em tempo real
if (!socketIOInitialized) {
  initializeSocketServer(httpServer, corsOrigins);
  socketIOInitialized = true;
  console.log('🔌 Socket.io configurado para chat em tempo real');
}

// Rate limiting - otimizado para servidor 2GB RAM + 1 CPU
// Configuração balanceada para 12-15 usuários simultâneos
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 1500 : 1000, // Otimizado para 2GB RAM (100 req/min)
  message: "Muitas tentativas. Tente novamente em 15 minutos.",
  standardHeaders: true,
  legacyHeaders: false,
  // Ignorar rate limit para requisições de status de saúde, PeerJS, rotas públicas do blog e status de IA
  // AI routes têm seu próprio rate limiter user-based, então são excluídas do limiter geral
  skip: (req) => {
    const path = req.path;
    return (
      path.includes('/health') || 
      path.includes('/monitoring') || 
      path.startsWith('/peerjs') ||
      // Rotas de IA têm rate limiter próprio (user-based), então são excluídas do limiter geral
      path.startsWith('/api/ai') ||
      // Rotas públicas do blog (GET apenas)
      (req.method === 'GET' && (
        path.startsWith('/api/blog') && 
        !path.startsWith('/api/blog/admin') // Excluir rotas admin do blog
      ))
    );
  },
  // Handler customizado para logar eventos de rate limit
  handler: async (req, res) => {
    try {
      const { logSecurityEvent } = await import("./services/securityMonitoring")
      logSecurityEvent('RATE_LIMIT_EXCEEDED', {
        ipAddress: req.ip || req.headers['x-forwarded-for'] as string || 'unknown',
        userAgent: req.get('User-Agent'),
        details: { path: req.path, method: req.method }
      })
    } catch (error) {
      // Não falhar se o logging não funcionar
      console.error('Error logging rate limit event:', error)
    }
    
    res.status(429).json({
      success: false,
      message: "Muitas tentativas. Tente novamente em 15 minutos."
    })
  }
})

// Rate limiting específico para login - otimizado para 2GB
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 150 : 100, // Otimizado para servidor 2GB (10 req/min)
  message: "Muitas tentativas de login. Tente novamente em 15 minutos.",
  skipSuccessfulRequests: true,
  standardHeaders: true,
})

// Rate limiting para verificação de autenticação - otimizado para 2GB
const authVerificationLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 180, // Otimizado para 2GB: 180/min = 3 req/s (12-15 usuários)
  message: "Muitas verificações de autenticação. Aguarde um momento.",
})

// Rate limiting para sessões ativas - otimizado para 2GB
const sessionLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 90, // Otimizado para 2GB: 90/min para polling de sessões
  message: "Muitas consultas de sessão. Aguarde um momento.",
})

// Rate limiting específico para IA - removido daqui
// Agora é aplicado por rota após autenticação (user-based) em routes/ai.ts
// Isso permite rate limiting por usuário em vez de por IP

app.use("/api/", limiter)
app.use("/api/auth/login", loginLimiter)
app.use("/api/auth/me", authVerificationLimiter)
app.use("/api/active-sessions", sessionLimiter)
// Rate limiting de IA agora é aplicado por rota após autenticação (user-based)

// Body parsing middleware - otimizado para servidor 2GB
app.use(express.json({ limit: "5mb" })) // Reduzido de 10mb para 5mb
app.use(express.urlencoded({ extended: true, limit: "5mb" }))

// Compression middleware
app.use(compression())

// Servir arquivos estáticos de uploads (imagens do blog)
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")))

// Logging middleware
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"))
} else {
  app.use(morgan("combined"))
}

// Root endpoint - Informações básicas da API
app.get("/", (req, res) => {
  const userAgent = req.get('User-Agent') || '';
  // Se for um bot ou serviço de monitoramento, retornar resposta simples
  if (userAgent.includes('bot') || 
      userAgent.includes('crawler') || 
      userAgent.includes('spider') ||
      userAgent.includes('Go-http-client') ||
      userAgent.includes('curl') ||
      userAgent.includes('Postman') ||
      userAgent.includes('Wget')) {
    return res.status(200).json({
      name: "Health Area API",
      version: "1.0.0",
      status: "OK",
      timestamp: new Date().toISOString(),
      endpoints: {
        health: "/health",
        api: "/api"
      }
    });
  }
  
  // Para navegadores, retornar informações completas
  return res.status(200).json({
    name: "Health Area API",
    version: "1.0.0",
    status: "OK",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    endpoints: {
      health: "/health",
      api: "/api",
      docs: "Consulte a documentação da API"
    }
  });
});

// Health check endpoint
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    corsOrigins: corsOrigins,
  })
})

// Performance monitoring endpoint
app.get("/api/monitoring/stats", (req, res) => {
  const memUsage = process.memoryUsage()
  res.status(200).json({
    status: "OK",
    timestamp: new Date().toISOString(),
    system: {
      uptime: process.uptime(),
      memory: {
        rss: `${Math.round(memUsage.rss / 1024 / 1024)} MB`,
        heapTotal: `${Math.round(memUsage.heapTotal / 1024 / 1024)} MB`,
        heapUsed: `${Math.round(memUsage.heapUsed / 1024 / 1024)} MB`,
        external: `${Math.round(memUsage.external / 1024 / 1024)} MB`
      }
    },
    database: {
      connectionState: mongoose.connection.readyState,
      connectionName: mongoose.connection.name
    }
  })
})

// Debug endpoint (only in development)
if (process.env.NODE_ENV === "development") {
  app.get("/debug/env", (req, res) => {
    res.status(200).json({
      NODE_ENV: process.env.NODE_ENV,
      PORT: process.env.PORT,
      FRONTEND_URL: process.env.FRONTEND_URL,
      HAS_JWT_SECRET: !!process.env.JWT_SECRET,
      HAS_MONGODB_URI: !!process.env.MONGODB_URI,
      corsOrigins: corsOrigins,
    })
  })

  // Endpoint para resetar rate limits (apenas desenvolvimento)
  app.post("/debug/reset-rate-limits", (req, res) => {
    // Note: express-rate-limit stores data in memory by default
    // This is a simple acknowledgment since we can't actually reset the in-memory store
    res.status(200).json({
      message: "Rate limit reset requested. Restart the server to fully reset all rate limits.",
      timestamp: new Date().toISOString()
    })
  })

  // Endpoint para monitorar cache performance
  app.get("/debug/cache-stats", (req, res) => {
    const { invalidateAuthCache } = require("./middleware/auth")
    // Importar stats de cache se disponível
    
    res.status(200).json({
      message: "Cache monitoring endpoint - check server logs for detailed cache hit/miss info",
      timestamp: new Date().toISOString(),
      tip: "Monitor server console for cache logs: 💾 (cache hit) vs 🔍 (database query)"
    })
  })
}

// Health Check Route (must be before API routes for public access)
app.use(healthRoutes)

// Public video call route (no authentication required)
app.use("/api/video-call", videoCallRoutes)

// Database protection middleware para rotas críticas
const protectedRoutes = [
  "/api/sessions",
  "/api/patients", 
  "/api/medical-records",
  "/api/dashboard",
  "/api/finances",
  "/api/analytics"
];

protectedRoutes.forEach(route => {
  app.use(route, databaseProtection);
});

// API Routes
app.use("/api/auth", authRoutes)
app.use("/api/users", userRoutes)
app.use("/api/patients", patientRoutes)
app.use("/api/sessions", sessionRoutes)
app.use("/api/medical-records", medicalRecordRoutes)
app.use("/api/dashboard", dashboardRoutes)
app.use("/api/finances", financesRoutes)
app.use("/api/subscriptions", subscriptionRoutes)
app.use("/api/notifications", notificationRoutes)
app.use("/api/devices", deviceRoutes)
app.use("/api/messages", messageRoutes)
app.use("/api/chat-forms", chatFormRoutes)
app.use("/api/data-export", dataExportRoutes)
app.use("/api/ai", aiRoutes)
app.use("/api/reminders", reminderRoutes)


// Rota pública para cadastro + pagamento Mercado Pago
import publicRoutes from "./routes/public";
app.use("/api/public", publicRoutes);

// Rota do blog (pública e admin)
app.use("/api/blog", blogRoutes);

// Rota do webhook Mercado Pago (deve ser pública para receber notificações)
import mercadopagoRoutes from "./routes/mercadopago";
app.use("/api/mercadopago", mercadopagoRoutes);

app.use("/api/active-sessions", activeSessionRoutes)
app.use("/api/analytics", analyticsRoutes)
app.use("/api/backup", backupRoutes)
app.use("/api/test", testRoutes)
app.use("/api/admin/circuit-breaker", circuitBreakerRoutes)
app.use("/api/security-monitoring", securityMonitoringRoutes)
app.use("/api/hotmart", hotmartRoutes)

// Professional-specific routes
app.use("/api/doctors", doctorRoutes)
app.use("/api/nutritionists", nutritionistRoutes)
app.use("/api/dentists", dentistRoutes)
app.use("/api/psychologists", psychologistRoutes)
app.use("/api/foods", foodRoutes)
app.use("/api/recipes", recipeRoutes)
app.use("/api/nutrition-plan-templates", nutritionPlanTemplateRoutes)
app.use("/api/shared-nutrition-plans", sharedNutritionPlanRoutes)

// Admin routes
app.use("/api/admin", adminRoutes)

// Error handling middleware
app.use(notFound)

// Sentry error handler removido temporariamente

// Error handler customizado (trata e formata erros)
app.use(errorHandler)


// Start server only in non-serverless environment and not during tests
if (
  process.env.NODE_ENV !== 'test' &&
  !process.env.VERCEL
) {
  httpServer.listen(PORT, async () => {
    console.log(`🚀 Servidor rodando na porta ${PORT}`)
    console.log(`📊 Ambiente: ${process.env.NODE_ENV}`)
    console.log(`🔗 Health check: http://localhost:${PORT}/health`)    // Inicializar sistema de backup automático apenas em desenvolvimento
    try {
      // Importação dinâmica após dotenv.config() já ter sido executado
      const { BackupController } = await import("./controllers/backupController");
      const backupController = new BackupController();
      backupController.initializeBackupService();
      console.log('✅ Sistema de backup automático inicializado');
    } catch (error) {
      console.error('❌ Erro ao inicializar sistema de backup:', error);
    }

    // Inicializar serviço de verificação de assinaturas expiradas
    // Aguardar conexão MongoDB estar pronta primeiro
    try {
      // Aguardar um pouco para garantir que MongoDB está conectado
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const { subscriptionExpiryService } = await import("./services/subscriptionExpiryService");
      await subscriptionExpiryService.start();
      
      // Inicializar serviço de notificação de renovação
      const { subscriptionNotificationService } = await import("./services/subscriptionNotificationService");
      await subscriptionNotificationService.start();
    } catch (error) {
      console.error('❌ Erro ao inicializar serviços de assinatura:', error);
    }
  })
}

export { app }
