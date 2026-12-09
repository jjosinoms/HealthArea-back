// utils/emailService.js
// Serviço de envio de e-mails - Lembretes, Cadastro e Pagamento

const nodemailer = require("nodemailer");

// Configurar transporter usando variáveis de ambiente
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER || "lembretes.healtharea@gmail.com",
    pass: process.env.EMAIL_PASS || "",
  },
  // Configurações de timeout para evitar demoras
  connectionTimeout: 10000, // 10 segundos para estabelecer conexão
  greetingTimeout: 10000, // 10 segundos para greeting do servidor
  socketTimeout: 10000, // 10 segundos para operações de socket
  // Pool de conexões para melhor performance
  pool: true,
  maxConnections: 5,
  maxMessages: 100,
  // Retry automático em caso de falha temporária
  retry: {
    attempts: 3,
    delay: 2000, // 2 segundos entre tentativas
  },
  // Configurações adicionais de performance
  rateDelta: 1000, // Intervalo entre mensagens (1 segundo)
  rateLimit: 5, // Máximo de 5 mensagens por rateDelta
});

/**
 * Envia lembrete de sessão para paciente e psicólogo
 * @param {Object} params
 * @param {string} params.nome Nome do destinatário
 * @param {string} params.email E-mail do destinatário
 * @param {string} params.data Data da sessão (ex: 26/09/2025)
 * @param {string} params.hora Horário da sessão (ex: 10:00)
 * @param {string} params.psicologo Nome do psicólogo
 * @param {string} [params.linkVideo] Link da videochamada (opcional)
 */
function enviarLembrete({ nome, email, data, hora, psicologo, linkVideo }) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Lembrete de Sessão - Health Area</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #667eea; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">Health Area</h1>
        <p style="color: #f0f0f0; margin: 10px 0 0 0;">Sistema de Gestão para Consultórios de Psicologia</p>
      </div>
      
      <div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
        <h2 style="color: #667eea; margin-top: 0;">Olá, ${nome}! 📅</h2>
        
        <p style="font-size: 16px;">Você tem uma <strong style="color: #667eea;">sessão agendada</strong>!</p>
        
        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea;">
          <h3 style="color: #667eea; margin-top: 0;">Detalhes da Sessão:</h3>
          <p style="margin: 10px 0;"><strong>Data:</strong> <span style="color: #333;">${data}</span></p>
          <p style="margin: 10px 0;"><strong>Horário:</strong> <span style="color: #333;">${hora}</span></p>
          <p style="margin: 10px 0;"><strong>Profissional:</strong> <span style="color: #333;">${psicologo}</span></p>
        </div>
        
        ${
          linkVideo
            ? `
        <div style="background: #e7f3ff; border: 1px solid #667eea; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center;">
          <h3 style="color: #667eea; margin-top: 0;">🎥 Sessão Online</h3>
          <p style="color: #333; margin-bottom: 15px;">
            Esta sessão será realizada por videoconferência. Clique no botão abaixo para acessar a sala virtual.
          </p>
          <div style="text-align: center;">
            <a href="${linkVideo}" 
               style="background: #667eea; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
              Acessar Videochamada
            </a>
          </div>
        </div>
        `
            : `
        <div style="background: #d1ecf1; border: 1px solid #bee5eb; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0; color: #0c5460;">
            <strong>ℹ️ Informação:</strong> Esta é uma sessão presencial. Entre em contato com o profissional caso tenha dúvidas sobre o local.
          </p>
        </div>
        `
        }
        
        <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0; color: #856404;">
            <strong>⚠️ Importante:</strong> Se não puder comparecer, por favor, avise com antecedência para que possamos reagendar sua sessão.
          </p>
        </div>
        
        <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
        
        <p style="margin-top: 30px; color: #666; font-size: 14px;">
          Se você tiver dúvidas, entre em contato com nosso suporte:<br>
          <a href="mailto:lembretes.healtharea@gmail.com" style="color: #667eea;">lembretes.healtharea@gmail.com</a>
        </p>
      </div>
      
      <div style="text-align: center; margin-top: 20px; color: #999; font-size: 12px;">
        <p>Este é um email automático. Por favor, não responda.</p>
        <p>© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.</p>
      </div>
    </body>
    </html>
  `;

  const text = `
Olá, ${nome}!

Você tem uma sessão agendada no Health Area!

DETALHES DA SESSÃO:
Data: ${data}
Horário: ${hora}
Profissional: ${psicologo}

${
  linkVideo
    ? `
SESSÃO ONLINE:
Esta sessão será realizada por videoconferência.
Acesse a videochamada: ${linkVideo}
`
    : `
Esta é uma sessão presencial. Entre em contato com o profissional caso tenha dúvidas sobre o local.
`
}

IMPORTANTE: Se não puder comparecer, por favor, avise com antecedência para que possamos reagendar sua sessão.

Se você tiver dúvidas, entre em contato com nosso suporte:
lembretes.healtharea@gmail.com

Este é um email automático. Por favor, não responda.

© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.
  `;

  return transporter.sendMail({
    from: `Health Area <${
      process.env.EMAIL_USER || "lembretes.healtharea@gmail.com"
    }>`,
    to: email,
    subject: "Lembrete de Sessão Agendada - Health Area",
    html,
    text,
  });
}

/**
 * Envia email de confirmação de cadastro com credenciais
 * @param {Object} params
 * @param {string} params.name Nome do usuário
 * @param {string} params.email E-mail do usuário
 * @param {string} params.loginUrl URL de login
 * @param {string} [params.paymentUrl] URL de pagamento (opcional)
 */
function enviarEmailCadastro({ name, email, loginUrl, paymentUrl }) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Cadastro Realizado - Health Area</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">Health Area</h1>
        <p style="color: #f0f0f0; margin: 10px 0 0 0;">Sistema de Gestão para Consultórios de Psicologia</p>
      </div>
      
      <div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
        <h2 style="color: #667eea; margin-top: 0;">Olá, ${name}! 👋</h2>
        
        <p style="font-size: 16px;">Seu cadastro foi realizado com <strong style="color: #28a745;">sucesso</strong>!</p>
        
        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea;">
          <h3 style="color: #667eea; margin-top: 0;">Seu Email de Acesso:</h3>
          <p style="margin: 10px 0;"><strong>Email:</strong> <code style="background: #fff; padding: 4px 8px; border-radius: 4px;">${email}</code></p>
        </div>
        
        <div style="background: #d1ecf1; border: 1px solid #bee5eb; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3 style="color: #0c5460; margin-top: 0;">🔐 Como Definir Sua Senha:</h3>
          <p style="color: #0c5460; margin-bottom: 10px;">
            Para sua segurança, não enviamos senhas por email. Para definir sua senha:
          </p>
          <ol style="color: #0c5460; padding-left: 20px; margin: 10px 0;">
            <li>Acesse a página de login</li>
            <li>Clique em <strong>"Esqueci minha senha"</strong></li>
            <li>Informe seu email: <strong>${email}</strong></li>
            <li>Você receberá um link para definir sua senha</li>
          </ol>
        </div>
        
        ${
          paymentUrl
            ? `
        <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3 style="color: #856404; margin-top: 0;">⚠️ Próximo Passo: Complete o Pagamento</h3>
          <p style="color: #856404; margin-bottom: 15px;">
            Para ativar sua conta e começar a usar o sistema, você precisa completar o pagamento da assinatura mensal.
          </p>
          <div style="text-align: center;">
            <a href="${paymentUrl}" 
               style="background: #28a745; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
              Realizar Pagamento
            </a>
          </div>
          <p style="color: #856404; margin-top: 15px; font-size: 14px;">
            <strong>Valor:</strong> R$ 79,90/mês
          </p>
        </div>
        `
            : `
        <div style="background: #d1ecf1; border: 1px solid #bee5eb; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0; color: #0c5460;">
            <strong>ℹ️ Informação:</strong> Você receberá um link de pagamento em breve ou pode acessar o sistema para realizar o pagamento.
          </p>
        </div>
        `
        }
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${loginUrl}" 
             style="background: #667eea; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
            Acessar Sistema
          </a>
        </div>
        
        <div style="background: #d4edda; border: 1px solid #c3e6cb; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0; color: #155724;">
            <strong>🔒 Segurança:</strong> Por questões de segurança, não enviamos senhas por email. 
            Use a opção "Esqueci minha senha" na página de login para definir sua senha de forma segura.
          </p>
        </div>
        
        <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
        
        <h3 style="color: #667eea;">O que você pode fazer após o pagamento:</h3>
        <ul style="padding-left: 20px;">
          <li>Gerenciar seus pacientes e prontuários</li>
          <li>Agendar sessões e enviar lembretes</li>
          <li>Controlar sua agenda e horários</li>
          <li>Gerar relatórios e documentos</li>
          <li>Realizar videoconferências</li>
        </ul>
        
        <p style="margin-top: 30px; color: #666;">
          Se você tiver dúvidas, entre em contato com nosso suporte:<br>
          <a href="mailto:suporte@healtharea.com.br" style="color: #667eea;">suporte@healtharea.com.br</a>
        </p>
      </div>
      
      <div style="text-align: center; margin-top: 20px; color: #999; font-size: 12px;">
        <p>Este é um email automático. Por favor, não responda.</p>
        <p>© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.</p>
      </div>
    </body>
    </html>
  `;

  const text = `
Olá, ${name}!

Seu cadastro foi realizado com sucesso no Health Area!

SEU EMAIL DE ACESSO:
Email: ${email}

COMO DEFINIR SUA SENHA:
Para sua segurança, não enviamos senhas por email. Para definir sua senha:
1. Acesse a página de login: ${loginUrl}
2. Clique em "Esqueci minha senha"
3. Informe seu email: ${email}
4. Você receberá um link para definir sua senha

${
  paymentUrl
    ? `
PRÓXIMO PASSO: COMPLETE O PAGAMENTO
Para ativar sua conta, você precisa completar o pagamento da assinatura mensal.

Acesse: ${paymentUrl}

Valor: R$ 79,90/mês
`
    : `
Acesse o sistema em: ${loginUrl}
`
}

IMPORTANTE: Por questões de segurança, não enviamos senhas por email. Use a opção "Esqueci minha senha" na página de login para definir sua senha de forma segura.

O que você pode fazer após o pagamento:
- Gerenciar seus pacientes e prontuários
- Agendar sessões e enviar lembretes
- Controlar sua agenda e horários
- Gerar relatórios e documentos
- Realizar videoconferências

Se tiver dúvidas, entre em contato: suporte@healtharea.com.br

Este é um email automático. Por favor, não responda.
  `;

  // Configuração com timeout explícito para evitar demoras
  const mailOptions = {
    from: `Health Area <${
      process.env.EMAIL_USER || "lembretes.healtharea@gmail.com"
    }>`,
    to: email,
    subject: "Cadastro Realizado com Sucesso - Health Area",
    html,
    text,
  };

  // Enviar com timeout de 15 segundos
  return Promise.race([
    transporter.sendMail(mailOptions),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Email timeout após 15 segundos")), 15000)
    ),
  ]);
}

