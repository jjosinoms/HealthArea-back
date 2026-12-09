/**
 * Script de teste para verificar se o sistema está usando APENAS Groq
 * 
 * Uso:
 * 1. Configure GROQ_API_KEY no .env
 * 2. Inicie o servidor
 * 3. Execute: node test-groq-api.js
 * 
 * O script irá:
 * - Verificar se GROQ_API_KEY está configurada
 * - Testar o endpoint /api/ai/status
 * - Testar o endpoint /api/ai/chat
 * - Verificar se apenas Groq está sendo usado
 */

require('dotenv').config();
const axios = require('axios');

// Configuração
// Tenta usar API_URL do .env, senão tenta BACKEND_URL, senão usa produção
const BASE_URL = process.env.API_URL || 
                 process.env.BACKEND_URL || 
                 'https://backend.healtharea.com.br';
const TEST_TOKEN = process.env.TEST_AUTH_TOKEN || ''; // Token de autenticação para teste

// Cores para output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

async function testGroqConfiguration() {
  log('\n🧪 Testando configuração do Groq...\n', 'cyan');
  log(`🌐 URL da API: ${BASE_URL}`, 'cyan');
  log(`📡 Endpoint completo: ${BASE_URL}/api/ai/status`, 'cyan');
  if (TEST_TOKEN) {
    log(`🔑 Token de autenticação: ${TEST_TOKEN.substring(0, 10)}...`, 'cyan');
  } else {
    log('⚠️  Token de autenticação não configurado (TEST_AUTH_TOKEN)', 'yellow');
    log('   O endpoint /api/ai/status requer autenticação', 'yellow');
    log('   Configure TEST_AUTH_TOKEN no .env ou faça login para obter um token', 'yellow');
  }
  log('', 'reset');

  // 1. Verificar variáveis de ambiente
  log('1️⃣ Verificando variáveis de ambiente...', 'blue');
  const groqApiKey = process.env.GROQ_API_KEY;
  const groqModel = process.env.GROQ_MODEL || 'llama-3.1-8b-instant';
  
  if (!groqApiKey) {
    log('❌ GROQ_API_KEY não encontrada no .env', 'red');
    log('   Configure GROQ_API_KEY no arquivo .env', 'yellow');
    return false;
  }
  
  log(`✅ GROQ_API_KEY configurada (${groqApiKey.substring(0, 10)}...)`, 'green');
  log(`✅ GROQ_MODEL: ${groqModel}`, 'green');

  // 2. Testar endpoint de status
  log('\n2️⃣ Testando endpoint /api/ai/status...', 'blue');
  log(`   URL: ${BASE_URL}/api/ai/status`, 'cyan');
  
  if (!TEST_TOKEN) {
    log('⚠️  Pulando teste de status (TEST_AUTH_TOKEN não configurado)', 'yellow');
    log('   Para testar, configure TEST_AUTH_TOKEN no .env', 'yellow');
    log('   Ou faça login via API e use o token retornado', 'yellow');
  } else {
    try {
      const statusResponse = await axios.get(`${BASE_URL}/api/ai/status`, {
        headers: { 'Authorization': `Bearer ${TEST_TOKEN}` },
        validateStatus: () => true,
        timeout: 10000
      });

    if (statusResponse.status === 401) {
      log('⚠️  Autenticação necessária. Configure TEST_AUTH_TOKEN no .env', 'yellow');
      log('   Ou faça login e use o token de autenticação', 'yellow');
    } else if (statusResponse.status === 200) {
      const data = statusResponse.data;
      log(`✅ Status: ${JSON.stringify(data, null, 2)}`, 'green');
      
      if (data.data?.provider === 'Groq' || data.data?.providerType === 'groq') {
        log('✅ Provedor padrão é Groq', 'green');
      } else {
        log(`⚠️  Provedor padrão não é Groq: ${data.data?.provider}`, 'yellow');
      }

      if (data.data?.availableProviders?.length === 1 && data.data.availableProviders[0] === 'groq') {
        log('✅ Apenas Groq está disponível (correto!)', 'green');
      } else {
        log(`⚠️  Múltiplos provedores disponíveis: ${JSON.stringify(data.data?.availableProviders)}`, 'yellow');
        log('   Isso não deveria acontecer se GROQ_API_KEY estiver configurada', 'yellow');
      }
      } else {
        log(`❌ Erro ao verificar status: ${statusResponse.status}`, 'red');
        log(`   Resposta: ${JSON.stringify(statusResponse.data)}`, 'red');
      }
    } catch (error) {
      log(`❌ Erro ao conectar com a API: ${error.message}`, 'red');
      if (error.code === 'ECONNREFUSED') {
        log('   Certifique-se de que o servidor está rodando', 'yellow');
        log(`   Tentando conectar em: ${BASE_URL}`, 'yellow');
      } else if (error.code === 'ENOTFOUND' || error.code === 'ETIMEDOUT') {
        log(`   Não foi possível conectar em: ${BASE_URL}`, 'yellow');
        log('   Verifique se a URL está correta ou se o servidor está acessível', 'yellow');
        log('   Dica: Configure API_URL ou BACKEND_URL no .env', 'yellow');
      } else if (error.response) {
        log(`   Status: ${error.response.status}`, 'red');
        log(`   Data: ${JSON.stringify(error.response.data)}`, 'red');
      }
      log(`\n💡 Dicas:`, 'cyan');
      log('   1. Verifique se o servidor está rodando', 'yellow');
      log('   2. Configure API_URL ou BACKEND_URL no .env', 'yellow');
      log('   3. Exemplo: API_URL=https://backend.healtharea.com.br', 'yellow');
      log('   4. Para local: API_URL=http://localhost:5000', 'yellow');
      log('   5. Configure TEST_AUTH_TOKEN no .env com um token válido', 'yellow');
      return false;
    }
  }

  // 3. Testar endpoint de chat (se tiver token)
  if (TEST_TOKEN) {
    log('\n3️⃣ Testando endpoint /api/ai/chat...', 'blue');
    try {
      const chatResponse = await axios.post(
        `${BASE_URL}/api/ai/chat`,
        {
          message: 'Olá, você está funcionando? Responda apenas "Sim, estou funcionando!"',
          action: 'general',
          provider: 'huggingface' // Tentar forçar outro provedor para testar se será ignorado
        },
        {
          headers: {
            'Authorization': `Bearer ${TEST_TOKEN}`,
            'Content-Type': 'application/json'
          },
          validateStatus: () => true
        }
      );

      if (chatResponse.status === 200) {
        const data = chatResponse.data;
        log(`✅ Chat funcionando!`, 'green');
        log(`   Provedor usado: ${data.data?.provider}`, 'cyan');
        
        if (data.data?.provider === 'Groq') {
          log('✅ Sistema está usando Groq (mesmo com provider=huggingface na requisição)', 'green');
          log('   Isso confirma que apenas Groq é usado quando configurado!', 'green');
        } else {
          log(`❌ Sistema não está usando Groq! Provedor usado: ${data.data?.provider}`, 'red');
          log('   Isso não deveria acontecer se GROQ_API_KEY estiver configurada', 'red');
        }
        
        if (data.data?.response) {
          log(`\n📝 Resposta da IA:`, 'cyan');
          log(`   ${data.data.response.substring(0, 200)}...`, 'reset');
        }
      } else if (chatResponse.status === 401) {
        log('⚠️  Token de autenticação inválido', 'yellow');
        log('   Configure um token válido em TEST_AUTH_TOKEN', 'yellow');
      } else if (chatResponse.status === 429) {
        log('⚠️  Rate limit atingido. Aguarde um momento e tente novamente', 'yellow');
      } else {
        log(`❌ Erro no chat: ${chatResponse.status}`, 'red');
        log(`   Resposta: ${JSON.stringify(chatResponse.data)}`, 'red');
      }
    } catch (error) {
      log(`❌ Erro ao testar chat: ${error.message}`, 'red');
      if (error.response) {
        log(`   Status: ${error.response.status}`, 'red');
        log(`   Data: ${JSON.stringify(error.response.data)}`, 'red');
      }
    }
  } else {
    log('\n⚠️  Pulando teste de chat (TEST_AUTH_TOKEN não configurado)', 'yellow');
    log('   Para testar o chat, configure TEST_AUTH_TOKEN no .env', 'yellow');
  }

  // 4. Resumo final
  log('\n📊 Resumo do teste:', 'cyan');
  log('   - GROQ_API_KEY está configurada', groqApiKey ? 'green' : 'red');
  log('   - Verifique os logs acima para confirmar que apenas Groq está sendo usado', 'yellow');
  log('\n✅ Teste concluído!\n', 'green');

  return true;
}

// Executar teste
testGroqConfiguration().catch(error => {
  log(`\n❌ Erro fatal: ${error.message}`, 'red');
  process.exit(1);
});

