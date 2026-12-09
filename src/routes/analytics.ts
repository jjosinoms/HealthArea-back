import express from 'express';
import { trackEvent, getAnalyticsStatus } from '../controllers/analyticsController';

const router = express.Router();

// POST /api/analytics - Track analytics event
router.post('/', trackEvent);

// GET /api/analytics/status - Get analytics service status
router.get('/status', getAnalyticsStatus);

export default router;
