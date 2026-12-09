import { Request, Response } from "express"
import { BlogPost, IBlogPost } from "../models/BlogPost"
import { BlogComment } from "../models/BlogComment"
import { BlogLike } from "../models/BlogLike"
import User from "../models/User"
import { getGoogleDriveImageService } from "../services/googleDriveImageService"
import { formatBlogContent } from "../utils/blogContentFormatter"

// GET /api/blog - Listar posts públicos (apenas published)
export const getPublishedPosts = async (req: Request, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1
    const limit = parseInt(req.query.limit as string) || 10
    const category = req.query.category as string
    const tag = req.query.tag as string
    const search = req.query.search as string

    const skip = (page - 1) * limit

    // Construir query
    const query: any = { status: "published" }

    if (category) {
      query.category = category
    }

    if (tag) {
      query.tags = { $in: [tag] }
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: "i" } },
        { excerpt: { $regex: search, $options: "i" } },
        { content: { $regex: search, $options: "i" } },
      ]
    }

    const posts = await BlogPost.find(query)
      .populate("author", "name email")
      .sort({ publishedAt: -1 })
      .skip(skip)
      .limit(limit)
      .select("-content") // Não retornar conteúdo completo na listagem

    const total = await BlogPost.countDocuments(query)

    res.json({
      success: true,
      data: posts,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    })
  } catch (error: any) {
    console.error("Erro ao buscar posts:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao buscar posts do blog",
      error: error.message,
    })
  }
}

// GET /api/blog/:slug - Buscar post por slug (público)
export const getPostBySlug = async (req: Request, res: Response): Promise<void> => {
  try {
    const { slug } = req.params

    const post = await BlogPost.findOne({ slug, status: "published" })
      .populate("author", "name email profession")

    if (!post) {
      res.status(404).json({
        success: false,
        message: "Post não encontrado",
      })
      return
    }

    // Não incrementar visualizações aqui - será feito em endpoint separado
    // Isso evita contar múltiplos refreshes do mesmo usuário

    res.json({
      success: true,
      data: post,
    })
  } catch (error: any) {
    console.error("Erro ao buscar post:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao buscar post",
      error: error.message,
    })
  }
}

// POST /api/blog/:slug/view - Incrementar visualização (público)
export const incrementPostView = async (req: Request, res: Response): Promise<void> => {
  try {
    const { slug } = req.params
    console.log('📊 incrementPostView chamado com slug:', slug)
    console.log('📊 Método HTTP:', req.method)
    console.log('📊 URL completa:', req.url)

    const post = await BlogPost.findOne({ slug, status: "published" })

    if (!post) {
      console.log('❌ Post não encontrado para slug:', slug)
      res.status(404).json({
        success: false,
        message: "Post não encontrado",
      })
      return
    }

    // Incrementar visualizações
    post.views += 1
    await post.save()

    console.log('✅ Visualização incrementada para post:', post.title, 'Total:', post.views)

    res.json({
      success: true,
      message: "Visualização registrada",
      data: {
        views: post.views,
      },
    })
  } catch (error: any) {
    console.error("Erro ao incrementar visualização:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao incrementar visualização",
      error: error.message,
    })
  }
}

// GET /api/blog/admin/posts - Listar todos os posts (admin/editor)
export const getAllPosts = async (req: Request, res: Response): Promise<void> => {
  try {
    // Verificar se usuário está autenticado e é admin ou tem permissão
    const userId = (req as any).user?.id
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Não autorizado",
      })
      return
    }

    const user = await User.findById(userId)
    if (!user || user.role !== "admin") {
      res.status(403).json({
        success: false,
        message: "Acesso negado. Apenas administradores podem acessar.",
      })
      return
    }

    const page = parseInt(req.query.page as string) || 1
    const limit = parseInt(req.query.limit as string) || 20
    const status = req.query.status as string
    const skip = (page - 1) * limit

    const query: any = {}
    if (status) {
      query.status = status
    }

    // Se não for admin, mostrar apenas posts do próprio autor
    if (user.role !== "admin") {
      query.author = userId
    }

    const posts = await BlogPost.find(query)
      .populate("author", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)

    const total = await BlogPost.countDocuments(query)

    res.json({
      success: true,
      data: posts,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    })
  } catch (error: any) {
    console.error("Erro ao buscar posts:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao buscar posts",
      error: error.message,
    })
  }
}

