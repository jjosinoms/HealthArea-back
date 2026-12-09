/**
 * Configuração do Sentry para monitoramento de erros
 * 
 * REMOVIDO TEMPORARIAMENTE - Para reativar, instale as dependências:
 * npm install @sentry/node @sentry/profiling-node
 * 
 * E descomente o código abaixo.
 */

// Funções stub para não quebrar o código que usa Sentry
export function initSentry(): void {
  // Sentry removido temporariamente
  console.log("⚠️ Sentry desabilitado temporariamente");
}

export function captureError(error: Error, context?: Record<string, any>): void {
  // Stub - não faz nada
  console.error("Error (Sentry disabled):", error.message, context);
}

export function captureMessage(message: string, level: string = "info"): void {
  // Stub - não faz nada
  console.log(`[${level}] ${message}`);
}

export function setUserContext(user: { id: string; email?: string; role?: string }): void {
  // Stub - não faz nada
}

export function setTag(key: string, value: string): void {
  // Stub - não faz nada
}

export function setContext(name: string, context: Record<string, any>): void {
  // Stub - não faz nada
}

export function clearUserContext(): void {
  // Stub - não faz nada
}
