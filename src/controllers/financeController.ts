import Finance from "../models/Finance";
import Session from "../models/Session";
import { Request, Response } from "express";

export const getFinances = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.id; // ID do usuário logado
    
    // Filtros: tipo, status, data, cliente
    const { tipo, status, date, client } = req.query;
    
    // Admins should only see their own finances (privacy/LGPD compliance)
    // Same restriction as regular professionals
    const filter: any = { userId };
    
    if (tipo) filter.tipo = tipo;
    if (status) filter.status = status;
    if (date) filter.date = { $eq: new Date(date as string) };
    if (client) filter.client = client;

    // Busca finanças cadastradas manualmente e automáticas
    const finances = await Finance.find(filter)
      .populate("client", "name")
      .populate("sessionId")
      .populate("userId", "name email")
      .sort({ date: -1 });
    res.json({ data: finances });
  } catch (error) {
    res.status(500).json({ message: "Erro ao buscar finanças." });
  }
};

export const createFinance = async (req: Request, res: Response) => {
  try {
    console.log('Criando finança com dados:', req.body);
    const userId = (req as any).user.id; // ID do usuário logado
    const { description, value, tipo, status, date, client, sessionId, category } = req.body;
    
    // Validação básica
    if (!description || !value || !tipo || !date) {
      return res.status(400).json({ 
        message: "Campos obrigatórios: description, value, tipo, date",
        receivedData: req.body
      });
    }
    
    const finance = await Finance.create({
      description,
      value,
      tipo,
      status: status || 'pendente',
      date: new Date(date),
      category: category || 'consulta',
      client: client || null,
      sessionId: sessionId || null,
      userId // Adicionar o ID do usuário logado
    });
    console.log('Finança criada com sucesso:', finance);
    return res.status(201).json({ finance });
  } catch (error) {
    console.error('Erro ao criar finança:', error);
    return res.status(400).json({ 
      message: "Erro ao criar finança.", 
      error: error instanceof Error ? error.message : error,
      receivedData: req.body
    });
  }
};

export const updateFinance = async (req: Request, res: Response) => {
  try {
    console.log('PUT /api/finances/:id body:', req.body);
    console.log('PUT /api/finances/:id params:', req.params);
    const { id } = req.params;
    const userId = (req as any).user.id;
    
    // Primeiro verificar se a finança existe e pertence ao usuário
    const existingFinance = await Finance.findById(id);
    if (!existingFinance) {
      return res.status(404).json({ message: "Finança não encontrada." });
    }
    
    // Admins can only edit their own finances (privacy/LGPD compliance)
    if (existingFinance.userId.toString() !== userId) {
      return res.status(403).json({ message: "Você não tem permissão para editar esta finança." });
    }
    
    // Atualiza todos os campos enviados no body
    const updateFields: any = { ...req.body, updatedAt: new Date() };
    // Remove id e userId do body se vier
    delete updateFields.id;
    delete updateFields.userId; // Não permitir alterar o userId
    
    console.log('Campos enviados para atualização:', updateFields);
    const finance = await Finance.findByIdAndUpdate(
      id,
      updateFields,
      { new: true }
    );
    console.log('Finance após atualização:', finance);
    return res.json({ finance });
  } catch (error) {
    return res.status(400).json({ message: "Erro ao editar finança." });
  }
};

export const deleteFinance = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).user.id;
    
    // Primeiro verificar se a finança existe e pertence ao usuário
    const existingFinance = await Finance.findById(id);
    if (!existingFinance) {
      return res.status(404).json({ message: "Finança não encontrada." });
    }
    
    // Admins can only delete their own finances (privacy/LGPD compliance)
    if (existingFinance.userId.toString() !== userId) {
      return res.status(403).json({ message: "Você não tem permissão para excluir esta finança." });
    }
    
    const finance = await Finance.findByIdAndDelete(id);
    return res.json({ message: "Finança excluída com sucesso." });
  } catch (error) {
    return res.status(400).json({ message: "Erro ao excluir finança." });
  }
};
