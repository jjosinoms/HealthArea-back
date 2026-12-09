import express from "express"
import {
  getFoods,
  getFoodById,
  createFood,
  updateFood,
  deleteFood,
  calculateFoodNutrition,
  searchExternalFoods,
} from "../controllers/foodController"
import { authenticate, authorize } from "../middleware/auth"

const router = express.Router()

// All routes require authentication
router.use(authenticate)

// Public routes (for nutritionists and admins)
router.get("/", authorize("nutritionist", "admin"), getFoods)
router.get("/external/search", authorize("nutritionist", "admin"), searchExternalFoods)
router.get("/:id", authorize("nutritionist", "admin"), getFoodById)
router.post("/:id/calculate", authorize("nutritionist", "admin"), calculateFoodNutrition)

// Management routes (create, update, delete)
router.post("/", authorize("nutritionist", "admin"), createFood)
router.put("/:id", authorize("nutritionist", "admin"), updateFood)
router.delete("/:id", authorize("nutritionist", "admin"), deleteFood)

export default router

