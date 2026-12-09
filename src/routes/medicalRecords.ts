import express from "express"
import {
  getMedicalRecords,
  getMedicalRecord,
  createMedicalRecord,
  updateMedicalRecord,
  deleteMedicalRecord,
} from "../controllers/medicalRecordController"
import { authenticate, authorize } from "../middleware/auth"
import { validate, medicalRecordSchema } from "../middleware/validation"

const router = express.Router()

// All routes require authentication and professional or admin role
router.use(authenticate)
router.use(authorize("psychologist", "doctor", "dentist", "nutritionist", "admin"))

router.route("/").get(getMedicalRecords).post(validate(medicalRecordSchema), createMedicalRecord)

router
  .route("/:id")
  .get(getMedicalRecord)
  .put(validate(medicalRecordSchema), updateMedicalRecord)
  .delete(deleteMedicalRecord)

export default router
