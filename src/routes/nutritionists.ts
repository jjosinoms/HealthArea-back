import express from "express"
import {
  getNutritionPlans,
  createNutritionPlan,
  updateNutritionPlan,
  deleteNutritionPlan,
  getBodyMeasurements,
  createBodyMeasurement,
  updateBodyMeasurement,
  getNutritionAssessments,
  createNutritionAssessment,
  calculateNutritionalNeeds,
  searchFood,
  calculateFoodNutrition,
} from "../controllers/nutritionistController"
import {
  getFoodDiaryEntries,
  createFoodDiaryEntry,
  updateFoodDiaryEntry,
  deleteFoodDiaryEntry,
  analyzeAdherence,
} from "../controllers/foodDiaryController"
import {
  getPatientGoals,
  createPatientGoal,
  updatePatientGoal,
  deletePatientGoal,
} from "../controllers/patientGoalController"
import { authenticate, authorize } from "../middleware/auth"

const router = express.Router()

// All routes require authentication and nutritionist role (or admin)
router.use(authenticate)
router.use(authorize("nutritionist", "admin"))

// Nutrition plans routes
router.route("/plans")
  .get(getNutritionPlans)
  .post(createNutritionPlan)

router.route("/plans/:id")
  .put(updateNutritionPlan)
  .delete(deleteNutritionPlan)

// Body measurements routes
router.route("/measurements")
  .get(getBodyMeasurements)
  .post(createBodyMeasurement)

router.route("/measurements/:id")
  .put(updateBodyMeasurement)

// Nutrition assessments routes
router.route("/assessments")
  .get(getNutritionAssessments)
  .post(createNutritionAssessment)

// Diet calculation routes
router.post("/calculate-needs", calculateNutritionalNeeds)
router.get("/search-food", searchFood)
router.post("/calculate-food-nutrition", calculateFoodNutrition)

// Food diary routes
router.route("/food-diary")
  .get(getFoodDiaryEntries)
  .post(createFoodDiaryEntry)

router.route("/food-diary/:id")
  .put(updateFoodDiaryEntry)
  .delete(deleteFoodDiaryEntry)

// Adherence analysis
router.get("/adherence/:patientId", analyzeAdherence)

// Patient goals routes
router.route("/goals")
  .get(getPatientGoals)
  .post(createPatientGoal)

router.route("/goals/:id")
  .put(updatePatientGoal)
  .delete(deletePatientGoal)

export default router

