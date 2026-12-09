import * as bcrypt from "bcryptjs"
import type { Response } from "express"
import User from "../models/User"
import Patient from "../models/Patient"
import Session from "../models/Session"
import type { AuthRequest } from "../middleware/auth"

// @desc    Change user password (admin)
// @route   PUT /api/users/:id/password
// @access  Private (Admin)
export const changeUserPassword = async (req: AuthRequest, res: Response) => {
  try {
    const { password } = req.body;
    if (!password || typeof password !== "string" || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "A nova senha deve ter pelo menos 6 caracteres."
      });
    }
    const user = await User.findById(req.params.id).select("+password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Usuário não encontrado",
      });
    }
    
    // Hash da senha manualmente
    const rounds = Number.parseInt(process.env.BCRYPT_ROUNDS || "12");
    const hashedPassword = await bcrypt.hash(password, rounds);
    
    // Usar findByIdAndUpdate para evitar validações desnecessárias
    await User.findByIdAndUpdate(
      req.params.id, 
      { password: hashedPassword },
      { 
        runValidators: false, // Desabilita validadores para esta operação
        validateBeforeSave: false // Também desabilita validação antes de salvar
      }
    );
    
    return res.status(200).json({
      success: true,
      message: "Senha atualizada com sucesso."
    });
  } catch (error) {
    console.error("Change user password error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// @desc    Get all users (psychologists)
// @route   GET /api/users
// @access  Private (Admin)
export const getUsers = async (req: AuthRequest, res: Response) => {
  try {
    const { page = 1, limit = 10, role, search } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Build query
    const query: any = {}

    if (role) {
      query.role = role
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { crp: { $regex: search, $options: "i" } },
      ]
    }

    const users = await User.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit))

    const total = await User.countDocuments(query)

    return res.status(200).json({
      success: true,
      data: {
        users,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
        },
      },
    })
  } catch (error) {
    console.error("Get users error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Get single user
// @route   GET /api/users/:id
// @access  Private (Admin)
export const getUser = async (req: AuthRequest, res: Response) => {
  try {
    const user = await User.findById(req.params.id)

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Usuário não encontrado",
      })
    }

    return res.status(200).json({
      success: true,
      data: { user },
    })
  } catch (error) {
    console.error("Get user error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Create new user
// @route   POST /api/users
// @access  Private (Admin)
export const createUser = async (req: AuthRequest, res: Response) => {
  try {
  const { name, email, password, role, profession, crp, professionalRegistration, specialization, lgpdConsent, phone } = req.body

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() })
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "Usuário já existe com este email",
      })
    }

    // Padroniza e garante o consentimento LGPD
    const now = new Date();
    const consent: any = {
      dataProcessingConsent: lgpdConsent?.dataProcessingConsent === true,
      consentDate: lgpdConsent?.consentDate ? new Date(lgpdConsent.consentDate) : now,
      ipAddress: lgpdConsent?.ipAddress || req.ip || req.headers['x-forwarded-for'] || 'unknown',
    };

    // Determine profession from role if not provided
    const userProfession = profession || (role !== "admin" ? role : undefined);

    // Create user data (senha será hasheada automaticamente pelo middleware pre('save'))
    const userData: any = {
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: password, // Senha em texto plano - será hasheada pelo modelo
      role,
      profession: userProfession,
      isActive: true,
      lgpdConsent: consent,
      phone: phone ? phone.trim() : undefined,
      specialization: specialization?.trim(),
    }

    // Handle professional registration based on profession
    if (role !== "admin") {
      // Use professionalRegistration if provided, otherwise fallback to crp for psychologists
      let registration = professionalRegistration || crp;
      
      // Registro profissional não é mais obrigatório - apenas valida formato se fornecido
      if (registration && registration.trim()) {
        // Normalizar registro (trim e remover espaços extras)
        registration = registration.trim().replace(/\s+/g, ' ');
        
        // Normalizar barra (garantir que seja /)
        registration = registration.replace(/&#x2F;|&#47;|&frasl;|\\u002F|\\u2215|\\x2F|\\x2f|\u002F|\u2215|\x2F|\x2f/g, '/');
        
        userData.professionalRegistration = registration;
        
        // For backward compatibility, also set crp for psychologists
        if (userProfession === "psychologist" || role === "psychologist") {
          userData.crp = registration;
        }
      }
    }

    const user = await User.create(userData)

    // Invalidar cache de usuário (login) para o novo usuário
    try {
      // Importa invalidateUserCache dinamicamente para evitar dependência circular
      const { invalidateUserCache } = await import("./authController")
      // Garante que user._id é string
      const userId = typeof user._id === 'string' ? user._id : user._id?.toString?.() || String(user._id)
      invalidateUserCache(userId)
    } catch (err) {
      console.error("[CACHE] Falha ao invalidar cache após criar usuário:", err)
    }

    return res.status(201).json({
      success: true,
      message: "Usuário criado com sucesso",
      user,
    })
  } catch (error) {
    console.error("Create user error:", error)

    if ((error as any).code === 11000) {
      return res.status(400).json({
        success: false,
        message: "Email já está em uso",
      })
    }

    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Update user
// @route   PUT /api/users/:id
// @access  Private (Admin)
export const updateUser = async (req: AuthRequest, res: Response) => {
  try {
    // Remove campos de LGPD dos dados de atualização para evitar conflitos
    const { password, lgpdConsent, ...updateData } = req.body;
    
    // Adiciona/atualiza telefone se enviado
    if (typeof updateData.phone === 'string') {
      updateData.phone = updateData.phone.trim();
    }
    
    // Handle profession and professional registration
    if (updateData.role && updateData.role !== "admin") {
      // Determine profession from role if not provided
      if (!updateData.profession) {
        updateData.profession = updateData.role;
      }

      // Handle professional registration
      const registration = updateData.professionalRegistration || updateData.crp;
      if (registration) {
        updateData.professionalRegistration = registration.trim();
        
        // For psychologists, also update crp for backward compatibility
        if (updateData.role === "psychologist" || updateData.profession === "psychologist") {
          updateData.crp = String(registration).replace(/&#x2F;|&#47;|&frasl;|&frasl;|\\u002F|\\u2215|\\x2F|\\x2f|\u002F|\u2215|\x2F|\x2f|\//g, '/');
        }
      }
    } else if (updateData.role === "admin") {
      // Clear professional fields for admin
      updateData.profession = undefined;
      updateData.professionalRegistration = undefined;
      updateData.crp = undefined;
      updateData.specialization = undefined;
    }

    // Hash da senha se foi fornecida (findByIdAndUpdate não dispara pre('save'))
    if (password && password.trim()) {
      const rounds = Number.parseInt(process.env.BCRYPT_ROUNDS || "12");
      updateData.password = await bcrypt.hash(password.trim(), rounds);
      console.log("[DEBUG] Senha hasheada para update:", updateData.password);
    }

    // Sempre atualiza o consentimento LGPD se enviado
    if (lgpdConsent) {
      updateData.lgpdConsent = {
        dataProcessingConsent: lgpdConsent.dataProcessingConsent === true,
        consentDate: lgpdConsent.consentDate ? new Date(lgpdConsent.consentDate) : new Date(),
        ipAddress: lgpdConsent.ipAddress || req.ip || req.headers['x-forwarded-for'] || 'unknown',
      };
    }

    // Remover campos undefined, null ou vazios do updateData para não sobrescrever dados existentes
    Object.keys(updateData).forEach(key => {
      if (updateData[key] === undefined || updateData[key] === null || updateData[key] === '') {
        delete updateData[key];
      }
    });

    console.log("[DEBUG] updateData final:", Object.keys(updateData));

    const user = await User.findByIdAndUpdate(
      req.params.id, 
      updateData, 
      { 
        new: true, 
        runValidators: false // Desabilita validadores para evitar conflitos de LGPD
      }
    )

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Usuário não encontrado",
      })
    }

    return res.status(200).json({
      success: true,
      message: "Usuário atualizado com sucesso",
      data: { user },
    })
  } catch (error) {
    console.error("Update user error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Delete user
// @route   DELETE /api/users/:id
// @access  Private (Admin)
export const deleteUser = async (req: AuthRequest, res: Response) => {
  try {
    const user = await User.findById(req.params.id)

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Usuário não encontrado",
      })
    }

    // Check if psychologist has patients or sessions
    if (user.role === "psychologist") {
      const [patientsCount, sessionsCount] = await Promise.all([
        Patient.countDocuments({ psychologistId: user._id }),
        Session.countDocuments({ psychologistId: user._id }),
      ])

      if (patientsCount > 0 || sessionsCount > 0) {
        // Instead of deleting, deactivate the user using findByIdAndUpdate to bypass validation
        await User.findByIdAndUpdate(user._id, { isActive: false }, { runValidators: false })

        return res.status(200).json({
          success: true,
          message: "Usuário desativado com sucesso (possui dados associados)",
        })
      }
    }

    // If no associated data, can safely delete
    await User.findByIdAndDelete(user._id)

    return res.status(200).json({
      success: true,
      message: "Usuário removido com sucesso",
    })
  } catch (error) {
    console.error("Delete user error:", error)
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}

// @desc    Get psychologists history
// @route   GET /api/users/history
// @access  Private (Admin)
export const getPsychologistsHistory = async (req: AuthRequest, res: Response) => {
  try {
    const { name, email, crp, startDate, endDate } = req.query;
    const query: any = { role: "psychologist" };
    if (name) query.name = { $regex: name, $options: "i" };
    if (email) query.email = { $regex: email, $options: "i" };
    if (crp) query.crp = { $regex: crp, $options: "i" };
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate as string);
      if (endDate) query.createdAt.$lte = new Date(endDate as string);
    }

    const psychologists = await User.find(query)
      .select("-password")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: { psychologists },
    });
  } catch (error) {
    console.error("Get psychologists history error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};
