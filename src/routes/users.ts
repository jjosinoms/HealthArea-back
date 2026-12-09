import express from "express"
import { getUsers, getUser, createUser, updateUser, deleteUser, getPsychologistsHistory, changeUserPassword } from "../controllers/userController"
import { authenticate, authorize } from "../middleware/auth"

const router = express.Router()

// All routes require authentication and admin role
router.use(authenticate)
router.use(authorize("admin"))

router.route("/").get(getUsers).post(createUser)

// Specific routes must come before parameterized routes
router.get("/history", getPsychologistsHistory)

router.route("/:id").get(getUser).put(updateUser).delete(deleteUser)

// Rota para alteração de senha de usuário (admin)
router.put("/:id/password", changeUserPassword)

export default router
