// src/services/credentialsEmailService.ts
// Serviço para envio de email com credenciais de acesso

// eslint-disable-next-line @typescript-eslint/no-var-requires
const nodemailer = require('nodemailer');

interface CredentialsEmailData {
  name: string;
  email: string;
  password: string;
  loginUrl: string;
}

interface RegistrationEmailData {
  name: string;
  email: string;
  loginUrl: string;
  paymentUrl?: string;
}

interface PaymentApprovedEmailData {
  name: string;
  email: string;
  loginUrl: string;
  paymentAmount: number;
  paymentMethod?: string;
}

class CredentialsEmailService {
  private transporter: any;

  constructor() {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER || 'lembretes.healtharea@gmail.com',
        pass: process.env.EMAIL_PASS || ''
      }
    });
  }

  /**
   * Envia email com credenciais de acesso
   */
  async sendCredentialsEmail(data: CredentialsEmailData): Promise<void> {
    const { name, email, password, loginUrl } = data;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Bem-vindo ao Health Area</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0;">Health Area</h1>
          <p style="color: #f0f0f0; margin: 10px 0 0 0;">Sistema de Gestão para Consultórios de Psicologia</p>
        </div>
        
        <div style="background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
          <h2 style="color: #667eea; margin-top: 0;">Olá, ${name}! 👋</h2>
          
          <p>Sua conta foi criada com sucesso! Use as credenciais abaixo para acessar o sistema:</p>
          
          <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea;">
            <p style="margin: 10px 0;"><strong>Email:</strong> <code style="background: #fff; padding: 4px 8px; border-radius: 4px;">${email}</code></p>
            <p style="margin: 10px 0;"><strong>Senha:</strong> <code style="background: #fff; padding: 4px 8px; border-radius: 4px; font-size: 16px; letter-spacing: 2px;">${password}</code></p>
          </div>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${loginUrl}" 
               style="background: #667eea; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
              Acessar Sistema
            </a>
          </div>
          
          <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p style="margin: 0; color: #856404;">
              <strong>⚠️ Importante:</strong> Guarde estas credenciais em local seguro. 
              Recomendamos alterar a senha após o primeiro acesso.
            </p>
          </div>
          
          <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
          
          <h3 style="color: #667eea;">Próximos Passos:</h3>
          <ol style="padding-left: 20px;">
            <li>Acesse o sistema usando as credenciais acima</li>
            <li>Complete seu perfil profissional</li>
            <li>Cadastre seu primeiro paciente</li>
            <li>Comece a usar todas as funcionalidades!</li>
          </ol>
          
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

Sua conta foi criada com sucesso no Health Area!

CREDENCIAIS DE ACESSO:
Email: ${email}
Senha: ${password}

Acesse o sistema em: ${loginUrl}

IMPORTANTE: Guarde estas credenciais em local seguro. Recomendamos alterar a senha após o primeiro acesso.

Próximos Passos:
1. Acesse o sistema usando as credenciais acima
2. Complete seu perfil profissional
3. Cadastre seu primeiro paciente
4. Comece a usar todas as funcionalidades!

Se tiver dúvidas, entre em contato: suporte@healtharea.com.br

Este é um email automático. Por favor, não responda.
    `;

    try {
      await this.transporter.sendMail({
        from: `Health Area <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Bem-vindo ao Health Area - Suas Credenciais de Acesso',
        html,
        text
      });
      
      console.log(`✅ Email de credenciais enviado para: ${email}`);
    } catch (error) {
      console.error('❌ Erro ao enviar email de credenciais:', error);
      throw error;
    }
  }

  /**
   * Envia email de confirmação de cadastro
   */
  async sendRegistrationEmail(data: RegistrationEmailData): Promise<void> {
    const { name, email, loginUrl, paymentUrl } = data;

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
          
          ${paymentUrl ? `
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
          ` : `
          <div style="background: #d1ecf1; border: 1px solid #bee5eb; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p style="margin: 0; color: #0c5460;">
              <strong>ℹ️ Informação:</strong> Você receberá um link de pagamento em breve ou pode acessar o sistema para realizar o pagamento.
            </p>
          </div>
          `}
          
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

${paymentUrl ? `
PRÓXIMO PASSO: COMPLETE O PAGAMENTO
Para ativar sua conta, você precisa completar o pagamento da assinatura mensal.

Acesse: ${paymentUrl}

Valor: R$ 79,90/mês
` : `
Acesse o sistema em: ${loginUrl}
`}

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

    try {
      await this.transporter.sendMail({
        from: `Health Area <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Cadastro Realizado com Sucesso - Health Area',
        html,
        text
      });
      
      console.log(`✅ Email de cadastro enviado para: ${email}`);
    } catch (error) {
      console.error('❌ Erro ao enviar email de cadastro:', error);
      throw error;
    }
  }

  /**
   * Envia email de agradecimento após pagamento aprovado
   */
  async sendPaymentApprovedEmail(data: PaymentApprovedEmailData): Promise<void> {
    const { name, email, loginUrl, paymentAmount, paymentMethod } = data;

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
            <p style="margin: 10px 0; color: #155724;"><strong>Valor Pago:</strong> R$ ${paymentAmount.toFixed(2)}</p>
            ${paymentMethod ? `<p style="margin: 10px 0; color: #155724;"><strong>Método:</strong> ${paymentMethod}</p>` : ''}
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
${paymentMethod ? `Método: ${paymentMethod}` : ''}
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

    try {
      await this.transporter.sendMail({
        from: `Health Area <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Pagamento Aprovado - Sua Conta está Ativa! 🎉',
        html,
        text
      });
      
      console.log(`✅ Email de pagamento aprovado enviado para: ${email}`);
    } catch (error) {
      console.error('❌ Erro ao enviar email de pagamento aprovado:', error);
      throw error;
    }
  }
}

export const credentialsEmailService = new CredentialsEmailService();

