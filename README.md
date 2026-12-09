> **Cópia pública de portfólio — HealthArea (back-end)**
>
> Esta é uma cópia pública do projeto pessoal HealthArea (back-end em Node.js/Express/TypeScript), publicada a partir de um snapshot limpo do código, em um único commit, sem o histórico do repositório privado original. O projeto está atualmente desativado/offline. O front-end está em [HealthArea-front](https://github.com/jjosinoms/HealthArea-front).

# HealthArea Backend

Backend API para o Sistema de Gestão de Psicólogos desenvolvido com Node.js, Express, TypeScript e MongoDB.

## 🚀 Tecnologias

- **Node.js** - Runtime JavaScript
- **Express** - Framework web
- **TypeScript** - Superset do JavaScript
- **MongoDB** - Banco de dados NoSQL
- **Mongoose** - ODM para MongoDB
- **JWT** - Autenticação
- **Bcrypt** - Hash de senhas
- **Joi** - Validação de dados

## 📋 Pré-requisitos

- Node.js (versão 18 ou superior)
- MongoDB Atlas ou MongoDB local
- npm ou yarn

## 🔧 Instalação

1. **Clone o repositório e navegue para a pasta backend:**
\`\`\`bash
cd backend
\`\`\`

2. **Instale as dependências:**
\`\`\`bash
npm install
\`\`\`

3. **Configure as variáveis de ambiente:**
Crie um arquivo `.env` na raiz da pasta backend com as seguintes variáveis:
\`\`\`env
PORT=5000
JWT_SECRET=<JWT_SECRET>
MONGODB_URI=<MONGODB_URI>
NODE_ENV=development
JWT_EXPIRES_IN=8h
BCRYPT_ROUNDS=12
\`\`\`
> Nunca commite o .env. Em deploy, configure os segredos nas variaveis de ambiente da Vercel.

5. **Execute o seeder para criar dados de exemplo:**
\`\`\`bash
npm run seed
\`\`\`

6. **Inicie o servidor de desenvolvimento:**
\`\`\`bash
npm run dev
\`\`\`

O servidor estará rodando em `http://localhost:5000`

## 📚 Endpoints da API

### Autenticação
- `POST /api/auth/login` - Login do usuário
- `GET /api/auth/me` - Obter dados do usuário atual
- `PUT /api/auth/password` - Atualizar senha
- `POST /api/auth/logout` - Logout

### Usuários (Admin)
- `GET /api/users` - Listar usuários
- `GET /api/users/:id` - Obter usuário específico
- `POST /api/users` - Criar usuário
- `PUT /api/users/:id` - Atualizar usuário
- `DELETE /api/users/:id` - Remover usuário

### Pacientes (Psicólogo)
- `GET /api/patients` - Listar pacientes
- `GET /api/patients/:id` - Obter paciente específico
- `POST /api/patients` - Criar paciente
- `PUT /api/patients/:id` - Atualizar paciente
- `DELETE /api/patients/:id` - Remover paciente

### Sessões (Psicólogo)
- `GET /api/sessions` - Listar sessões
- `GET /api/sessions/:id` - Obter sessão específica
- `POST /api/sessions` - Criar sessão
- `PUT /api/sessions/:id` - Atualizar sessão
- `DELETE /api/sessions/:id` - Remover sessão
- `PUT /api/sessions/:id/status` - Atualizar status da sessão
- `PUT /api/sessions/:id/payment` - Atualizar status de pagamento

### Prontuários (Psicólogo)
- `GET /api/medical-records` - Listar prontuários
- `GET /api/medical-records/:id` - Obter prontuário específico
- `POST /api/medical-records` - Criar prontuário
- `PUT /api/medical-records/:id` - Atualizar prontuário
- `DELETE /api/medical-records/:id` - Remover prontuário

### Dashboard
- `GET /api/dashboard/psychologist` - Dashboard do psicólogo
- `GET /api/dashboard/admin` - Dashboard do administrador

## 🔐 Autenticação

A API usa JWT (JSON Web Tokens) para autenticação. Inclua o token no header das requisições:

\`\`\`
Authorization: Bearer <seu_token_jwt>
\`\`\`

## 👥 Usuários de Teste

Após executar o seeder, você terá os seguintes usuários:

**Administrador:**
- Email: `admin@psicoclinica.com`
- Senha: `<senha-de-teste>`

**Psicólogos:**
- Email: `ana@psicoclinica.com` | Senha: `<senha-de-teste>`
- Email: `carlos@psicoclinica.com` | Senha: `<senha-de-teste>`

## 🛡️ Segurança

- Senhas são hasheadas com bcrypt
- Rate limiting implementado
- Validação de dados com Joi
- Headers de segurança com Helmet
- CORS configurado

## 📊 Estrutura do Banco de Dados

### Collections:
- **users** - Usuários (psicólogos e admin)
- **patients** - Pacientes
- **sessions** - Sessões de terapia
- **medicalrecords** - Prontuários médicos

## 🚀 Scripts Disponíveis

- `npm run dev` - Inicia o servidor em modo desenvolvimento
- `npm run build` - Compila o TypeScript
- `npm start` - Inicia o servidor em produção
- `npm run seed` - Popula o banco com dados de exemplo
- `npm test` - Executa os testes

## 📝 Logs

Os logs são configurados com Morgan:
- **Desenvolvimento:** Logs detalhados
- **Produção:** Logs combinados

## 🔧 Health Check

Endpoint de verificação de saúde da API:
\`\`\`
GET /health
\`\`\`

Retorna informações sobre o status do servidor, timestamp e uptime.
# Deployment ready