/**
 * Envia email de agradecimento após pagamento aprovado
 * @param {Object} params
 * @param {string} params.name Nome do usuário
 * @param {string} params.email E-mail do usuário
 * @param {string} params.loginUrl URL de login
 * @param {number} params.paymentAmount Valor do pagamento
 * @param {string} [params.paymentMethod] Método de pagamento (opcional)
 */
function enviarEmailPagamentoAprovado({
  name,
  email,
  loginUrl,
  paymentAmount,
  paymentMethod,
}) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Pagamento Aprovado - Health Area</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #28a745 0%, #20c997 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">✅ Pagamento Aprovado!</h1>
        <p style="color: #f0f0f0; margin: 10px 0 0 0;">Sua conta foi ativada com sucesso</p>
      </div>
      
      <div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
        <h2 style="color: #28a745; margin-top: 0;">Olá, ${name}! 🎉</h2>
        
        <p style="font-size: 16px;">É com grande alegria que informamos que seu <strong style="color: #28a745;">pagamento foi aprovado</strong> e sua conta está <strong style="color: #28a745;">ativa</strong>!</p>
        
        <div style="background: #d4edda; border: 1px solid #28a745; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3 style="color: #155724; margin-top: 0;">📋 Detalhes do Pagamento:</h3>
          <p style="margin: 10px 0; color: #155724;"><strong>Valor Pago:</strong> R$ ${paymentAmount.toFixed(
            2
          )}</p>
          ${
            paymentMethod
              ? `<p style="margin: 10px 0; color: #155724;"><strong>Método:</strong> ${paymentMethod}</p>`
              : ""
          }
          <p style="margin: 10px 0; color: #155724;"><strong>Status:</strong> <span style="color: #28a745; font-weight: bold;">Aprovado ✅</span></p>
        </div>
        
        <div style="background: #e7f3ff; border-left: 4px solid #667eea; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3 style="color: #667eea; margin-top: 0;">🚀 Como Acessar o Sistema:</h3>
          <ol style="padding-left: 20px; color: #333;">
            <li>Acesse: <a href="${loginUrl}" style="color: #667eea;">${loginUrl}</a></li>
            <li>Faça login com o email e senha que você cadastrou</li>
            <li>Comece a usar todas as funcionalidades!</li>
          </ol>
        </div>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${loginUrl}" 
             style="background: #28a745; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold; font-size: 16px;">
            Acessar Sistema Agora
          </a>
        </div>
        
        <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
        
        <h3 style="color: #667eea;">✨ O que você pode fazer agora:</h3>
        <ul style="padding-left: 20px;">
          <li>📝 Cadastrar seus pacientes e criar prontuários</li>
          <li>📅 Agendar sessões e gerenciar sua agenda</li>
          <li>💰 Controlar suas finanças e receitas</li>
          <li>📊 Visualizar relatórios e estatísticas</li>
          <li>📹 Realizar videoconferências com seus pacientes</li>
          <li>📧 Enviar lembretes automáticos de sessões</li>
        </ul>
        
        <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0; color: #856404;">
            <strong>💡 Dica:</strong> Explore todas as funcionalidades do sistema. Se precisar de ajuda, 
            nossa equipe de suporte está sempre disponível!
          </p>
        </div>
        
        <p style="margin-top: 30px; color: #666;">
          Obrigado por escolher o Health Area! Estamos felizes em tê-lo conosco. 🎊<br><br>
          Se tiver dúvidas, entre em contato:<br>
          <a href="mailto:suporte@healtharea.com.br" style="color: #667eea;">suporte@healtharea.com.br</a>
        </p>
      </div>
      
      <div style="text-align: center; margin-top: 20px; color: #999; font-size: 12px;">
        <p>Este é um email automático. Por favor, não responda.</p>
        <p>© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.</p>
      </div>
    </body>
    </html>
  `;

  const text = `
Olá, ${name}!

🎉 PAGAMENTO APROVADO!

É com grande alegria que informamos que seu pagamento foi aprovado e sua conta está ativa!

DETALHES DO PAGAMENTO:
Valor Pago: R$ ${paymentAmount.toFixed(2)}
${paymentMethod ? `Método: ${paymentMethod}` : ""}
Status: Aprovado ✅

COMO ACESSAR O SISTEMA:
1. Acesse: ${loginUrl}
2. Faça login com o email e senha que você cadastrou
3. Comece a usar todas as funcionalidades!

O QUE VOCÊ PODE FAZER AGORA:
- Cadastrar seus pacientes e criar prontuários
- Agendar sessões e gerenciar sua agenda
- Controlar suas finanças e receitas
- Visualizar relatórios e estatísticas
- Realizar videoconferências com seus pacientes
- Enviar lembretes automáticos de sessões

Obrigado por escolher o Health Area! Estamos felizes em tê-lo conosco.

Se tiver dúvidas, entre em contato: suporte@healtharea.com.br

