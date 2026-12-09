import express from "express"
import {
  sharePlan,
  getSharedPlanByToken,
  getSharedPlans,
  revokeSharedPlan,
} from "../controllers/sharedNutritionPlanController"
import { authenticate, authorize } from "../middleware/auth"

const router = express.Router()

// Public route (para paciente acessar o plano compartilhado)
router.get("/:token", getSharedPlanByToken)

// Protected routes
router.use(authenticate)
router.use(authorize("nutritionist", "admin"))

router.post("/", sharePlan)
router.get("/", getSharedPlans)
router.delete("/:id", revokeSharedPlan)

export default router

