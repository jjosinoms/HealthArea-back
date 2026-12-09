import { Router } from "express"
import { 
  getAllUsersWithSubscription,
  updateUserSubscription,
  suspendUser,
  reactivateUser,
  getSubscriptionStats,
  getPaymentHistory,
  renewSubscription,
  getSubscriptionStatus
} from "../controllers/subscriptionController"
import { authenticate } from "../middleware/auth"
import { adminOnly } from "../middleware/subscription"

const router = Router()

// Public subscription routes (accessible even with expired subscription)
// These routes allow users to check status and renew subscription
router.use(authenticate) // Still requires authentication, but allows expired users

// Get current user's subscription status (accessible even if expired)
router.get("/status", getSubscriptionStatus)

// Renew subscription - create payment link (accessible even if expired)
router.post("/renew", renewSubscription)

// Admin-only routes (require admin privileges)
router.use(adminOnly)

// Get all users with subscription information
router.get("/users", getAllUsersWithSubscription)

// Get subscription statistics
router.get("/stats", getSubscriptionStats)

// Get payment history
router.get("/payment-history", getPaymentHistory)

// Update user subscription
router.put("/users/:userId", updateUserSubscription)

// Suspend user access
router.post("/users/:userId/suspend", suspendUser)

// Reactivate user access
router.post("/users/:userId/reactivate", reactivateUser)

export default router