Este é um email automático. Por favor, não responda.
  `;

  return transporter.sendMail({
    from: `Health Area <${
      process.env.EMAIL_USER || "lembretes.healtharea@gmail.com"
    }>`,
    to: email,
    subject: "Pagamento Aprovado - Sua Conta está Ativa! 🎉",
    html,
    text,
  });
}

/**
 * Envia email de recuperação de senha
 * @param {Object} params
 * @param {string} params.name Nome do usuário
 * @param {string} params.email E-mail do usuário
 * @param {string} params.resetToken Token de recuperação de senha
 * @param {string} params.resetUrl URL completa para resetar senha
 */
function enviarEmailRecuperacaoSenha({ name, email, resetToken, resetUrl }) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Recuperação de Senha - Health Area</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">Health Area</h1>
        <p style="color: #f0f0f0; margin: 10px 0 0 0;">Sistema de Gestão para Profissionais de Saúde</p>
      </div>
      
      <div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
        <h2 style="color: #667eea; margin-top: 0;">Olá, ${name}! 🔐</h2>
        
        <p style="font-size: 16px;">Recebemos uma solicitação para redefinir a senha da sua conta no <strong>Health Area</strong>.</p>
        
        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea;">
          <p style="margin: 0; color: #333;">
            <strong>Para redefinir sua senha, clique no botão abaixo:</strong>
          </p>
        </div>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${resetUrl}" 
             style="background: #667eea; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold; font-size: 16px;">
            Redefinir Senha
          </a>
        </div>
        
        <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0; color: #856404;">
            <strong>⚠️ Importante:</strong> Este link é válido por <strong>1 hora</strong>. 
            Após esse período, você precisará solicitar uma nova recuperação de senha.
          </p>
        </div>
        
        <div style="background: #e7f3ff; border-left: 4px solid #667eea; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0; color: #333;">
            <strong>Se você não solicitou esta recuperação de senha:</strong><br>
            Por favor, ignore este email. Sua senha permanecerá inalterada e sua conta estará segura.
          </p>
        </div>
        
        <div style="background: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0; border: 1px solid #e0e0e0;">
          <p style="margin: 0; color: #666; font-size: 14px;">
            <strong>Ou copie e cole este link no seu navegador:</strong><br>
            <a href="${resetUrl}" style="color: #667eea; word-break: break-all;">${resetUrl}</a>
          </p>
        </div>
        
        <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
        
        <p style="margin-top: 30px; color: #666;">
          Se você tiver dúvidas ou precisar de ajuda, entre em contato com nosso suporte:<br>
          <a href="mailto:lembretes.healtharea@gmail.com" style="color: #667eea;">lembretes.healtharea@gmail.com</a>
        </p>
      </div>
      
      <div style="text-align: center; margin-top: 20px; color: #999; font-size: 12px;">
        <p>Este é um email automático. Por favor, não responda.</p>
        <p>© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.</p>
      </div>
    </body>
    </html>
  `;

  const text = `
Olá, ${name}!

Recebemos uma solicitação para redefinir a senha da sua conta no Health Area.

Para redefinir sua senha, acesse o link abaixo:

${resetUrl}

IMPORTANTE: Este link é válido por 1 hora. Após esse período, você precisará solicitar uma nova recuperação de senha.

Se você não solicitou esta recuperação de senha:
Por favor, ignore este email. Sua senha permanecerá inalterada e sua conta estará segura.

Se você tiver dúvidas ou precisar de ajuda, entre em contato com nosso suporte:
lembretes.healtharea@gmail.com

Este é um email automático. Por favor, não responda.

© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.
  `;

  // Configuração com timeout explícito para evitar demoras
  const mailOptions = {
    from: `Health Area <${
      process.env.EMAIL_USER || "lembretes.healtharea@gmail.com"
    }>`,
    to: email,
    subject: "Recuperação de Senha - Health Area",
    html,
    text,
  };

  // Enviar com timeout de 15 segundos
  return Promise.race([
    transporter.sendMail(mailOptions),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Email timeout após 15 segundos")), 15000)
    ),
  ]);
}

/**
 * Envia email com código de autenticação de dois fatores (2FA)
 * @param {Object} params
 * @param {string} params.name Nome do usuário
 * @param {string} params.email E-mail do usuário
 * @param {string} params.code Código de 6 dígitos para autenticação
 */
function enviarEmail2FA({ name, email, code }) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Código de Verificação - Health Area</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">Health Area</h1>
        <p style="color: #f0f0f0; margin: 10px 0 0 0;">Sistema de Gestão para Profissionais de Saúde</p>
      </div>
      
      <div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
        <h2 style="color: #667eea; margin-top: 0;">Olá, ${name}! 🔐</h2>
        
        <p style="font-size: 16px;">Recebemos uma tentativa de login na sua conta do <strong>Health Area</strong>.</p>
        
        <div style="background: #f8f9fa; padding: 30px; border-radius: 8px; margin: 20px 0; border: 2px solid #667eea; text-align: center;">
          <p style="margin: 0 0 15px 0; color: #333; font-size: 14px; font-weight: 600;">
            Seu código de verificação é:
          </p>
          <div style="background: #ffffff; padding: 20px; border-radius: 8px; display: inline-block; border: 2px dashed #667eea;">
            <p style="margin: 0; font-size: 36px; font-weight: bold; color: #667eea; letter-spacing: 8px; font-family: 'Courier New', monospace;">
              ${code}
            </p>
          </div>
          <p style="margin: 15px 0 0 0; color: #666; font-size: 12px;">
            Este código é válido por <strong>10 minutos</strong>
          </p>
        </div>
        
        <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0; color: #856404;">
            <strong>⚠️ Importante:</strong> 
            <ul style="margin: 10px 0 0 20px; padding: 0; color: #856404;">
              <li>Nunca compartilhe este código com ninguém</li>
              <li>O código expira em 10 minutos</li>
              <li>Se você não solicitou este código, ignore este email e considere alterar sua senha</li>
            </ul>
          </p>
        </div>
        
        <div style="background: #e7f3ff; border-left: 4px solid #667eea; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0; color: #333;">
            <strong>💡 Dica de Segurança:</strong><br>
            Para sua segurança, sempre verifique se você reconhece o dispositivo e localização da tentativa de login.
          </p>
        </div>
        
        <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
        
        <p style="margin-top: 30px; color: #666; font-size: 14px;">
          Se você tiver dúvidas ou precisar de ajuda, entre em contato com nosso suporte:<br>
          <a href="mailto:lembretes.healtharea@gmail.com" style="color: #667eea;">lembretes.healtharea@gmail.com</a>
        </p>
      </div>
      
      <div style="text-align: center; margin-top: 20px; color: #999; font-size: 12px;">
        <p>Este é um email automático. Por favor, não responda.</p>
        <p>© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.</p>
      </div>
    </body>
    </html>
  `;

  const text = `
