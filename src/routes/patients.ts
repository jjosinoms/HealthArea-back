import express from "express"
import { getPatients, getPatient, createPatient, updatePatient, deletePatient } from "../controllers/patientController"
import { authenticate, authorize } from "../middleware/auth"
import { blockExpiredSubscription } from "../middleware/subscriptionBlock"
import { validate, patientSchema, patientUpdateSchema } from "../middleware/validation"
import { httpCache, noCache } from "../middleware/cache"

const router = express.Router()

// All routes require authentication and professional or admin role
router.use(authenticate)
router.use(authorize("psychologist", "doctor", "dentist", "nutritionist", "admin"))

// Apply cache to GET routes only
// GET routes are allowed even with expired subscription (read-only)
router.route("/")
  .get(httpCache({ ttl: 120 }), getPatients) // Cache for 2 minutes - READ ONLY, allowed even expired
  .post(noCache, blockExpiredSubscription, validate(patientSchema), createPatient) // BLOCKED if expired

router.route("/:id")
  .get(httpCache({ ttl: 300 }), getPatient) // Cache individual patient for 5 minutes - READ ONLY, allowed even expired
  .put(noCache, blockExpiredSubscription, validate(patientUpdateSchema), updatePatient) // BLOCKED if expired
  .delete(noCache, blockExpiredSubscription, deletePatient) // BLOCKED if expired

export default router
