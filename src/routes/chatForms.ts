import express from "express";
import {
  createForm,
  getForms,
  getForm,
  updateForm,
  deleteForm,
  sendFormToPatient,
  getFormForPatient,
  submitFormResponse,
  getFormResponses,
  getFormResponse,
  deleteFormResponse,
  addNoteToResponse,
} from "../controllers/chatFormController";
import { authenticate, authorize, optionalAuthenticate } from "../middleware/auth";
import { blockExpiredSubscription } from "../middleware/subscriptionBlock";
import { httpCache, noCache } from "../middleware/cache";

const router = express.Router();

// ========== ROTAS PÚBLICAS (Paciente via token) ==========
// Obter formulário para responder (paciente)
router.get("/respond/:formResponseId", optionalAuthenticate, getFormForPatient);

// Enviar resposta do formulário (paciente)
router.post("/respond/:formResponseId", optionalAuthenticate, noCache, submitFormResponse);

// ========== ROTAS PRIVADAS (Profissional) ==========
router.use(authenticate);
router.use(authorize("psychologist", "doctor", "dentist", "nutritionist", "admin"));

// Respostas de formulários (DEVE vir ANTES de /:formId para não confundir "responses" com um formId)
router.get("/responses", httpCache({ ttl: 30 }), getFormResponses);
router.get("/responses/:responseId", httpCache({ ttl: 30 }), getFormResponse);
router.delete("/responses/:responseId", noCache, blockExpiredSubscription, deleteFormResponse);
router.put("/responses/:responseId/notes", noCache, addNoteToResponse);

// CRUD de formulários
router.post("/", noCache, blockExpiredSubscription, createForm);
router.get("/", httpCache({ ttl: 60 }), getForms);
router.get("/:formId", httpCache({ ttl: 60 }), getForm);
router.put("/:formId", noCache, blockExpiredSubscription, updateForm);
router.delete("/:formId", noCache, blockExpiredSubscription, deleteForm);

// Enviar formulário para paciente
router.post("/:formId/send", noCache, blockExpiredSubscription, sendFormToPatient);

// ========== ROTAS DE ADMIN (Apenas admin) ==========
// Estatísticas de armazenamento de arquivos
router.get("/admin/storage-stats", authorize("admin"), async (req, res) => {
  try {
    const { getStorageStats } = require("../services/formResponseCleanupService");
    const stats = await getStorageStats();
    res.json({ success: true, data: stats });
  } catch (error) {
    console.error("Erro ao obter estatísticas:", error);
    res.status(500).json({ success: false, message: "Erro interno" });
  }
});

// Executar limpeza manual de arquivos antigos
router.post("/admin/cleanup-files", authorize("admin"), async (req, res) => {
  try {
    const { runManualCleanup } = require("../services/formResponseCleanupService");
    const result = await runManualCleanup();
    res.json({ 
      success: true, 
      message: `Limpeza concluída: ${result.filesCleanedCount} arquivos limpos, ~${result.spaceSavedMB}MB liberados`,
      data: result 
    });
  } catch (error) {
    console.error("Erro na limpeza manual:", error);
    res.status(500).json({ success: false, message: "Erro interno" });
  }
});

export default router;

