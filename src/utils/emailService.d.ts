/**
 * Type declarations for emailService.js
 */

interface EnviarLembreteParams {
  nome: string;
  email: string;
  data: string;
  hora: string;
  psicologo: string;
  linkVideo?: string;
}

interface EnviarEmailCadastroParams {
  name: string;
  email: string;
  loginUrl: string;
  paymentUrl?: string;
}

interface EnviarEmailPagamentoAprovadoParams {
  name: string;
  email: string;
  loginUrl: string;
  paymentAmount: number;
  paymentMethod?: string;
}

interface EnviarEmailRecuperacaoSenhaParams {
  name: string;
  email: string;
  resetToken: string;
  resetUrl: string;
}

declare function enviarLembrete(params: EnviarLembreteParams): Promise<any>;
declare function enviarEmailCadastro(params: EnviarEmailCadastroParams): Promise<any>;
declare function enviarEmailPagamentoAprovado(params: EnviarEmailPagamentoAprovadoParams): Promise<any>;
declare function enviarEmailRecuperacaoSenha(params: EnviarEmailRecuperacaoSenhaParams): Promise<any>;

export = {
  enviarLembrete,
  enviarEmailCadastro,
  enviarEmailPagamentoAprovado,
  enviarEmailRecuperacaoSenha
};

