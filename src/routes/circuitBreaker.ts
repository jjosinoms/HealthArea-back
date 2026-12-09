import express from "express"
import { 
  getCircuitBreakerStatus, 
  resetCircuitBreaker, 
  testDatabaseHealth 
} from "../controllers/circuitBreakerController"
import { authenticate, authorize } from "../middleware/auth"

const router = express.Router()

// All routes require authentication and admin privileges
router.use(authenticate)
router.use(authorize("admin"))

// Get circuit breaker status
router.get("/", getCircuitBreakerStatus)

// Reset circuit breaker
router.post("/reset", resetCircuitBreaker)

// Test database health
router.post("/test-database", testDatabaseHealth)

export default router
