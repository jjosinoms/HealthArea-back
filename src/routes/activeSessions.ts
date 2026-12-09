import express from "express"
import { getActiveSessions, terminateSession } from "../controllers/activeSessionController"
import { authenticate, authorize } from "../middleware/auth"

const router = express.Router()

// All routes require authentication and admin privileges
router.use(authenticate)
router.use(authorize("admin"))

// Get all active sessions
router.get("/", getActiveSessions)

// Get session history for a user
router.get("/history/:userId", async (req, res) => {
	const { userId } = req.params
	try {
		const sessions = await (await import("../models/ActiveSession")).default.find({ userId }).sort({ loginTime: -1 })
		res.status(200).json({ success: true, data: sessions })
		} catch (err) {
			const errorMsg = err && typeof err === 'object' && 'message' in err ? (err as any).message : String(err)
			res.status(500).json({ success: false, message: "Erro ao buscar histórico de sessões", error: errorMsg })
		}
})

// Terminate a specific session
router.delete("/:sessionId", terminateSession)

export default router