Olá, ${name}!

Recebemos uma tentativa de login na sua conta do Health Area.

SEU CÓDIGO DE VERIFICAÇÃO É: ${code}

Este código é válido por 10 minutos.

IMPORTANTE:
- Nunca compartilhe este código com ninguém
- O código expira em 10 minutos
- Se você não solicitou este código, ignore este email e considere alterar sua senha

Dica de Segurança:
Para sua segurança, sempre verifique se você reconhece o dispositivo e localização da tentativa de login.

Se você tiver dúvidas ou precisar de ajuda, entre em contato com nosso suporte:
lembretes.healtharea@gmail.com

Este é um email automático. Por favor, não responda.

© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.
  `;

  // Configuração com timeout explícito para evitar demoras
  const mailOptions = {
    from: `Health Area <${
      process.env.EMAIL_USER || "lembretes.healtharea@gmail.com"
    }>`,
    to: email,
    subject: "Código de Verificação - Health Area",
    html,
    text,
  };

  // Enviar com timeout de 15 segundos
  return Promise.race([
    transporter.sendMail(mailOptions),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Email timeout após 15 segundos")), 15000)
    ),
  ]);
}

/**
 * Envia email de notificação de login em novo dispositivo
 * @param {Object} params
 * @param {string} params.name Nome do usuário
 * @param {string} params.email E-mail do usuário
 * @param {string} params.deviceName Nome do dispositivo (ex: "Chrome no Windows")
 * @param {string} params.ipAddress Endereço IP do dispositivo
 * @param {string} params.location Localização aproximada (opcional)
 * @param {string} params.loginTime Data e hora do login
 * @param {string} params.loginUrl URL para acessar o sistema
 */
function enviarEmailNotificacaoLogin({ name, email, deviceName, ipAddress, location, loginTime, loginUrl }) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Novo Login Detectado - Health Area</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">🔔 Novo Login Detectado</h1>
        <p style="color: #fef3c7; margin: 10px 0 0 0;">Notificação de Segurança</p>
      </div>
      
      <div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
        <h2 style="color: #f59e0b; margin-top: 0;">Olá, ${name}!</h2>
        
        <p style="font-size: 16px;">Detectamos um <strong style="color: #f59e0b;">novo login</strong> na sua conta do <strong>Health Area</strong>.</p>
        
        <div style="background: #fef3c7; border: 2px solid #f59e0b; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3 style="color: #92400e; margin-top: 0;">📱 Detalhes do Login:</h3>
          <p style="margin: 10px 0; color: #78350f;"><strong>Dispositivo:</strong> ${deviceName}</p>
          <p style="margin: 10px 0; color: #78350f;"><strong>Endereço IP:</strong> ${ipAddress}</p>
          ${location ? `<p style="margin: 10px 0; color: #78350f;"><strong>Localização:</strong> ${location}</p>` : ''}
          <p style="margin: 10px 0; color: #78350f;"><strong>Data e Hora:</strong> ${loginTime}</p>
        </div>
        
        <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0; color: #856404;">
            <strong>⚠️ Importante:</strong> 
            <ul style="margin: 10px 0 0 20px; padding: 0; color: #856404;">
              <li>Se você reconhece este login, não precisa fazer nada</li>
              <li>Se você <strong>NÃO</strong> reconhece este login, altere sua senha imediatamente</li>
              <li>Considere revogar o acesso deste dispositivo se não for confiável</li>
            </ul>
          </p>
        </div>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${loginUrl}" 
             style="background: #f59e0b; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold; font-size: 16px;">
            Acessar Sistema
          </a>
        </div>
        
        <div style="background: #e7f3ff; border-left: 4px solid #667eea; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0; color: #333;">
            <strong>💡 Dica de Segurança:</strong><br>
            Para sua segurança, sempre verifique se você reconhece o dispositivo e localização dos logins. 
            Se algo parecer suspeito, entre em contato conosco imediatamente.
          </p>
        </div>
        
        <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
        
        <p style="margin-top: 30px; color: #666; font-size: 14px;">
          Se você tiver dúvidas ou precisar de ajuda, entre em contato com nosso suporte:<br>
          <a href="mailto:lembretes.healtharea@gmail.com" style="color: #667eea;">lembretes.healtharea@gmail.com</a>
        </p>
      </div>
      
      <div style="text-align: center; margin-top: 20px; color: #999; font-size: 12px;">
        <p>Este é um email automático de segurança. Por favor, não responda.</p>
        <p>© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.</p>
      </div>
    </body>
    </html>
  `;

  const text = `
Olá, ${name}!

🔔 NOVO LOGIN DETECTADO

Detectamos um novo login na sua conta do Health Area.

DETALHES DO LOGIN:
Dispositivo: ${deviceName}
Endereço IP: ${ipAddress}
${location ? `Localização: ${location}` : ''}
Data e Hora: ${loginTime}

IMPORTANTE:
- Se você reconhece este login, não precisa fazer nada
- Se você NÃO reconhece este login, altere sua senha imediatamente
- Considere revogar o acesso deste dispositivo se não for confiável

Acesse o sistema: ${loginUrl}

DICA DE SEGURANÇA:
Para sua segurança, sempre verifique se você reconhece o dispositivo e localização dos logins. 
Se algo parecer suspeito, entre em contato conosco imediatamente.

Se você tiver dúvidas ou precisar de ajuda, entre em contato com nosso suporte:
lembretes.healtharea@gmail.com

Este é um email automático de segurança. Por favor, não responda.

© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.
  `;

  return transporter.sendMail({
    from: `Health Area <${
      process.env.EMAIL_USER || "lembretes.healtharea@gmail.com"
    }>`,
    to: email,
    subject: "🔔 Novo Login Detectado - Health Area",
    html,
    text,
  });
}

