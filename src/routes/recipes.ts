import express from "express"
import {
  getRecipes,
  getRecipesByPatient,
  getRecipeById,
  createRecipe,
  updateRecipe,
  deleteRecipe,
} from "../controllers/recipeController"
import { authenticate, authorize } from "../middleware/auth"

const router = express.Router()

// All routes require authentication
router.use(authenticate)

// Public routes (for nutritionists and admins)
router.get("/", authorize("nutritionist", "admin"), getRecipes)
router.get("/by-patient/:patientId", authorize("nutritionist", "admin"), getRecipesByPatient)
router.get("/:id", authorize("nutritionist", "admin"), getRecipeById)

// Management routes (create, update, delete)
router.post("/", authorize("nutritionist", "admin"), createRecipe)
router.put("/:id", authorize("nutritionist", "admin"), updateRecipe)
router.delete("/:id", authorize("nutritionist", "admin"), deleteRecipe)

export default router