// GET /api/blog/admin/posts/:id - Buscar post por ID (admin/editor)
export const getPostById = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.id
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Não autorizado",
      })
      return
    }

    const user = await User.findById(userId)
    if (!user) {
      res.status(401).json({
        success: false,
        message: "Usuário não encontrado",
      })
      return
    }

    const post = await BlogPost.findById(req.params.id).populate("author", "name email")

    if (!post) {
      res.status(404).json({
        success: false,
        message: "Post não encontrado",
      })
      return
    }

    // Verificar se é o autor ou admin
    if (user.role !== "admin" && post.author.toString() !== userId) {
      res.status(403).json({
        success: false,
        message: "Acesso negado",
      })
      return
    }

    res.json({
      success: true,
      data: post,
    })
  } catch (error: any) {
    console.error("Erro ao buscar post:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao buscar post",
      error: error.message,
    })
  }
}

// POST /api/blog/admin/posts - Criar novo post
export const createPost = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.id
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Não autorizado",
      })
      return
    }

    const user = await User.findById(userId)
    if (!user || user.role !== "admin") {
      res.status(403).json({
        success: false,
        message: "Acesso negado. Apenas administradores podem criar posts.",
      })
      return
    }

    const {
      title,
      slug,
      excerpt,
      content,
      featuredImage,
      thumbnailPositionX,
      thumbnailPositionY,
      thumbnailZoom,
      category,
      tags,
      status,
      seoTitle,
      seoDescription,
      seoKeywords,
    } = req.body

    // Validar campos obrigatórios
    if (!title || !excerpt || !content || !category) {
      res.status(400).json({
        success: false,
        message: "Título, resumo, conteúdo e categoria são obrigatórios",
      })
      return
    }

    // Validar tamanho do resumo (máximo 500 caracteres)
    if (excerpt.length > 500) {
      res.status(400).json({
        success: false,
        message: `Resumo muito longo (${excerpt.length} caracteres). Máximo permitido: 500 caracteres.`,
      })
      return
    }

    // Gerar slug válido (sem acentos e caracteres especiais)
    const generateValidSlug = (text: string): string => {
      return text
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "") // Remove acentos
        .replace(/[^a-z0-9]+/g, "-") // Substitui espaços e caracteres especiais por hífen
        .replace(/^-+|-+$/g, "") // Remove hífens do início e fim
        .replace(/-+/g, "-") // Remove hífens duplicados
    }

    const finalSlug = slug ? generateValidSlug(slug) : generateValidSlug(title)

    // Validar formato do slug
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(finalSlug)) {
      res.status(400).json({
        success: false,
        message: "Slug inválido. Use apenas letras, números e hífens.",
      })
      return
    }

    // Verificar se slug já existe
    const existingSlug = await BlogPost.findOne({ slug: finalSlug })
    if (existingSlug) {
      res.status(400).json({
        success: false,
        message: "Slug já existe. Escolha outro.",
      })
      return
    }

    // Debug: verificar o conteúdo recebido
    console.log('🔍 Backend createPost - conteúdo recebido:');
    console.log('  - Tipo:', typeof content);
    console.log('  - Primeiros 500 chars:', content.substring(0, 500));
    console.log('  - Tem HTML?', /<(p|h[1-6]|ul|ol|li)[\s>]/i.test(content));
    console.log('  - Tamanho:', content.length);
    
    // Formatar conteúdo automaticamente antes de salvar
    // Para conteúdo muito grande (> 50KB), pular formatação adicional para evitar timeout
    let formattedContent: string
    if (content.length > 50000) {
      console.log('⚠️ Conteúdo muito grande, pulando formatação adicional');
      formattedContent = content
    } else {
      formattedContent = formatBlogContent(content);
    }
    
    console.log('  - Após formatBlogContent (primeiros 500 chars):', formattedContent.substring(0, 500));
    console.log('  - Tem HTML após formatar?', /<(p|h[1-6]|ul|ol|li)[\s>]/i.test(formattedContent));

    const postData: any = {
      title,
      slug: finalSlug,
      excerpt,
      content: formattedContent,
      author: userId,
      category,
      tags: tags || [],
      status: status || "draft",
      seoTitle,
      seoDescription,
      seoKeywords: seoKeywords || [],
    }

    if (featuredImage) {
      postData.featuredImage = featuredImage
    }
    
    // Adicionar configurações de thumbnail se fornecidas
    if (thumbnailPositionX !== undefined) postData.thumbnailPositionX = thumbnailPositionX
    if (thumbnailPositionY !== undefined) postData.thumbnailPositionY = thumbnailPositionY
    if (thumbnailZoom !== undefined) postData.thumbnailZoom = thumbnailZoom

    // Se status for published, definir publishedAt
    if (postData.status === "published") {
      postData.publishedAt = new Date()
    }

    const post = await BlogPost.create(postData)

    res.status(201).json({
      success: true,
      message: "Post criado com sucesso",
      data: post,
    })
  } catch (error: any) {
    console.error("Erro ao criar post:", error)
    
    // Tratar erros de validação do Mongoose
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e: any) => e.message)
      res.status(400).json({
        success: false,
        message: "Erro de validação: " + messages.join(", "),
        error: error.message,
      })
      return
    }
    
    res.status(500).json({
      success: false,
      message: "Erro ao criar post",
      error: error.message,
    })
  }
}

