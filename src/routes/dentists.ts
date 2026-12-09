import express from "express"
import {
  getDentalRecords,
  createDentalRecord,
  getDentalTreatments,
  createDentalTreatment,
  updateDentalTreatment,
  getDentalMaterials,
  createDentalMaterial,
  updateDentalMaterial,
  updateMaterialStock,
  syncMaterialsWithFinances,
  getMaterialUsageLogs,
  createMaterialUsageLog,
  getMaterialUsageByPatient,
  getMaterialUsageSummary,
} from "../controllers/dentistController"
import { authenticate, authorize } from "../middleware/auth"

const router = express.Router()

// All routes require authentication and dentist role (or admin)
router.use(authenticate)
router.use(authorize("dentist", "admin"))

// Dental records routes
router.route("/records")
  .get(getDentalRecords)
  .post(createDentalRecord)

// Dental treatments routes
router.route("/treatments")
  .get(getDentalTreatments)
  .post(createDentalTreatment)

router.put("/treatments/:id", updateDentalTreatment)

// Dental materials routes
router.route("/materials")
  .get(getDentalMaterials)
  .post(createDentalMaterial)

// Update material
router.put("/materials/:id", updateDentalMaterial)

// Update material stock
router.put("/materials/:id/stock", updateMaterialStock)

// Sync existing data with finances
router.post("/materials/sync-finances", syncMaterialsWithFinances)

// Material usage logs routes
router.route("/material-usage")
  .get(getMaterialUsageLogs)
  .post(createMaterialUsageLog)

router.get("/material-usage/patient/:patientId", getMaterialUsageByPatient)
router.get("/material-usage/summary", getMaterialUsageSummary)

export default router

