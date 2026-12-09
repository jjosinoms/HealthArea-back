import express from "express"
import { login, register, getMe, updatePassword, logout, updateProfile, forgotPassword, resetPassword, verify2FA, resend2FA } from "../controllers/authController"
import { testLoginConnectivity } from "../controllers/connectivityController"
import { authenticate } from "../middleware/auth"
import { validate, loginSchema } from "../middleware/validation"
import { loginDiagnosticsMiddleware, loginErrorHandler } from "../middleware/loginDiagnostics"

const router = express.Router()

// Public routes
router.get("/test-connectivity", testLoginConnectivity)
router.post("/login", loginDiagnosticsMiddleware, validate(loginSchema), login, loginErrorHandler)
router.post("/verify-2fa", verify2FA)
router.post("/resend-2fa", resend2FA)
router.post("/register", register)
router.post("/forgot-password", forgotPassword)
router.post("/reset-password", resetPassword)

// Protected routes
router.get("/me", authenticate, getMe)
router.put("/profile", authenticate, updateProfile)
router.put("/password", authenticate, updatePassword)
router.post("/logout", authenticate, logout)

export default router
