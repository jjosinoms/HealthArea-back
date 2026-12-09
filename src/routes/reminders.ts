import { Router } from "express";
import { authenticate } from "../middleware/auth";
import {
  createReminder,
  getReminders,
  updateReminder,
  deleteReminder,
} from "../controllers/reminderController";

const router = Router();

// Todas as rotas precisam de autenticação
router.use(authenticate);

router.post("/", createReminder);
router.get("/", getReminders);
router.put("/:id", updateReminder);
router.delete("/:id", deleteReminder);

export default router;

