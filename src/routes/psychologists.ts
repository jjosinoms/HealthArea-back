import express from "express"
import {
  getTreatmentPlans,
  createTreatmentPlan,
  updateTreatmentPlan,
} from "../controllers/psychologistController"
import { authenticate, authorize } from "../middleware/auth"

const router = express.Router()

// All routes require authentication and psychologist role (or admin)
router.use(authenticate)
router.use(authorize("psychologist", "admin"))

// Treatment plans routes
router.route("/treatment-plans")
  .get(getTreatmentPlans)
  .post(createTreatmentPlan)

router.route("/treatment-plans/:id")
  .put(updateTreatmentPlan)

export default router

