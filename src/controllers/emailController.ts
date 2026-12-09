import type { Response } from "express";
import type { AuthRequest } from "../middleware/auth";
import User from "../models/User";
const { enviarEmailPersonalizado } = require("../utils/emailService");

// @desc    Enviar email personalizado para usuários
// @route   POST /api/admin/send-email
// @access  Private (Admin)
export const sendCustomEmail = async (req: AuthRequest, res: Response) => {
  try {
    const { userIds, recipientType, roleFilter, subject, message } = req.body;

    // Validações
    if (!subject || !message) {
      return res.status(400).json({
        success: false,
        message: "Assunto e mensagem são obrigatórios",
      });
    }

    if (!recipientType || !["single", "multiple", "all", "role"].includes(recipientType)) {
      return res.status(400).json({
        success: false,
        message: "Tipo de destinatário inválido. Use: 'single', 'multiple', 'role' ou 'all'",
      });
    }

    let emails: string[] = [];

    // Determinar lista de emails baseado no tipo de destinatário
    if (recipientType === "all") {
      // Buscar todos os usuários com email válido
      const allUsers = await User.find({ email: { $exists: true, $ne: "" } }).select("email name");
      emails = allUsers.map((user: any) => user.email).filter((email: string) => email);
    } else if (recipientType === "role") {
      // Buscar usuários por perfil
      if (!roleFilter) {
        return res.status(400).json({
          success: false,
          message: "Filtro de perfil é obrigatório quando o tipo de destinatário é 'role'",
        });
      }

      const users = await User.find({ 
        role: roleFilter,
        email: { $exists: true, $ne: "" } 
      }).select("email name");
      emails = users.map((user: any) => user.email).filter((email: string) => email);
    } else if (recipientType === "multiple" || recipientType === "single") {
      if (!userIds || (Array.isArray(userIds) && userIds.length === 0)) {
        return res.status(400).json({
          success: false,
          message: "IDs de usuários são obrigatórios para envio individual ou múltiplo",
        });
      }

      const userIdArray = Array.isArray(userIds) ? userIds : [userIds];
      const users = await User.find({ _id: { $in: userIdArray } }).select("email name");
      emails = users.map((user: any) => user.email).filter((email: string) => email);
    }

    if (emails.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Nenhum email válido encontrado para os usuários selecionados",
      });
    }

    // Criar template HTML do email
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${subject}</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0;">Health Area</h1>
          <p style="color: #f0f0f0; margin: 10px 0 0 0;">Sistema de Gestão para Profissionais de Saúde</p>
        </div>
        
        <div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
          <h2 style="color: #667eea; margin-top: 0;">${subject}</h2>
          
          <div style="margin: 20px 0; color: #333; white-space: pre-wrap;">
            ${message.replace(/\n/g, '<br>')}
          </div>
          
          <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
          
          <p style="margin-top: 30px; color: #666; font-size: 14px;">
            Se você tiver dúvidas, entre em contato com nosso suporte:<br>
            <a href="mailto:lembretes.healtharea@gmail.com" style="color: #667eea;">lembretes.healtharea@gmail.com</a>
          </p>
        </div>
        
        <div style="text-align: center; margin-top: 20px; color: #999; font-size: 12px;">
          <p>Este é um email enviado pela administração do Health Area.</p>
          <p>© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.</p>
        </div>
      </body>
      </html>
    `;

    // Enviar email
    await enviarEmailPersonalizado({
      emails,
      subject,
      html,
      text: message,
    });

    return res.status(200).json({
      success: true,
      message: `Email enviado com sucesso para ${emails.length} destinatário(s)`,
      data: {
        recipientsCount: emails.length,
        recipients: emails,
      },
    });
  } catch (error: any) {
    console.error("Send custom email error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Erro ao enviar email",
    });
  }
};

