// src/utils/error-handler.ts
// Handler de erro simples para Express/Node

export function handleError(error: any, res: any, message = 'Erro interno do servidor', status = 500) {
  console.error(error);
  res.status(status).json({ success: false, message });
}