// PUT /api/blog/admin/posts/:id - Atualizar post
export const updatePost = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.id
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Não autorizado",
      })
      return
    }

    const user = await User.findById(userId)
    if (!user) {
      res.status(401).json({
        success: false,
        message: "Usuário não encontrado",
      })
      return
    }

    const post = await BlogPost.findById(req.params.id)
    if (!post) {
      res.status(404).json({
        success: false,
        message: "Post não encontrado",
      })
      return
    }

    // Verificar se é o autor ou admin
    if (user.role !== "admin" && post.author.toString() !== userId) {
      res.status(403).json({
        success: false,
        message: "Acesso negado. Você só pode editar seus próprios posts.",
      })
      return
    }

    const {
      title,
      slug,
      excerpt,
      content,
      featuredImage,
      thumbnailPositionX,
      thumbnailPositionY,
      thumbnailZoom,
      category,
      tags,
      status,
      seoTitle,
      seoDescription,
      seoKeywords,
    } = req.body

    // Validar tamanho do resumo se fornecido
    if (excerpt && excerpt.length > 500) {
      res.status(400).json({
        success: false,
        message: `Resumo muito longo (${excerpt.length} caracteres). Máximo permitido: 500 caracteres.`,
      })
      return
    }

    // Helper para gerar slug válido
    const generateValidSlug = (text: string): string => {
      return text
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "") // Remove acentos
        .replace(/[^a-z0-9]+/g, "-") // Substitui espaços e caracteres especiais por hífen
        .replace(/^-+|-+$/g, "") // Remove hífens do início e fim
        .replace(/-+/g, "-") // Remove hífens duplicados
    }

    // Atualizar campos
    if (title) post.title = title
    if (slug) {
      const validSlug = generateValidSlug(slug)
      
      // Verificar se slug já existe em outro post
      const existingSlug = await BlogPost.findOne({ slug: validSlug, _id: { $ne: post._id } })
      if (existingSlug) {
        res.status(400).json({
          success: false,
          message: "Slug já existe. Escolha outro.",
        })
        return
      }
      post.slug = validSlug
    }
    if (excerpt) post.excerpt = excerpt
    if (content) {
      // Debug: verificar o conteúdo recebido
      console.log('🔍 Backend updatePost - conteúdo recebido:');
      console.log('  - Tipo:', typeof content);
      console.log('  - Primeiros 500 chars:', content.substring(0, 500));
      console.log('  - Tem HTML?', /<(p|h[1-6]|ul|ol|li)[\s>]/i.test(content));
      console.log('  - Tamanho:', content.length);
      
      // Formatar conteúdo automaticamente antes de salvar
      // Para conteúdo muito grande (> 50KB), pular formatação adicional
      if (content.length > 50000) {
        console.log('⚠️ Conteúdo muito grande, pulando formatação adicional');
        post.content = content
      } else {
        post.content = formatBlogContent(content)
      }
      
      console.log('  - Após formatBlogContent (primeiros 500 chars):', post.content.substring(0, 500));
      console.log('  - Tem HTML após formatar?', /<(p|h[1-6]|ul|ol|li)[\s>]/i.test(post.content));
    }
    if (featuredImage !== undefined) post.featuredImage = featuredImage
    if (category) post.category = category
    if (tags) post.tags = tags
    if (status) {
      post.status = status
      // Se mudou para published e não tem publishedAt, definir agora
      if (status === "published" && !post.publishedAt) {
        post.publishedAt = new Date()
      }
    }
    if (seoTitle !== undefined) post.seoTitle = seoTitle
    if (seoDescription !== undefined) post.seoDescription = seoDescription
    if (seoKeywords !== undefined) post.seoKeywords = seoKeywords
    
    // Atualizar configurações de thumbnail
    if (thumbnailPositionX !== undefined) post.thumbnailPositionX = thumbnailPositionX
    if (thumbnailPositionY !== undefined) post.thumbnailPositionY = thumbnailPositionY
    if (thumbnailZoom !== undefined) post.thumbnailZoom = thumbnailZoom

    await post.save()

    res.json({
      success: true,
      message: "Post atualizado com sucesso",
      data: post,
    })
  } catch (error: any) {
    console.error("Erro ao atualizar post:", error)
    
    // Tratar erros de validação do Mongoose
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e: any) => e.message)
      res.status(400).json({
        success: false,
        message: "Erro de validação: " + messages.join(", "),
        error: error.message,
      })
      return
    }
    
    res.status(500).json({
      success: false,
      message: "Erro ao atualizar post",
      error: error.message,
    })
  }
}

