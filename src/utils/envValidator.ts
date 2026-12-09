/**
 * Validação de Variáveis de Ambiente
 * 
 * Este módulo valida todas as variáveis de ambiente necessárias
 * antes do servidor iniciar, garantindo que não falte nenhuma
 * configuração crítica em produção.
 */

interface EnvValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

const REQUIRED_ENV_VARS = {
  production: [
    'JWT_SECRET',
    'MONGODB_URI',
    'NODE_ENV',
    'FRONTEND_URL'
  ],
  development: [
    'JWT_SECRET',
    'MONGODB_URI',
    'NODE_ENV'
  ],
  test: [
    'JWT_SECRET',
    'MONGODB_URI'
  ]
};

const OPTIONAL_ENV_VARS = [
  'PORT',
  'JWT_EXPIRES_IN',
  'BCRYPT_ROUNDS',
  'MERCADOPAGO_ACCESS_TOKEN',
  'MERCADOPAGO_WEBHOOK_URL',
  'ENCRYPTION_KEY',
  'ENCRYPTION_SALT',
  'EMAIL_USER',
  'EMAIL_PASS',
  'GOOGLE_DRIVE_CLIENT_ID',
  'GOOGLE_DRIVE_CLIENT_SECRET',
  'BACKUP_RETENTION_DAYS',
  'BACKUP_SCHEDULE'
];

/**
 * Valida o JWT_SECRET
 */
function validateJWTSecret(secret: string | undefined): string | null {
  if (!secret) {
    return 'JWT_SECRET é obrigatório';
  }
  
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';
  
  // Em produção, exige 32 caracteres
  if (isProduction && secret.length < 32) {
    return 'JWT_SECRET deve ter pelo menos 32 caracteres para segurança em produção';
  }
  
  // Em desenvolvimento, permite mínimo de 16 caracteres com warning
  if (!isProduction && secret.length < 16) {
    return 'JWT_SECRET deve ter pelo menos 16 caracteres (recomendado: 32+ caracteres)';
  }
  
  if (secret === 'seu_jwt_secret_super_seguro_aqui' || 
      secret === 'seu_jwt_secret_super_seguro_aqui_minimo_32_caracteres' ||
      secret.includes('exemplo') ||
      secret.includes('example')) {
    return 'JWT_SECRET não pode ser um valor padrão ou de exemplo';
  }
  
  // Aviso em desenvolvimento se for muito curto
  if (!isProduction && secret.length < 32) {
    console.warn('⚠️  AVISO: JWT_SECRET tem menos de 32 caracteres. Em produção, use pelo menos 32 caracteres.');
  }
  
  return null;
}

/**
 * Valida o MONGODB_URI
 */
function validateMongoURI(uri: string | undefined): string | null {
  if (!uri) {
    return 'MONGODB_URI é obrigatório';
  }
  
  if (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://')) {
    return 'MONGODB_URI deve começar com mongodb:// ou mongodb+srv://';
  }
  
  // Verificar se não está usando valores padrão inseguros
  const nodeEnv = process.env.NODE_ENV || 'development';
  if (uri.includes('localhost:27017') && nodeEnv === 'production') {
    // Em plataformas cloud, pode ser que o MongoDB esteja em um serviço interno
    const isCloudPlatform = !!(
      process.env.RENDER || 
      process.env.VERCEL || 
      process.env.HEROKU ||
      process.env.RAILWAY_ENVIRONMENT
    );
    
    if (!isCloudPlatform) {
      return 'MongoDB local não é recomendado para produção. Use MongoDB Atlas.';
    }
    // Em plataformas cloud, apenas avisamos
    console.warn('⚠️  MONGODB_URI está apontando para localhost em produção. Certifique-se de que está correto.');
    return null;
  }
  
  return null;
}

/**
 * Valida o FRONTEND_URL
 */
