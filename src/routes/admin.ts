import express from "express";
import { authenticate, authorize } from "../middleware/auth";
import { sendCustomEmail } from "../controllers/emailController";
import { getConversionMetrics } from "../controllers/metricsController";

const router = express.Router();

// Todas as rotas requerem autenticação e role admin
router.use(authenticate);
router.use(authorize("admin"));

// Rota para envio de emails personalizados
router.post("/send-email", sendCustomEmail);

// Rota para métricas de conversão
router.get("/metrics/conversion", getConversionMetrics);

export default router;