// DELETE /api/blog/admin/posts/:id - Deletar post
export const deletePost = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.id
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Não autorizado",
      })
      return
    }

    const user = await User.findById(userId)
    if (!user) {
      res.status(401).json({
        success: false,
        message: "Usuário não encontrado",
      })
      return
    }

    const post = await BlogPost.findById(req.params.id)
    if (!post) {
      res.status(404).json({
        success: false,
        message: "Post não encontrado",
      })
      return
    }

    // Apenas admin pode deletar qualquer post, autor pode deletar seus próprios
    if (user.role !== "admin" && post.author.toString() !== userId) {
      res.status(403).json({
        success: false,
        message: "Acesso negado. Você só pode deletar seus próprios posts.",
      })
      return
    }

    await BlogPost.findByIdAndDelete(req.params.id)

    res.json({
      success: true,
      message: "Post deletado com sucesso",
    })
  } catch (error: any) {
    console.error("Erro ao deletar post:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao deletar post",
      error: error.message,
    })
  }
}

// GET /api/blog/categories - Listar categorias disponíveis
export const getCategories = async (req: Request, res: Response): Promise<void> => {
  try {
    const categories = await BlogPost.distinct("category", { status: "published" })
    res.json({
      success: true,
      data: categories,
    })
  } catch (error: any) {
    console.error("Erro ao buscar categorias:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao buscar categorias",
      error: error.message,
    })
  }
}