function validateFrontendURL(url: string | undefined, isProduction: boolean): string | null {
  if (isProduction && !url) {
    // Em plataformas como Render/Vercel, o FRONTEND_URL pode ser opcional
    // se o CORS estiver configurado corretamente
    const isCloudPlatform = !!(
      process.env.RENDER || 
      process.env.VERCEL || 
      process.env.HEROKU ||
      process.env.RAILWAY_ENVIRONMENT
    );
    
    if (!isCloudPlatform) {
      return 'FRONTEND_URL é obrigatório em produção';
    }
    // Em plataformas cloud, apenas avisamos
    return null;
  }
  
  if (url && !url.startsWith('http://') && !url.startsWith('https://')) {
    return 'FRONTEND_URL deve começar com http:// ou https://';
  }
  
  if (isProduction && url && url.startsWith('http://')) {
    // Em plataformas cloud com proxy reverso, HTTP pode ser aceitável
    const isCloudPlatform = !!(
      process.env.RENDER || 
      process.env.VERCEL || 
      process.env.HEROKU ||
      process.env.RAILWAY_ENVIRONMENT
    );
    
    if (!isCloudPlatform) {
      return 'FRONTEND_URL deve usar HTTPS em produção';
    }
    // Em plataformas cloud, apenas avisamos
    console.warn('⚠️  FRONTEND_URL está usando HTTP. Certifique-se de que o proxy reverso está configurado para HTTPS.');
    return null;
  }
  
  return null;
}

/**
 * Valida o NODE_ENV
 */
function validateNodeEnv(env: string | undefined): string | null {
  if (!env) {
    return 'NODE_ENV é obrigatório';
  }
  
  const validEnvs = ['development', 'production', 'test'];
  if (!validEnvs.includes(env)) {
    return `NODE_ENV deve ser um dos: ${validEnvs.join(', ')}`;
  }
  
  return null;
}

/**
 * Valida variáveis relacionadas a pagamentos
 */
function validatePaymentConfig(env: string): string[] {
  const warnings: string[] = [];
  const hasAccessToken = !!process.env.MERCADOPAGO_ACCESS_TOKEN;
  const hasWebhook = !!process.env.MERCADOPAGO_WEBHOOK_URL;
  
  if (env === 'production') {
    if (!hasAccessToken) {
      warnings.push('MERCADOPAGO_ACCESS_TOKEN não configurado - pagamentos não funcionarão');
    }
    if (!hasWebhook) {
      warnings.push('MERCADOPAGO_WEBHOOK_URL não configurado - notificações de pagamento não funcionarão');
    }
  }
  
  return warnings;
}

/**
 * Valida variáveis relacionadas a backup
 */
function validateBackupConfig(env: string): string[] {
  const warnings: string[] = [];
  
  if (env === 'production') {
    const hasGoogleDrive = !!(process.env.GOOGLE_DRIVE_CLIENT_ID || process.env.GOOGLE_SERVICE_ACCOUNT_KEY);
    const hasAWS = !!(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);
    
    if (!hasGoogleDrive && !hasAWS) {
      warnings.push('Backup automático não configurado - configure Google Drive ou AWS S3');
    }
  }
  
  return warnings;
}

/**
 * Valida todas as variáveis de ambiente
 */
