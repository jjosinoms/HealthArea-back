// src/routes/public.ts
import express from "express";
import { registerAndPayment, submitContact } from "../controllers/publicController";

const router = express.Router();

// Rota pública para cadastro + pagamento
router.post("/register-and-payment", registerAndPayment);

// Rota pública para formulário de contato
router.post("/contact", submitContact);

export default router;