// GET /api/blog/tags - Listar tags disponíveis
export const getTags = async (req: Request, res: Response): Promise<void> => {
  try {
    const posts = await BlogPost.find({ status: "published" }).select("tags")
    const allTags = posts.flatMap((post) => post.tags)
    const uniqueTags = [...new Set(allTags)].sort()

    res.json({
      success: true,
      data: uniqueTags,
    })
  } catch (error: any) {
    console.error("Erro ao buscar tags:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao buscar tags",
      error: error.message,
    })
  }
}

// POST /api/blog/admin/upload-image - Upload de imagem para blog
export const uploadBlogImage = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.id
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Não autorizado",
      })
      return
    }

    const user = await User.findById(userId)
    if (!user || user.role !== "admin") {
      res.status(403).json({
        success: false,
        message: "Acesso negado. Apenas administradores podem fazer upload de imagens.",
      })
      return
    }

    if (!req.file) {
      res.status(400).json({
        success: false,
        message: "Nenhuma imagem fornecida",
      })
      return
    }

    // Tentar usar Google Drive primeiro
    const driveService = getGoogleDriveImageService()
    
    console.log(`🔍 Google Drive configurado? ${driveService.isConfigured()}`);
    
    if (driveService.isConfigured()) {
      try {
        console.log(`📤 Iniciando upload para Google Drive: ${req.file.originalname} (${(req.file.size / 1024).toFixed(2)} KB)`);
        
        // Upload para Google Drive
        const result = await driveService.uploadImage(
          req.file.buffer,
          req.file.originalname,
          req.file.mimetype
        )

        console.log(`✅ Upload concluído! URL: ${result.webContentLink}`);

        res.json({
          success: true,
          message: "Imagem enviada para Google Drive com sucesso",
          data: {
            url: result.webContentLink, // URL direta para a imagem
            fileId: result.fileId,
            filename: req.file.originalname,
            size: req.file.size,
            mimetype: req.file.mimetype,
            storage: 'google-drive',
          },
        })
        return
      } catch (driveError: any) {
        console.error("❌ Erro ao fazer upload para Google Drive:", driveError)
        console.error("❌ Stack:", driveError.stack)
        // Fallback para sistema de arquivos local (se não for Vercel)
        if (process.env.VERCEL) {
          res.status(500).json({
            success: false,
            message: "Erro ao fazer upload para Google Drive. Verifique as configurações.",
            error: driveError.message,
          })
          return
        }
      }
    } else {
      console.warn("⚠️ Google Drive não está configurado");
    }

    // Fallback: salvar localmente (apenas se não for Vercel)
    if (process.env.VERCEL) {
      res.status(503).json({
        success: false,
        message: "Google Drive não configurado. Configure as variáveis GOOGLE_DRIVE_* no .env",
        error: "Servidor serverless não suporta armazenamento local",
      })
      return
    }

    // Sistema de arquivos local (desenvolvimento/local)
    const protocol = req.protocol || (req.secure ? "https" : "http")
    const host = req.get("host") || "localhost:5000"
    const baseUrl = process.env.BACKEND_URL || `${protocol}://${host}`
    const imageUrl = `${baseUrl}/uploads/blog/${req.file.filename}`

    res.json({
      success: true,
      message: "Imagem enviada com sucesso (armazenamento local)",
      data: {
        url: imageUrl,
        filename: req.file.filename,
        size: req.file.size,
        mimetype: req.file.mimetype,
        storage: 'local',
      },
    })
  } catch (error: any) {
    console.error("Erro ao fazer upload de imagem:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao fazer upload de imagem",
      error: error.message,
    })
  }
}

// ==================== LIKES ====================

