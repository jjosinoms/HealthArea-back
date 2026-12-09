import express from "express"
import {
  getTemplates,
  getTemplatesByPatient,
  getTemplateById,
  createTemplate,
  updateTemplate,
  deleteTemplate,
} from "../controllers/nutritionPlanTemplateController"
import { authenticate, authorize } from "../middleware/auth"

const router = express.Router()

// All routes require authentication
router.use(authenticate)

// Public routes
router.get("/", authorize("nutritionist", "admin"), getTemplates)
router.get("/by-patient/:patientId", authorize("nutritionist", "admin"), getTemplatesByPatient)
router.get("/:id", authorize("nutritionist", "admin"), getTemplateById)

// Management routes
router.post("/", authorize("nutritionist", "admin"), createTemplate)
router.put("/:id", authorize("nutritionist", "admin"), updateTemplate)
router.delete("/:id", authorize("nutritionist", "admin"), deleteTemplate)

export default router