/**
 * Envia email personalizado para um ou vários usuários (admin)
 * @param {Object} params
 * @param {string|string[]} params.emails Email(s) do(s) destinatário(s)
 * @param {string} params.subject Assunto do email
 * @param {string} params.html Conteúdo HTML do email
 * @param {string} [params.text] Versão texto do email (opcional)
 */
function enviarEmailPersonalizado({ emails, subject, html, text }) {
  // Garantir que emails seja um array
  const emailList = Array.isArray(emails) ? emails : [emails];
  
  // Filtrar emails válidos
  const validEmails = emailList.filter(email => email && typeof email === 'string' && email.includes('@'));
  
  if (validEmails.length === 0) {
    throw new Error('Nenhum email válido fornecido');
  }

  const textVersion = text || html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ');

  return transporter.sendMail({
    from: `Health Area <${
      process.env.EMAIL_USER || "lembretes.healtharea@gmail.com"
    }>`,
    to: validEmails.join(', '),
    subject: subject || 'Mensagem do Health Area',
    html,
    text: textVersion,
  });
}

/**
 * Envia email de lembrete de renovação de assinatura
 * @param {Object} params
 * @param {string} params.name Nome do usuário
 * @param {string} params.email E-mail do usuário
 * @param {Date} params.expiryDate Data de expiração da assinatura
 * @param {number} params.daysUntilExpiry Dias até a expiração
 * @param {string} [params.renewalUrl] URL para renovação (opcional)
 */
function enviarEmailRenovacaoAssinatura({ name, email, expiryDate, daysUntilExpiry, renewalUrl }) {
  const expiryDateFormatted = expiryDate.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });

  const html = `
    <div style="max-width:600px;margin:auto;border:1px solid #eee;border-radius:8px;padding:24px;font-family:Arial,sans-serif;">
      <div style="text-align:center;margin-bottom:24px;">
        <h1 style="color:#3b82f6;margin:0;">Health Area</h1>
      </div>
      
      <h2 style="color:#dc2626;margin-top:0;">⚠️ Lembrete: Sua Assinatura Expira em ${daysUntilExpiry} Dia${daysUntilExpiry > 1 ? 's' : ''}</h2>
      
      <p>Olá <b>${name}</b>,</p>
      
      <p>Gostaríamos de lembrá-lo que sua assinatura do <b>Health Area</b> expira em <b>${daysUntilExpiry} dia${daysUntilExpiry > 1 ? 's' : ''}</b>.</p>
      
      <div style="background-color:#fef3c7;border-left:4px solid #f59e0b;padding:16px;margin:24px 0;border-radius:4px;">
        <p style="margin:0;"><strong>Data de Expiração:</strong> ${expiryDateFormatted}</p>
      </div>
      
      <p>Para continuar aproveitando todos os recursos do sistema sem interrupções, recomendamos que você renove sua assinatura o quanto antes.</p>
      
      ${renewalUrl ? `
        <div style="text-align:center;margin:32px 0;">
          <a href="${renewalUrl}" 
             style="background-color:#3b82f6;color:#ffffff;padding:14px 28px;text-decoration:none;border-radius:6px;display:inline-block;font-weight:bold;font-size:16px;">
            🔄 Renovar Assinatura Agora
          </a>
        </div>
      ` : `
        <p style="background-color:#f0f9ff;border-left:4px solid #3b82f6;padding:16px;margin:24px 0;border-radius:4px;">
          <strong>Como Renovar:</strong><br>
          Acesse o sistema e vá até a seção "Renovar Assinatura" no menu principal.
        </p>
      `}
      
      <p><strong>O que acontece se não renovar?</strong></p>
      <ul style="color:#666;">
        <li>Você ainda poderá acessar o sistema e visualizar seus dados</li>
        <li>Mas não poderá criar, editar ou deletar informações</li>
        <li>Para reativar todas as funcionalidades, basta renovar sua assinatura</li>
      </ul>
      
      <p style="margin-top:32px;">Se tiver dúvidas ou precisar de ajuda, entre em contato conosco.</p>
      
      <p style="margin-top:24px;font-size:13px;color:#888;border-top:1px solid #eee;padding-top:16px;">
        Este é um email automático. Por favor, não responda.<br>
        © ${new Date().getFullYear()} Health Area. Todos os direitos reservados.
      </p>
    </div>
  `;

  const text = `
Health Area - Lembrete de Renovação de Assinatura

Olá ${name},

Gostaríamos de lembrá-lo que sua assinatura do Health Area expira em ${daysUntilExpiry} dia${daysUntilExpiry > 1 ? 's' : ''}.

Data de Expiração: ${expiryDateFormatted}

Para continuar aproveitando todos os recursos do sistema sem interrupções, recomendamos que você renove sua assinatura o quanto antes.

${renewalUrl ? `Renove agora: ${renewalUrl}` : 'Acesse o sistema e vá até a seção "Renovar Assinatura" no menu principal.'}

O que acontece se não renovar?
- Você ainda poderá acessar o sistema e visualizar seus dados
- Mas não poderá criar, editar ou deletar informações
- Para reativar todas as funcionalidades, basta renovar sua assinatura

Se tiver dúvidas ou precisar de ajuda, entre em contato conosco.

Este é um email automático. Por favor, não responda.
© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.
  `;

  return transporter.sendMail({
    from: `Health Area <${
      process.env.EMAIL_USER || "lembretes.healtharea@gmail.com"
    }>`,
    to: email,
    subject: `⚠️ Sua Assinatura Expira em ${daysUntilExpiry} Dia${daysUntilExpiry > 1 ? 's' : ''} - Health Area`,
    html,
    text,
  });
}

