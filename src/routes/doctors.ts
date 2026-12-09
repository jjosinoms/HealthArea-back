import express from "express"
import {
  getPrescriptions,
  createPrescription,
  updatePrescription,
  getExaminations,
  createExamination,
  updateExamination,
  getMedicalRecords,
  createMedicalRecord,
  updateMedicalRecord,
} from "../controllers/doctorController"
import { authenticate, authorize } from "../middleware/auth"

const router = express.Router()

// All routes require authentication and doctor role (or admin)
router.use(authenticate)
router.use(authorize("doctor", "admin"))

// Prescriptions routes
router.route("/prescriptions")
  .get(getPrescriptions)
  .post(createPrescription)

router.route("/prescriptions/:id")
  .put(updatePrescription)

// Examinations routes
router.route("/examinations")
  .get(getExaminations)
  .post(createExamination)

router.route("/examinations/:id")
  .put(updateExamination)

// Medical records routes (CFM compliant)
router.route("/medical-records")
  .get(getMedicalRecords)
  .post(createMedicalRecord)

router.route("/medical-records/:id")
  .put(updateMedicalRecord)

export default router