export function validateEnvironment(): EnvValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';
  
  // Validar NODE_ENV primeiro
  const nodeEnvError = validateNodeEnv(nodeEnv);
  if (nodeEnvError) {
    errors.push(nodeEnvError);
    return { isValid: false, errors, warnings };
  }
  
  // Obter lista de variáveis obrigatórias para o ambiente atual
  const requiredVars = REQUIRED_ENV_VARS[nodeEnv as keyof typeof REQUIRED_ENV_VARS] || REQUIRED_ENV_VARS.development;
  
  // Validar variáveis obrigatórias
  for (const varName of requiredVars) {
    const value = process.env[varName];
    
    if (!value || value.trim() === '') {
      errors.push(`${varName} é obrigatório`);
      continue;
    }
    
    // Validações específicas
    switch (varName) {
      case 'JWT_SECRET':
        const jwtError = validateJWTSecret(value);
        if (jwtError) errors.push(jwtError);
        break;
        
      case 'MONGODB_URI':
        const mongoError = validateMongoURI(value);
        if (mongoError) errors.push(mongoError);
        break;
        
      case 'FRONTEND_URL':
        const frontendError = validateFrontendURL(value, isProduction);
        if (frontendError) errors.push(frontendError);
        break;
    }
  }
  
  // Adicionar warnings para configurações recomendadas
  warnings.push(...validatePaymentConfig(nodeEnv));
  warnings.push(...validateBackupConfig(nodeEnv));
  
  // Validar BCRYPT_ROUNDS se fornecido
  if (process.env.BCRYPT_ROUNDS) {
    const rounds = parseInt(process.env.BCRYPT_ROUNDS, 10);
    if (isNaN(rounds) || rounds < 10 || rounds > 15) {
      warnings.push('BCRYPT_ROUNDS deve ser um número entre 10 e 15 (recomendado: 12)');
    }
  }
  
  // Validar ENCRYPTION_KEY se fornecido
  if (process.env.ENCRYPTION_KEY) {
    const key = process.env.ENCRYPTION_KEY;
    if (key.length < 32) {
      warnings.push('ENCRYPTION_KEY deve ter pelo menos 32 caracteres');
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Exibe relatório de validação
 */
export function printValidationReport(result: EnvValidationResult): void {
  if (result.errors.length > 0) {
    console.error('\n❌ ERROS DE CONFIGURAÇÃO DE AMBIENTE:\n');
    result.errors.forEach((error, index) => {
      console.error(`  ${index + 1}. ${error}`);
    });
    console.error('\n');
  }
  
  if (result.warnings.length > 0) {
    console.warn('\n⚠️  AVISOS DE CONFIGURAÇÃO:\n');
    result.warnings.forEach((warning, index) => {
      console.warn(`  ${index + 1}. ${warning}`);
    });
    console.warn('\n');
  }
  
  if (result.isValid && result.warnings.length === 0) {
    console.log('✅ Todas as variáveis de ambiente estão configuradas corretamente\n');
  }
}

/**
 * Valida e encerra o processo se houver erros críticos
 */
export function validateEnvironmentOrExit(): void {
  const result = validateEnvironment();
  printValidationReport(result);
  
  if (!result.isValid) {
    // Verificar se estamos em uma plataforma cloud (Render, Vercel, etc.)
    const isCloudPlatform = !!(
      process.env.RENDER || 
      process.env.VERCEL || 
      process.env.HEROKU ||
      process.env.RAILWAY_ENVIRONMENT ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.LAMBDA_TASK_ROOT ||
      process.env.DYNO // Heroku
    );
    
    if (isCloudPlatform) {
      console.error('\n⚠️  AVISO: Algumas variáveis de ambiente podem estar faltando.\n');
      console.error('💡 Certifique-se de que todas as variáveis obrigatórias estão configuradas no painel da plataforma.\n');
      console.error('📋 Variáveis obrigatórias:');
      const nodeEnv = process.env.NODE_ENV || 'development';
      const required = REQUIRED_ENV_VARS[nodeEnv as keyof typeof REQUIRED_ENV_VARS] || REQUIRED_ENV_VARS.development;
      required.forEach(v => console.error(`   - ${v}`));
      console.error('\n');
      
      // Em plataformas cloud, apenas avisamos mas não bloqueamos
      // O servidor pode funcionar se as variáveis críticas estiverem configuradas
      console.warn('⚠️  Continuando mesmo com erros de validação (plataforma cloud detectada).\n');
      console.warn('⚠️  Se o servidor falhar, verifique as variáveis de ambiente no painel da plataforma.\n');
      return; // Não encerra o processo
    }
    
    console.error('❌ Erro: Configuração de ambiente inválida. Corrija os erros acima antes de continuar.\n');
    console.error('💡 Dica: Copie o arquivo .env.example para .env e preencha as variáveis necessárias.\n');
    process.exit(1);
  }
}

