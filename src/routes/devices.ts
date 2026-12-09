import express from "express"
import { getDevices, updateDeviceTrust, removeDevice } from "../controllers/deviceController"
import { authenticate } from "../middleware/auth"

const router = express.Router()

// Todas as rotas requerem autenticação
router.use(authenticate)

router.get("/", getDevices)
router.put("/:deviceId/trust", updateDeviceTrust)
router.delete("/:deviceId", removeDevice)

export default router

