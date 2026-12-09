import { Router } from "express"
import { testLogin } from "../controllers/testController"

const router = Router()

router.post("/login", testLogin)

export default router