// POST /api/blog/:slug/like - Curtir post
export const toggleLike = async (req: Request, res: Response): Promise<void> => {
  try {
    const { slug } = req.params
    const { visitorId } = req.body

    if (!visitorId) {
      res.status(400).json({
        success: false,
        message: "ID do visitante é obrigatório",
      })
      return
    }

    const post = await BlogPost.findOne({ slug, status: "published" })
    if (!post) {
      res.status(404).json({
        success: false,
        message: "Post não encontrado",
      })
      return
    }

    // Verificar se já curtiu
    const existingLike = await BlogLike.findOne({ post: post._id, visitorId })

    if (existingLike) {
      // Remover like
      await BlogLike.deleteOne({ _id: existingLike._id })
      post.likesCount = Math.max(0, post.likesCount - 1)
      await post.save()

      res.json({
        success: true,
        message: "Curtida removida",
        data: {
          liked: false,
          likesCount: post.likesCount,
        },
      })
    } else {
      // Adicionar like
      const ipAddress = req.ip || req.connection.remoteAddress
      const userAgent = req.get("User-Agent")

      await BlogLike.create({
        post: post._id,
        visitorId,
        ipAddress,
        userAgent,
      })

      post.likesCount += 1
      await post.save()

      res.json({
        success: true,
        message: "Curtida adicionada",
        data: {
          liked: true,
          likesCount: post.likesCount,
        },
      })
    }
  } catch (error: any) {
    console.error("Erro ao processar like:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao processar curtida",
      error: error.message,
    })
  }
}

// GET /api/blog/:slug/like/:visitorId - Verificar se já curtiu
export const checkLikeStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const { slug, visitorId } = req.params

    const post = await BlogPost.findOne({ slug, status: "published" })
    if (!post) {
      res.status(404).json({
        success: false,
        message: "Post não encontrado",
      })
      return
    }

    const existingLike = await BlogLike.findOne({ post: post._id, visitorId })

    res.json({
      success: true,
      data: {
        liked: !!existingLike,
        likesCount: post.likesCount,
      },
    })
  } catch (error: any) {
    console.error("Erro ao verificar like:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao verificar curtida",
      error: error.message,
    })
  }
}

// ==================== COMENTÁRIOS ====================

// POST /api/blog/:slug/comments - Adicionar comentário
export const addComment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { slug } = req.params
    const { authorName, authorEmail, content, parentCommentId } = req.body

    // Validar campos obrigatórios
    if (!authorName || !authorEmail || !content) {
      res.status(400).json({
        success: false,
        message: "Nome, email e conteúdo são obrigatórios",
      })
      return
    }

    const post = await BlogPost.findOne({ slug, status: "published" })
    if (!post) {
      res.status(404).json({
        success: false,
        message: "Post não encontrado",
      })
      return
    }

    // Criar comentário
    const comment = await BlogComment.create({
      post: post._id,
      authorName,
      authorEmail,
      content,
      parentComment: parentCommentId || null,
      status: "pending", // Comentários precisam ser aprovados
    })

    // Se for resposta, adicionar ao comentário pai
    if (parentCommentId) {
      await BlogComment.findByIdAndUpdate(parentCommentId, {
        $push: { replies: comment._id },
      })
    }

    res.status(201).json({
      success: true,
      message: "Comentário enviado para moderação",
      data: {
        id: comment._id,
        authorName: comment.authorName,
        content: comment.content,
        status: comment.status,
        createdAt: comment.createdAt,
      },
    })
  } catch (error: any) {
    console.error("Erro ao adicionar comentário:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao adicionar comentário",
      error: error.message,
    })
  }
}

