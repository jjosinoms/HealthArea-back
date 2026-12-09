import express from "express"
import multer from "multer"
import {
  getPublishedPosts,
  getPostBySlug,
  incrementPostView,
  getAllPosts,
  getPostById,
  createPost,
  updatePost,
  deletePost,
  getCategories,
  getTags,
  uploadBlogImage,
  // Likes
  toggleLike,
  checkLikeStatus,
  // Comentários
  addComment,
  getComments,
  getAllComments,
  updateCommentStatus,
  deleteComment,
} from "../controllers/blogController"
import { authenticate, authorize } from "../middleware/auth"

const router = express.Router()

// Configurar multer para usar memória (buffer) - necessário para Google Drive
// Em ambiente serverless (Vercel), não podemos usar diskStorage
const storage = multer.memoryStorage()

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB máximo
  },
  fileFilter: (req, file, cb) => {
    // Aceitar apenas imagens
    const allowedMimes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/gif",
      "image/webp",
    ]
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error("Apenas imagens são permitidas (JPEG, PNG, GIF, WebP)"))
    }
  },
})

// ==================== ROTAS PÚBLICAS ESTÁTICAS ====================
// Rotas sem parâmetros dinâmicos - seguras para vir primeiro
router.get("/", getPublishedPosts) // GET /api/blog - Lista posts publicados
router.get("/categories", getCategories) // GET /api/blog/categories
router.get("/tags", getTags) // GET /api/blog/tags

// ==================== ROTAS ADMINISTRATIVAS ====================
// IMPORTANTE: Todas as rotas /admin/* DEVEM vir ANTES de qualquer rota com /:slug
// para evitar que "admin" seja interpretado como um slug

// Posts admin
router.get("/admin/posts", authenticate, authorize("admin"), getAllPosts) // GET /api/blog/admin/posts
router.get("/admin/posts/:id", authenticate, authorize("admin"), getPostById) // GET /api/blog/admin/posts/:id
router.post("/admin/posts", authenticate, authorize("admin"), createPost) // POST /api/blog/admin/posts
router.put("/admin/posts/:id", authenticate, authorize("admin"), updatePost) // PUT /api/blog/admin/posts/:id
router.delete("/admin/posts/:id", authenticate, authorize("admin"), deletePost) // DELETE /api/blog/admin/posts/:id
router.post("/admin/upload-image", authenticate, authorize("admin"), upload.single("image"), uploadBlogImage) // POST /api/blog/admin/upload-image

// Comentários admin
router.get("/admin/comments", authenticate, authorize("admin"), (req, res, next) => {
  getAllComments(req, res).catch(next)
}) // GET /api/blog/admin/comments - Listar todos os comentários
router.put("/admin/comments/:id/status", authenticate, authorize("admin"), (req, res, next) => {
  updateCommentStatus(req, res).catch(next)
}) // PUT /api/blog/admin/comments/:id/status - Aprovar/Rejeitar
router.delete("/admin/comments/:id", authenticate, authorize("admin"), (req, res, next) => {
  deleteComment(req, res).catch(next)
}) // DELETE /api/blog/admin/comments/:id - Deletar comentário

// ==================== ROTAS PÚBLICAS COM :slug ====================
// IMPORTANTE: Estas rotas usam parâmetros dinâmicos e DEVEM vir DEPOIS das rotas /admin/*

// Incremento de visualização
router.post("/:slug/view", (req, res, next) => {
  console.log('🔍 Rota POST /:slug/view capturada:', req.params.slug, req.url)
  incrementPostView(req, res).catch(next)
}) // POST /api/blog/:slug/view - Incrementar visualização

// Likes
router.post("/:slug/like", (req, res, next) => {
  toggleLike(req, res).catch(next)
}) // POST /api/blog/:slug/like - Curtir/descurtir
router.get("/:slug/like/:visitorId", (req, res, next) => {
  checkLikeStatus(req, res).catch(next)
}) // GET /api/blog/:slug/like/:visitorId - Verificar status

// Comentários públicos
router.post("/:slug/comments", (req, res, next) => {
  addComment(req, res).catch(next)
}) // POST /api/blog/:slug/comments - Adicionar comentário
router.get("/:slug/comments", (req, res, next) => {
  getComments(req, res).catch(next)
}) // GET /api/blog/:slug/comments - Listar comentários aprovados

// ==================== ROTA GENÉRICA - DEVE SER A ÚLTIMA! ====================
// Esta rota captura qualquer slug, então DEVE vir por último
router.get("/:slug", getPostBySlug) // GET /api/blog/:slug - Post individual

export default router

