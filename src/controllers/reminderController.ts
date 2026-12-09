import type { Response } from "express";
import type { AuthRequest } from "../middleware/auth";
import Reminder from "../models/Reminder";

/**
 * Cria um novo lembrete
 */
export const createReminder = async (req: AuthRequest, res: Response): Promise<any> => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Não autorizado" });
    }

    const { title, content, color, position, dueDate, priority, tags } = req.body;

    if (!title || !content) {
      return res.status(400).json({ success: false, message: "Título e conteúdo são obrigatórios" });
    }

    // Calcular zIndex (maior que os existentes)
    const maxZIndex = await Reminder.findOne({ professionalId: userId })
      .sort({ "position.zIndex": -1 })
      .select("position.zIndex")
      .lean();

    const reminder = new Reminder({
      professionalId: userId,
      title,
      content,
      color: color || "yellow",
      position: position || { x: 100, y: 100, zIndex: (maxZIndex?.position?.zIndex || 1000) + 1 },
      dueDate: dueDate ? new Date(dueDate) : undefined,
      priority: priority || "medium",
      tags: tags || [],
    });

    await reminder.save();

    return res.status(201).json({
      success: true,
      message: "Lembrete criado com sucesso",
      reminder,
    });
  } catch (error: any) {
    console.error("Erro ao criar lembrete:", error);
    return res.status(500).json({
      success: false,
      message: "Erro ao criar lembrete",
      error: error.message,
    });
  }
};

/**
 * Lista todos os lembretes do usuário
 */
export const getReminders = async (req: AuthRequest, res: Response): Promise<any> => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Não autorizado" });
    }

    const reminders = await Reminder.find({ professionalId: userId })
      .sort({ "position.zIndex": -1, createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      reminders,
    });
  } catch (error: any) {
    console.error("Erro ao buscar lembretes:", error);
    return res.status(500).json({
      success: false,
      message: "Erro ao buscar lembretes",
      error: error.message,
    });
  }
};

/**
 * Atualiza um lembrete
 */
export const updateReminder = async (req: AuthRequest, res: Response): Promise<any> => {
  try {
    const userId = req.user?._id;
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({ success: false, message: "Não autorizado" });
    }

    const reminder = await Reminder.findOne({ _id: id, professionalId: userId });

    if (!reminder) {
      return res.status(404).json({ success: false, message: "Lembrete não encontrado" });
    }

    const { title, content, color, position, isMinimized, isPinned, dueDate, priority, tags } = req.body;

    if (title !== undefined) reminder.title = title;
    if (content !== undefined) reminder.content = content;
    if (color !== undefined) reminder.color = color;
    if (position !== undefined) reminder.position = { ...reminder.position, ...position };
    if (isMinimized !== undefined) reminder.isMinimized = isMinimized;
    if (isPinned !== undefined) reminder.isPinned = isPinned;
    if (dueDate !== undefined) reminder.dueDate = dueDate ? new Date(dueDate) : undefined;
    if (priority !== undefined) reminder.priority = priority;
    if (tags !== undefined) reminder.tags = tags;

    await reminder.save();

    return res.status(200).json({
      success: true,
      message: "Lembrete atualizado com sucesso",
      reminder,
    });
  } catch (error: any) {
    console.error("Erro ao atualizar lembrete:", error);
    return res.status(500).json({
      success: false,
      message: "Erro ao atualizar lembrete",
      error: error.message,
    });
  }
};

/**
 * Deleta um lembrete
 */
export const deleteReminder = async (req: AuthRequest, res: Response): Promise<any> => {
  try {
    const userId = req.user?._id;
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({ success: false, message: "Não autorizado" });
    }

    const reminder = await Reminder.findOneAndDelete({ _id: id, professionalId: userId });

    if (!reminder) {
      return res.status(404).json({ success: false, message: "Lembrete não encontrado" });
    }

    return res.status(200).json({
      success: true,
      message: "Lembrete deletado com sucesso",
    });
  } catch (error: any) {
    console.error("Erro ao deletar lembrete:", error);
    return res.status(500).json({
      success: false,
      message: "Erro ao deletar lembrete",
      error: error.message,
    });
  }
};

