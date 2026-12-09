import express from "express";
import { exportUserData, getExportStats } from "../controllers/dataExportController";
import { authenticate, authorize } from "../middleware/auth";
import { noCache } from "../middleware/cache";

const router = express.Router();

// Todas as rotas requerem autenticação
router.use(authenticate);
router.use(authorize("psychologist", "doctor", "dentist", "nutritionist", "admin"));

// Obter estatísticas antes de exportar (preview)
router.get("/stats", noCache, getExportStats);

// Exportar todos os dados do usuário (download ZIP)
router.get("/download", noCache, exportUserData);

export default router;