// GET /api/blog/:slug/comments - Listar comentários aprovados
export const getComments = async (req: Request, res: Response): Promise<void> => {
  try {
    const { slug } = req.params
    const page = parseInt(req.query.page as string) || 1
    const limit = parseInt(req.query.limit as string) || 20
    const skip = (page - 1) * limit

    const post = await BlogPost.findOne({ slug, status: "published" })
    if (!post) {
      res.status(404).json({
        success: false,
        message: "Post não encontrado",
      })
      return
    }

    // Buscar apenas comentários aprovados e que não são respostas
    const comments = await BlogComment.find({
      post: post._id,
      status: "approved",
      parentComment: null,
    })
      .populate({
        path: "replies",
        match: { status: "approved" },
        select: "authorName content createdAt",
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select("authorName content createdAt replies")

    const total = await BlogComment.countDocuments({
      post: post._id,
      status: "approved",
      parentComment: null,
    })

    res.json({
      success: true,
      data: comments,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    })
  } catch (error: any) {
    console.error("Erro ao buscar comentários:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao buscar comentários",
      error: error.message,
    })
  }
}

// ==================== ADMIN: MODERAÇÃO DE COMENTÁRIOS ====================

// GET /api/blog/admin/comments - Listar todos os comentários (admin)
export const getAllComments = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.id
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Não autorizado",
      })
      return
    }

    const user = await User.findById(userId)
    if (!user || user.role !== "admin") {
      res.status(403).json({
        success: false,
        message: "Acesso negado",
      })
      return
    }

    const page = parseInt(req.query.page as string) || 1
    const limit = parseInt(req.query.limit as string) || 20
    const status = req.query.status as string
    const skip = (page - 1) * limit

    const query: any = {}
    if (status) {
      query.status = status
    }

    const comments = await BlogComment.find(query)
      .populate("post", "title slug")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)

    const total = await BlogComment.countDocuments(query)

    res.json({
      success: true,
      data: comments,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    })
  } catch (error: any) {
    console.error("Erro ao buscar comentários:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao buscar comentários",
      error: error.message,
    })
  }
}

// PUT /api/blog/admin/comments/:id/status - Aprovar/Rejeitar comentário
export const updateCommentStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.id
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Não autorizado",
      })
      return
    }

    const user = await User.findById(userId)
    if (!user || user.role !== "admin") {
      res.status(403).json({
        success: false,
        message: "Acesso negado",
      })
      return
    }

    const { id } = req.params
    const { status } = req.body

    if (!["approved", "rejected"].includes(status)) {
      res.status(400).json({
        success: false,
        message: "Status inválido. Use 'approved' ou 'rejected'",
      })
      return
    }

    const comment = await BlogComment.findById(id)
    if (!comment) {
      res.status(404).json({
        success: false,
        message: "Comentário não encontrado",
      })
      return
    }

    const wasApproved = comment.status === "approved"
    comment.status = status
    await comment.save()

    // Atualizar contagem de comentários no post
    const post = await BlogPost.findById(comment.post)
    if (post) {
      if (status === "approved" && !wasApproved) {
        post.commentsCount += 1
      } else if (status !== "approved" && wasApproved) {
        post.commentsCount = Math.max(0, post.commentsCount - 1)
      }
      await post.save()
    }

    res.json({
      success: true,
      message: `Comentário ${status === "approved" ? "aprovado" : "rejeitado"} com sucesso`,
      data: comment,
    })
  } catch (error: any) {
    console.error("Erro ao atualizar status do comentário:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao atualizar status do comentário",
      error: error.message,
    })
  }
}

// DELETE /api/blog/admin/comments/:id - Deletar comentário
export const deleteComment = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.id
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Não autorizado",
      })
      return
    }

    const user = await User.findById(userId)
    if (!user || user.role !== "admin") {
      res.status(403).json({
        success: false,
        message: "Acesso negado",
      })
      return
    }

    const { id } = req.params

    const comment = await BlogComment.findById(id)
    if (!comment) {
      res.status(404).json({
        success: false,
        message: "Comentário não encontrado",
      })
      return
    }

    // Se era aprovado, decrementar contagem
    if (comment.status === "approved") {
      await BlogPost.findByIdAndUpdate(comment.post, {
        $inc: { commentsCount: -1 },
      })
    }

    // Remover referências de respostas
    if (comment.parentComment) {
      await BlogComment.findByIdAndUpdate(comment.parentComment, {
        $pull: { replies: comment._id },
      })
    }

    // Deletar respostas também
    await BlogComment.deleteMany({ parentComment: id })
    await BlogComment.deleteOne({ _id: id })

    res.json({
      success: true,
      message: "Comentário deletado com sucesso",
    })
  } catch (error: any) {
    console.error("Erro ao deletar comentário:", error)
    res.status(500).json({
      success: false,
      message: "Erro ao deletar comentário",
      error: error.message,
    })
  }
}

