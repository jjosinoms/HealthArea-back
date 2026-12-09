import express from "express"
import {
  getSessions,
  getSession,
  createSession,
  updateSession,
  deleteSession,
  updateSessionStatus,
  updatePaymentStatus,
  getPaymentHistory,
  getVideoCallShareLink,
} from "../controllers/sessionController"
import { authenticate, authorize } from "../middleware/auth"
import { blockExpiredSubscription } from "../middleware/subscriptionBlock"
import { validate, sessionSchema, sessionUpdateSchema } from "../middleware/validation"
import { httpCache, noCache } from "../middleware/cache"

const router = express.Router()

// All routes require authentication
router.use(authenticate)

// Payment history route (admin only) - must come before professional routes
router.get("/payments", authorize("admin"), httpCache({ ttl: 300 }), getPaymentHistory)

// Professional and admin routes (all healthcare professionals)
router.use(authorize("psychologist", "doctor", "dentist", "nutritionist", "admin"))

router.route("/")
  .get(httpCache({ ttl: 60 }), getSessions) // Cache sessions for 1 minute - READ ONLY, allowed even expired
  .post(noCache, blockExpiredSubscription, validate(sessionSchema), createSession) // BLOCKED if expired

// Endpoint para horários preferidos do paciente
import { getPreferredTimes } from "../controllers/sessionController"
router.get("/preferred-times", noCache, getPreferredTimes)

router.route("/:id")
  .get(httpCache({ ttl: 180 }), getSession) // Cache individual session for 3 minutes - READ ONLY, allowed even expired
  .put(noCache, blockExpiredSubscription, validate(sessionUpdateSchema), updateSession) // BLOCKED if expired
  .delete(noCache, blockExpiredSubscription, deleteSession) // BLOCKED if expired

router.put("/:id/status", noCache, updateSessionStatus)
router.put("/:id/payment", updatePaymentStatus)
router.get("/:id/video-call-link", httpCache({ ttl: 300 }), getVideoCallShareLink)

export default router