/**
 * Envia notificação de nova mensagem no chat
 * @param {Object} params
 * @param {string} params.nome Nome do destinatário
 * @param {string} params.email E-mail do destinatário
 * @param {string} params.profissional Nome do remetente (profissional ou paciente)
 * @param {string} params.mensagem Preview da mensagem
 * @param {string} params.linkChat Link para acessar o chat
 */
function enviarEmailMensagem({ nome, email, profissional, mensagem, linkChat }) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Nova Mensagem - Health Area</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #667eea; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">💬 Nova Mensagem</h1>
        <p style="color: #f0f0f0; margin: 10px 0 0 0;">Health Area - Sistema de Comunicação</p>
      </div>
      
      <div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
        <h2 style="color: #667eea; margin-top: 0;">Olá, ${nome}!</h2>
        
        <p style="font-size: 16px;">Você recebeu uma <strong style="color: #667eea;">nova mensagem</strong> de <strong>${profissional}</strong>!</p>
        
        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea;">
          <p style="margin: 0; font-style: italic; color: #666;">"${mensagem}"</p>
        </div>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${linkChat}" 
             style="background: #667eea; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
            Ver Mensagem Completa
          </a>
        </div>
        
        <div style="background: #e7f3ff; border: 1px solid #667eea; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0; color: #0c5460;">
            <strong>💡 Dica:</strong> Você pode responder diretamente clicando no botão acima ou acessando o sistema.
          </p>
        </div>
        
        <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
        
        <p style="margin-top: 30px; color: #666; font-size: 14px;">
          Este é um email automático de notificação. Para desativar estas notificações, entre em contato com o profissional.
        </p>
      </div>
      
      <div style="text-align: center; margin-top: 20px; color: #999; font-size: 12px;">
        <p>© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.</p>
      </div>
    </body>
    </html>
  `;

  const text = `
Nova Mensagem - Health Area

Olá, ${nome}!

Você recebeu uma nova mensagem de ${profissional}!

Mensagem: "${mensagem}"

Acesse o chat: ${linkChat}

Este é um email automático de notificação.
© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.
  `;

  return transporter.sendMail({
    from: `Health Area <${
      process.env.EMAIL_USER || "lembretes.healtharea@gmail.com"
    }>`,
    to: email,
    subject: `💬 Nova mensagem de ${profissional} - Health Area`,
    html,
    text,
  });
}

/**
 * Envia notificação de formulário enviado para o paciente
 * @param {Object} params
 * @param {string} params.nome Nome do paciente
 * @param {string} params.email E-mail do paciente
 * @param {string} params.profissional Nome do profissional
 * @param {string} params.nomeFormulario Nome do formulário
 * @param {string} params.descricaoFormulario Descrição do formulário (opcional)
 * @param {string} params.prazo Data limite para responder
 * @param {string} params.linkChat Link para acessar o chat e responder
 */
function enviarEmailFormulario({ nome, email, profissional, nomeFormulario, descricaoFormulario, prazo, linkChat }) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Novo Formulário - Health Area</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #667eea; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">📋 Novo Formulário</h1>
        <p style="color: #f0f0f0; margin: 10px 0 0 0;">Health Area - Sistema de Comunicação</p>
      </div>
      
      <div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
        <h2 style="color: #667eea; margin-top: 0;">Olá, ${nome}!</h2>
        
        <p style="font-size: 16px;"><strong>${profissional}</strong> enviou um <strong style="color: #667eea;">formulário</strong> para você preencher!</p>
        
        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea;">
          <h3 style="color: #667eea; margin-top: 0;">📋 ${nomeFormulario}</h3>
          ${descricaoFormulario ? `<p style="margin: 10px 0; color: #666;">${descricaoFormulario}</p>` : ''}
          <p style="margin: 10px 0;"><strong>⏰ Prazo para responder:</strong> <span style="color: #dc2626;">${prazo}</span></p>
        </div>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${linkChat}" 
             style="background: #667eea; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold; font-size: 16px;">
            📝 Acessar e Preencher Formulário
          </a>
        </div>
        
        <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0; color: #856404;">
            <strong>⚠️ Importante:</strong> Por favor, preencha o formulário dentro do prazo indicado para que seu profissional de saúde possa dar continuidade ao seu atendimento.
          </p>
        </div>
        
        <div style="background: #e7f3ff; border: 1px solid #667eea; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0; color: #0c5460;">
            <strong>💡 Como preencher:</strong><br>
            1. Clique no botão acima para acessar o chat<br>
            2. Encontre a mensagem com o formulário<br>
            3. Clique em "Abrir e Preencher Formulário"<br>
            4. Responda todas as perguntas e envie
          </p>
        </div>
        
        <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
        
        <p style="margin-top: 30px; color: #666; font-size: 14px;">
          Se você tiver dúvidas sobre o formulário, entre em contato com seu profissional através do chat.
        </p>
      </div>
      
      <div style="text-align: center; margin-top: 20px; color: #999; font-size: 12px;">
        <p>Este é um email automático. Por favor, não responda.</p>
        <p>© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.</p>
      </div>
    </body>
    </html>
  `;

  const text = `
Novo Formulário - Health Area

Olá, ${nome}!

${profissional} enviou um formulário para você preencher!

FORMULÁRIO: ${nomeFormulario}
${descricaoFormulario ? `Descrição: ${descricaoFormulario}` : ''}
Prazo para responder: ${prazo}

Acesse e preencha: ${linkChat}

COMO PREENCHER:
1. Clique no link acima para acessar o chat
2. Encontre a mensagem com o formulário
3. Clique em "Abrir e Preencher Formulário"
4. Responda todas as perguntas e envie

IMPORTANTE: Por favor, preencha o formulário dentro do prazo indicado para que seu profissional de saúde possa dar continuidade ao seu atendimento.

Se você tiver dúvidas sobre o formulário, entre em contato com seu profissional através do chat.

Este é um email automático. Por favor, não responda.
© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.
  `;

  return transporter.sendMail({
    from: `Health Area <${
      process.env.EMAIL_USER || "lembretes.healtharea@gmail.com"
    }>`,
    to: email,
    subject: `📋 Novo Formulário de ${profissional} - Health Area`,
    html,
    text,
  });
}

