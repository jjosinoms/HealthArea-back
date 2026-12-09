import type { Response } from "express";
import mongoose from "mongoose";
import type { AuthRequest } from "../middleware/auth";
import ChatForm, { type IFormQuestion } from "../models/ChatForm";
import FormResponse from "../models/FormResponse";
import Conversation from "../models/Conversation";
import Message from "../models/Message";
import ChatAccessToken from "../models/ChatAccessToken";
import Patient from "../models/Patient";
import { emitNewMessage } from "../services/socketService";

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { enviarEmailFormulario } = require("../utils/emailService");

// ========== CRIAR FORMULÁRIO ==========
// @desc    Create a new form template
// @route   POST /api/chat-forms
// @access  Private (Professional)
export const createForm = async (req: AuthRequest, res: Response) => {
  try {
    const professionalId = req.user?._id;
    const { name, description, questions, category, estimatedTime, isTemplate } = req.body;

    if (!name || !questions || questions.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Nome e pelo menos uma pergunta são obrigatórios",
      });
    }

    // Validar e ordenar perguntas
    const orderedQuestions = questions.map((q: IFormQuestion, index: number) => ({
      ...q,
      order: q.order ?? index + 1,
    }));

    const form = await ChatForm.create({
      professionalId,
      name,
      description,
      questions: orderedQuestions,
      category,
      estimatedTime,
      isTemplate: isTemplate ?? true,
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: "Formulário criado com sucesso",
      data: { form },
    });
  } catch (error) {
    console.error("Create form error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== LISTAR FORMULÁRIOS ==========
// @desc    Get all forms for the professional
// @route   GET /api/chat-forms
// @access  Private (Professional)
export const getForms = async (req: AuthRequest, res: Response) => {
  try {
    const professionalId = req.user?._id;
    const { category, isActive } = req.query;

    const query: any = { professionalId };
    if (category) query.category = category;
    if (isActive !== undefined) query.isActive = isActive === "true";

    const forms = await ChatForm.find(query)
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: { forms },
    });
  } catch (error) {
    console.error("Get forms error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== OBTER FORMULÁRIO ==========
// @desc    Get a specific form
// @route   GET /api/chat-forms/:formId
// @access  Private (Professional)
export const getForm = async (req: AuthRequest, res: Response) => {
  try {
    const professionalId = req.user?._id;
    const { formId } = req.params;

    const form = await ChatForm.findOne({
      _id: formId,
      professionalId,
    });

    if (!form) {
      return res.status(404).json({
        success: false,
        message: "Formulário não encontrado",
      });
    }

    return res.status(200).json({
      success: true,
      data: { form },
    });
  } catch (error) {
    console.error("Get form error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== ATUALIZAR FORMULÁRIO ==========
// @desc    Update a form
// @route   PUT /api/chat-forms/:formId
// @access  Private (Professional)
export const updateForm = async (req: AuthRequest, res: Response) => {
  try {
    const professionalId = req.user?._id;
    const { formId } = req.params;
    const { name, description, questions, category, estimatedTime, isActive } = req.body;

    const form = await ChatForm.findOne({
      _id: formId,
      professionalId,
    });

    if (!form) {
      return res.status(404).json({
        success: false,
        message: "Formulário não encontrado",
      });
    }

    if (name) form.name = name;
    if (description !== undefined) form.description = description;
    if (questions) {
      form.questions = questions.map((q: IFormQuestion, index: number) => ({
        ...q,
        order: q.order ?? index + 1,
      }));
    }
    if (category !== undefined) form.category = category;
    if (estimatedTime !== undefined) form.estimatedTime = estimatedTime;
    if (isActive !== undefined) form.isActive = isActive;

    await form.save();

    return res.status(200).json({
      success: true,
      message: "Formulário atualizado com sucesso",
      data: { form },
    });
  } catch (error) {
    console.error("Update form error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== DELETAR FORMULÁRIO ==========
// @desc    Delete a form (soft delete)
// @route   DELETE /api/chat-forms/:formId
// @access  Private (Professional)
export const deleteForm = async (req: AuthRequest, res: Response) => {
  try {
    const professionalId = req.user?._id;
    const { formId } = req.params;

    const form = await ChatForm.findOneAndUpdate(
      { _id: formId, professionalId },
      { isActive: false },
      { new: true }
    );

    if (!form) {
      return res.status(404).json({
        success: false,
        message: "Formulário não encontrado",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Formulário removido com sucesso",
    });
  } catch (error) {
    console.error("Delete form error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== ENVIAR FORMULÁRIO PARA PACIENTE ==========
// @desc    Send a form to a patient via conversation
// @route   POST /api/chat-forms/:formId/send
// @access  Private (Professional)
export const sendFormToPatient = async (req: AuthRequest, res: Response) => {
  try {
    const professionalId = req.user?._id;
    const { formId } = req.params;
    const { conversationId, expiresInHours, customMessage } = req.body;

    // Buscar formulário
    const form = await ChatForm.findOne({
      _id: formId,
      professionalId,
      isActive: true,
    });

    if (!form) {
      return res.status(404).json({
        success: false,
        message: "Formulário não encontrado",
      });
    }

    // Buscar conversa
    const conversation = await Conversation.findById(conversationId);
    if (!conversation || conversation.professionalId.toString() !== professionalId?.toString()) {
      return res.status(404).json({
        success: false,
        message: "Conversa não encontrada",
      });
    }

    // Calcular prazo de expiração
    const expiresAt = expiresInHours
      ? new Date(Date.now() + expiresInHours * 60 * 60 * 1000)
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 dias padrão

    // Criar resposta do formulário (pendente)
    const formResponse = await FormResponse.create({
      formId: form._id,
      conversationId,
      patientId: conversation.patientId,
      professionalId,
      formName: form.name,
      status: "pending",
      sentAt: new Date(),
      expiresAt,
    });

    // Atualizar conversa com formulário ativo
    conversation.activeFormId = form._id as mongoose.Types.ObjectId;
    conversation.formSentAt = new Date();
    await conversation.save();

    // Criar mensagem de sistema com o formulário
    const messageContent = customMessage
      ? `📋 ${customMessage}\n\n**${form.name}**${form.description ? `\n${form.description}` : ""}\n\n⏰ Prazo para responder: ${expiresAt.toLocaleDateString("pt-BR")}`
      : `📋 **Formulário Enviado: ${form.name}**${form.description ? `\n\n${form.description}` : ""}\n\n${form.estimatedTime ? `⏱️ Tempo estimado: ${form.estimatedTime} minutos\n` : ""}⏰ Prazo para responder: ${expiresAt.toLocaleDateString("pt-BR")}\n\nPor favor, preencha o formulário clicando no botão abaixo.`;

    const message = await Message.create({
      conversationId,
      senderId: professionalId,
      senderType: "professional",
      senderName: conversation.professionalName,
      content: messageContent,
      type: "form_request",
      formId: form._id,
      formResponseId: formResponse._id,
      isRead: false,
    });

    // Atualizar conversa
    conversation.lastMessage = message._id as mongoose.Types.ObjectId;
    conversation.lastMessageAt = new Date();
    conversation.unreadByPatient += 1;
    await conversation.save();

    // Emitir via WebSocket
    emitNewMessage(conversationId, {
      _id: message._id,
      conversationId,
      senderId: professionalId,
      senderType: "professional",
      senderName: conversation.professionalName,
      content: messageContent,
      type: "form_request",
      formId: form._id,
      formResponseId: formResponse._id,
      isRead: false,
      createdAt: message.createdAt,
    });

    // Enviar email de notificação para o paciente
    try {
      const patient = await Patient.findById(conversation.patientId);
      if (patient?.email) {
        // Buscar token de acesso do paciente para criar o link
        let accessToken = await ChatAccessToken.findOne({
          patientId: conversation.patientId,
          professionalId: conversation.professionalId,
        });

        // Se não encontrar, criar um novo token
        if (!accessToken) {
          console.log("📧 Token de acesso não encontrado, criando novo token para formulário");
          const tokenExpiresAt = new Date();
          tokenExpiresAt.setDate(tokenExpiresAt.getDate() + 30); // Válido por 30 dias
          
          accessToken = await ChatAccessToken.create({
            patientId: conversation.patientId,
            professionalId: conversation.professionalId,
            expiresAt: tokenExpiresAt,
            isUsed: false,
            currentUses: 0
          });
        }

        const frontendUrl = process.env.FRONTEND_URL || "http://localhost:4200";
        const linkChat = `${frontendUrl}/chat/${accessToken.token}`;

        console.log(`📧 Link do chat gerado: ${linkChat}`);

        await enviarEmailFormulario({
          nome: patient.name,
          email: patient.email,
          profissional: conversation.professionalName,
          nomeFormulario: form.name,
          descricaoFormulario: form.description,
          prazo: expiresAt.toLocaleDateString("pt-BR"),
          linkChat,
        });

        console.log(`📧 Email de formulário enviado para ${patient.email}`);
      }
    } catch (emailError) {
      // Não falhar a requisição se o email não for enviado
      console.error("Erro ao enviar email de formulário:", emailError);
    }

    return res.status(201).json({
      success: true,
      message: "Formulário enviado com sucesso",
      data: {
        formResponse,
        message,
      },
    });
  } catch (error) {
    console.error("Send form to patient error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== OBTER FORMULÁRIO PARA PACIENTE RESPONDER ==========
// @desc    Get form for patient to fill (via access token)
// @route   GET /api/chat-forms/respond/:formResponseId
// @access  Public (via patient access token)
export const getFormForPatient = async (req: AuthRequest, res: Response) => {
  try {
    const { formResponseId } = req.params;
    const { token } = req.query;

    // Verificar token de acesso
    const accessToken = await ChatAccessToken.findOne({ token });
    if (!accessToken) {
      return res.status(403).json({
        success: false,
        message: "Token de acesso inválido",
      });
    }

    // Buscar resposta do formulário
    const formResponse = await FormResponse.findById(formResponseId);
    if (!formResponse) {
      return res.status(404).json({
        success: false,
        message: "Formulário não encontrado",
      });
    }

    // Verificar se o paciente tem acesso
    if (formResponse.patientId.toString() !== accessToken.patientId.toString()) {
      return res.status(403).json({
        success: false,
        message: "Acesso negado",
      });
    }

    // Verificar se expirou
    if (formResponse.expiresAt && formResponse.expiresAt < new Date()) {
      formResponse.status = "expired";
      await formResponse.save();
      return res.status(410).json({
        success: false,
        message: "O prazo para responder este formulário expirou",
      });
    }

    // Buscar formulário original
    const form = await ChatForm.findById(formResponse.formId);
    if (!form) {
      return res.status(404).json({
        success: false,
        message: "Formulário não encontrado",
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        formResponse: {
          _id: formResponse._id,
          status: formResponse.status,
          answers: formResponse.answers,
          expiresAt: formResponse.expiresAt,
        },
        form: {
          _id: form._id,
          name: form.name,
          description: form.description,
          questions: form.questions,
          estimatedTime: form.estimatedTime,
        },
      },
    });
  } catch (error) {
    console.error("Get form for patient error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== PACIENTE RESPONDER FORMULÁRIO ==========
// @desc    Submit form response (via access token)
// @route   POST /api/chat-forms/respond/:formResponseId
// @access  Public (via patient access token)
export const submitFormResponse = async (req: AuthRequest, res: Response) => {
  try {
    const { formResponseId } = req.params;
    const { token, answers } = req.body;

    // Verificar token de acesso
    const accessToken = await ChatAccessToken.findOne({ token });
    if (!accessToken) {
      return res.status(403).json({
        success: false,
        message: "Token de acesso inválido",
      });
    }

    // Buscar resposta do formulário
    const formResponse = await FormResponse.findById(formResponseId);
    if (!formResponse) {
      return res.status(404).json({
        success: false,
        message: "Formulário não encontrado",
      });
    }

    // Verificar se o paciente tem acesso
    if (formResponse.patientId.toString() !== accessToken.patientId.toString()) {
      return res.status(403).json({
        success: false,
        message: "Acesso negado",
      });
    }

    // Verificar se já foi respondido
    if (formResponse.status === "completed") {
      return res.status(400).json({
        success: false,
        message: "Este formulário já foi respondido",
      });
    }

    // Verificar se expirou
    if (formResponse.expiresAt && formResponse.expiresAt < new Date()) {
      formResponse.status = "expired";
      await formResponse.save();
      return res.status(410).json({
        success: false,
        message: "O prazo para responder este formulário expirou",
      });
    }

    // Buscar formulário original para validação
    const form = await ChatForm.findById(formResponse.formId);
    if (!form) {
      return res.status(404).json({
        success: false,
        message: "Formulário não encontrado",
      });
    }

    // Validar respostas obrigatórias
    const requiredQuestions = form.questions.filter((q) => q.required);
    for (const question of requiredQuestions) {
      const answer = answers.find((a: any) => a.questionId === question._id?.toString());
      if (!answer || answer.answer === null || answer.answer === undefined || answer.answer === "") {
        return res.status(400).json({
          success: false,
          message: `A pergunta "${question.question}" é obrigatória`,
        });
      }
    }

    // Montar respostas com texto das perguntas
    const formattedAnswers = answers.map((a: any) => {
      const question = form.questions.find((q) => q._id?.toString() === a.questionId);
      return {
        questionId: new mongoose.Types.ObjectId(a.questionId),
        questionText: question?.question || "",
        type: question?.type || "text",
        answer: a.answer,
        // Dados do arquivo em base64 (se houver)
        fileData: a.fileData ? {
          name: a.fileData.name,
          type: a.fileData.type,
          size: a.fileData.size,
          data: a.fileData.data // Base64 string
        } : undefined,
        answeredAt: new Date(),
      };
    });

    // Atualizar resposta do formulário
    formResponse.answers = formattedAnswers;
    formResponse.status = "completed";
    formResponse.completedAt = new Date();
    if (!formResponse.startedAt) {
      formResponse.startedAt = new Date();
    }
    await formResponse.save();

    // Buscar conversa
    const conversation = await Conversation.findById(formResponse.conversationId);
    if (conversation) {
      // Limpar formulário ativo
      conversation.activeFormId = undefined;
      conversation.formRespondedAt = new Date();

      // Criar mensagem com as respostas
      const answersText = formattedAnswers
        .map((a: any) => `**${a.questionText}**\n${formatAnswer(a.answer, a.type, a.fileData)}`)
        .join("\n\n");

      const message = await Message.create({
        conversationId: conversation._id,
        senderId: formResponse.patientId,
        senderType: "patient",
        senderName: conversation.patientName,
        content: `📋 **Formulário Respondido: ${form.name}**\n\n${answersText}`,
        type: "form_response",
        formId: form._id,
        formResponseId: formResponse._id,
        isRead: false,
      });

      // Atualizar conversa
      conversation.lastMessage = message._id as mongoose.Types.ObjectId;
      conversation.lastMessageAt = new Date();
      conversation.unreadByProfessional += 1;
      conversation.unreadCount = conversation.unreadByProfessional;
      await conversation.save();

      // Emitir via WebSocket
      const conversationId = (conversation._id as mongoose.Types.ObjectId).toString();
      emitNewMessage(conversationId, {
        _id: message._id,
        conversationId: conversation._id,
        senderId: formResponse.patientId,
        senderType: "patient",
        senderName: conversation.patientName,
        content: message.content,
        type: "form_response",
        formId: form._id,
        formResponseId: formResponse._id,
        isRead: false,
        createdAt: message.createdAt,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Formulário enviado com sucesso",
    });
  } catch (error) {
    console.error("Submit form response error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== OBTER RESPOSTAS DE FORMULÁRIOS ==========
// @desc    Get form responses for professional
// @route   GET /api/chat-forms/responses
// @access  Private (Professional)
export const getFormResponses = async (req: AuthRequest, res: Response) => {
  try {
    const professionalId = req.user?._id;
    const { status, patientId, formId, page = 1, limit = 20 } = req.query;

    const query: any = { professionalId };
    if (status) query.status = status;
    if (patientId) query.patientId = patientId;
    if (formId) query.formId = formId;

    const skip = (Number(page) - 1) * Number(limit);

    const [responses, total] = await Promise.all([
      FormResponse.find(query)
        .sort({ sentAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .populate("formId", "name category")
        .lean(),
      FormResponse.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        responses,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit)),
        },
      },
    });
  } catch (error) {
    console.error("Get form responses error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== OBTER RESPOSTA ESPECÍFICA ==========
// @desc    Get specific form response
// @route   GET /api/chat-forms/responses/:responseId
// @access  Private (Professional)
export const getFormResponse = async (req: AuthRequest, res: Response) => {
  try {
    const professionalId = req.user?._id;
    const { responseId } = req.params;

    const response = await FormResponse.findOne({
      _id: responseId,
      professionalId,
    }).populate("formId");

    if (!response) {
      return res.status(404).json({
        success: false,
        message: "Resposta não encontrada",
      });
    }

    // Marcar como visualizada
    if (!response.viewedByProfessional) {
      response.viewedByProfessional = true;
      response.viewedAt = new Date();
      await response.save();
    }

    return res.status(200).json({
      success: true,
      data: { response },
    });
  } catch (error) {
    console.error("Get form response error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== DELETAR RESPOSTA DE FORMULÁRIO ==========
// @desc    Delete a form response
// @route   DELETE /api/chat-forms/responses/:responseId
// @access  Private (Professional)
export const deleteFormResponse = async (req: AuthRequest, res: Response) => {
  try {
    const professionalId = req.user?._id;
    const { responseId } = req.params;

    if (!professionalId) {
      return res.status(401).json({
        success: false,
        message: "Não autorizado",
      });
    }

    // Verificar se a resposta existe e pertence ao profissional
    const response = await FormResponse.findOne({
      _id: responseId,
      professionalId,
    });

    if (!response) {
      return res.status(404).json({
        success: false,
        message: "Resposta de formulário não encontrada",
      });
    }

    // Deletar a resposta (hard delete para economizar espaço)
    await FormResponse.findByIdAndDelete(responseId);

    console.log(`🗑️ Resposta de formulário ${responseId} deletada pelo profissional ${professionalId}`);

    return res.status(200).json({
      success: true,
      message: "Resposta de formulário deletada com sucesso",
    });
  } catch (error) {
    console.error("Delete form response error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// ========== ADICIONAR NOTA À RESPOSTA ==========
// @desc    Add note to form response
// @route   PUT /api/chat-forms/responses/:responseId/notes
// @access  Private (Professional)
export const addNoteToResponse = async (req: AuthRequest, res: Response) => {
  try {
    const professionalId = req.user?._id;
    const { responseId } = req.params;
    const { notes } = req.body;

    const response = await FormResponse.findOneAndUpdate(
      { _id: responseId, professionalId },
      { notes },
      { new: true }
    );

    if (!response) {
      return res.status(404).json({
        success: false,
        message: "Resposta não encontrada",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Nota adicionada com sucesso",
    });
  } catch (error) {
    console.error("Add note to response error:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    });
  }
};

// Função auxiliar para formatar respostas
function formatAnswer(answer: any, type: string, fileData?: any): string {
  if (answer === null || answer === undefined) return "-";
  
  switch (type) {
    case "yesno":
      return answer ? "Sim" : "Não";
    case "multiselect":
      return Array.isArray(answer) ? answer.join(", ") : String(answer);
    case "date":
      return new Date(answer).toLocaleDateString("pt-BR");
    case "scale":
      return String(answer);
    case "file":
      if (fileData?.name) {
        return `📎 Arquivo anexado: ${fileData.name}`;
      }
      return answer ? `📎 ${answer}` : "-";
    default:
      return String(answer);
  }
}

