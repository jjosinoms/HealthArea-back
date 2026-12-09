import express from "express"
import { getDashboardStats, getReports } from "../controllers/dashboardController"
import { authenticate, authorize } from "../middleware/auth"
import { httpCache } from "../middleware/cache"

const router = express.Router()

// Cache dashboard stats for 2 minutes since they change frequently
router.get("/stats", authenticate, authorize("psychologist", "doctor", "dentist", "nutritionist", "admin"), httpCache({ ttl: 120 }), getDashboardStats)

// Endpoint para tarefas pendentes (pagamentos, prontuários, confirmações)
import { getPendingTasks } from "../controllers/dashboardController"
router.get("/pending-tasks", authenticate, authorize("psychologist", "doctor", "dentist", "nutritionist", "admin"), getPendingTasks)

// Cache reports for 5 minutes since they're less frequently accessed
router.get("/reports", authenticate, authorize("admin"), httpCache({ ttl: 300 }), getReports)

export default router
