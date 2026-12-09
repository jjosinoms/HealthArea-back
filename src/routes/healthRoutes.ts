import express from 'express';
import { healthCheck } from '../controllers/healthController';

const router = express.Router();

// Health check público - não precisa de autenticação
router.get('/health', healthCheck);

export default router;
