import { Router, Request, Response } from "express";
import { authenticate } from "../middleware/auth";
import { getFinances, createFinance, updateFinance, deleteFinance } from "../controllers/financeController";

const router = Router();

interface AuthenticatedRequest extends Request {
  user?: any;
}

// Todas as rotas precisam de autenticação
router.use(authenticate);

router.get("/", getFinances);
router.post("/", createFinance);
router.put('/:id', updateFinance);
router.delete('/:id', deleteFinance);

export default router;