/**
 * Envia email de contato do formulário público
 * @param {Object} params
 * @param {string} params.nome Nome do remetente
 * @param {string} params.email E-mail do remetente
 * @param {string} [params.crp] CRP do remetente (opcional)
 * @param {string} params.assunto Assunto da mensagem
 * @param {string} params.mensagem Mensagem do contato
 */
function enviarEmailContato({ nome, email, crp, assunto, mensagem }) {
  const subjectMap = {
    demo: 'Solicitar demonstração',
    support: 'Suporte técnico',
    billing: 'Questões de cobrança',
    privacy: 'Privacidade e LGPD',
    feature: 'Sugestão de funcionalidade',
    partnership: 'Parcerias',
    other: 'Outros'
  };

  const assuntoTexto = subjectMap[assunto] || assunto || 'Contato';

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Novo Contato - Health Area</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #667eea; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">📧 Novo Contato</h1>
        <p style="color: #f0f0f0; margin: 10px 0 0 0;">Health Area - Formulário de Contato</p>
      </div>
      
      <div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
        <h2 style="color: #667eea; margin-top: 0;">Nova mensagem recebida</h2>
        
        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea;">
          <p style="margin: 5px 0;"><strong>Nome:</strong> ${nome}</p>
          <p style="margin: 5px 0;"><strong>E-mail:</strong> ${email}</p>
          ${crp ? `<p style="margin: 5px 0;"><strong>CRP:</strong> ${crp}</p>` : ''}
          <p style="margin: 5px 0;"><strong>Assunto:</strong> ${assuntoTexto}</p>
        </div>
        
        <div style="background: #e7f3ff; border: 1px solid #667eea; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3 style="color: #667eea; margin-top: 0;">Mensagem:</h3>
          <p style="white-space: pre-wrap; margin: 0;">${mensagem}</p>
        </div>
        
        <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0; color: #856404;">
            <strong>📅 Data/Hora:</strong> ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}
          </p>
        </div>
        
        <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
        
        <p style="margin-top: 30px; color: #666; font-size: 14px;">
          Para responder, utilize o e-mail: <strong>${email}</strong>
        </p>
      </div>
      
      <div style="text-align: center; margin-top: 20px; color: #999; font-size: 12px;">
        <p>Este é um email automático do sistema Health Area.</p>
        <p>© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.</p>
      </div>
    </body>
    </html>
  `;

  const text = `
Novo Contato - Health Area

Nova mensagem recebida através do formulário de contato.

Nome: ${nome}
E-mail: ${email}
${crp ? `CRP: ${crp}` : ''}
Assunto: ${assuntoTexto}

Mensagem:
${mensagem}

Data/Hora: ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}

Para responder, utilize o e-mail: ${email}

Este é um email automático do sistema Health Area.
© ${new Date().getFullYear()} Health Area. Todos os direitos reservados.
  `;

  return transporter.sendMail({
    from: `Health Area <${
      process.env.EMAIL_USER || "lembretes.healtharea@gmail.com"
    }>`,
    to: "lembretes.healtharea@gmail.com",
    replyTo: email,
    subject: `📧 Novo Contato: ${assuntoTexto} - ${nome}`,
    html,
    text,
  });
}

module.exports = {
  enviarLembrete,
  enviarEmailCadastro,
  enviarEmailPagamentoAprovado,
  enviarEmailRecuperacaoSenha,
  enviarEmail2FA,
  enviarEmailNotificacaoLogin,
  enviarEmailPersonalizado,
  enviarEmailRenovacaoAssinatura,
  enviarEmailMensagem,
  enviarEmailFormulario,
  enviarEmailContato,
};
