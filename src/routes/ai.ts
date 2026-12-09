import express, { Request, Response } from "express";
import { authenticate, AuthRequest } from "../middleware/auth";
import { aiProviderManager } from "../services/aiProvider";
import { aiRateLimit } from "../middleware/aiRateLimit";

const router = express.Router();

// Cache simples para evitar chamadas repetidas
const responseCache = new Map<string, { response: string; timestamp: number; provider: string }>();
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutos

/**
 * Constrói o prompt do sistema baseado na ação
 */
function buildSystemPrompt(action?: string): string {
  const basePrompt = `Você é um assistente inteligente do sistema HealthArea, especializado em auxiliar profissionais de saúde (psicólogos, médicos, nutricionistas, dentistas). 

Suas características:
- Sempre responda em português brasileiro
- Seja profissional, objetivo e útil
- Forneça informações baseadas em evidências quando aplicável
- Lembre sempre que suas sugestões são auxiliares e não substituem a avaliação clínica profissional
- Seja empático e respeitoso
- Formate suas respostas de forma clara e organizada`;

  switch (action) {
    case 'general':
      return `${basePrompt}\n\nVocê está em modo de conversa geral. Ajude o profissional com dúvidas, informações e tarefas diversas.`;
    case 'clinical':
      return `${basePrompt}\n\nVocê está em modo de assistência clínica. Ajude com questões relacionadas a atendimento, diagnóstico, tratamento e documentação clínica. Sempre inclua disclaimers apropriados.`;
    case 'documentation':
      return `${basePrompt}\n\nVocê está em modo de documentação. Ajude a estruturar, organizar e melhorar registros clínicos, prontuários e evoluções.`;
    case 'research':
      return `${basePrompt}\n\nVocê está em modo de pesquisa. Ajude a encontrar informações, explicar conceitos e resumir conteúdos acadêmicos/científicos.`;
    default:
      return basePrompt;
  }
}

/**
 * GET /api/ai/status - Verifica se o serviço de IA está disponível
 */
router.get("/status", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const availableProviders = aiProviderManager.getAvailableProviders();
    const defaultProviderInfo = aiProviderManager.getDefaultProviderInfo();
    
    // Log para debug
    console.log('📊 Status da IA solicitado');
    console.log('   Provedor padrão:', defaultProviderInfo.name);
    console.log('   Provedores disponíveis:', availableProviders);
    console.log('   GROQ_API_KEY configurada:', !!process.env.GROQ_API_KEY);
    
    return res.json({
      success: true,
      data: {
        available: availableProviders.length > 0,
        provider: defaultProviderInfo.name,
        providerType: defaultProviderInfo.provider,
        availableProviders: availableProviders,
        features: ['chat', 'summarize', 'suggest', 'analyze']
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Erro ao verificar status' });
  }
});

/**
 * POST /api/ai/chat - Chat geral com o assistente de IA
 */
router.post("/chat", authenticate, aiRateLimit, async (req: AuthRequest, res: Response) => {
  try {
    const { message, action, provider } = req.body;
    const userId = req.user?._id;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ success: false, message: 'Mensagem é obrigatória' });
    }

    // Verificar qual provedor está configurado
    const groqConfigured = !!process.env.GROQ_API_KEY;
    console.log(`📨 Nova mensagem recebida. Groq configurado: ${groqConfigured}`);

    const systemPrompt = buildSystemPrompt(action);
    const fullPrompt = `${systemPrompt}\n\nUsuário: ${message}`;

    // Verificar cache (sempre usar cache se disponível, independente do provedor)
    const cacheKey = `${userId}-${action}-${message.substring(0, 100)}`;
    const cached = responseCache.get(cacheKey);
    
    // Usar cache se válido (independente do provedor - cache é por mensagem, não por provedor)
    if (cached && (Date.now() - cached.timestamp) < CACHE_DURATION) {
      // Se o cache é de outro provedor e Groq está configurado, limpar mas ainda usar se válido
      if (groqConfigured && cached.provider !== 'Groq') {
        console.log(`🔄 Cache antigo do ${cached.provider} encontrado, mas Groq está configurado. Limpando cache antigo.`);
        responseCache.delete(cacheKey); // Limpar cache antigo
      } else {
        // Usar cache válido (mesmo que seja de Groq ou outro provedor válido)
        console.log(`✅ Usando resposta em cache (provedor: ${cached.provider})`);
        return res.json({ 
          success: true, 
          data: { 
            response: cached.response, 
            cached: true,
            provider: cached.provider
          } 
        });
      }
    }

    // Chamar provedor de IA
    // Se Groq estiver configurado, o parâmetro 'provider' será ignorado e apenas Groq será usado
    if (process.env.GROQ_API_KEY && provider && provider !== 'groq') {
      console.log(`⚠️ Provedor '${provider}' foi especificado, mas será ignorado porque GROQ_API_KEY está configurada. Usando apenas Groq.`);
    }
    console.log(`🤖 Chamando provedor de IA...`);
    const aiResponse = await aiProviderManager.call(fullPrompt, provider);
    console.log(`✅ Resposta recebida do provedor: ${aiResponse.provider}`);

    // Cachear resposta
    responseCache.set(cacheKey, { 
      response: aiResponse.text, 
      timestamp: Date.now(),
      provider: aiResponse.provider
    });
    if (responseCache.size > 100) {
      const oldestKey = responseCache.keys().next().value;
      if (oldestKey) responseCache.delete(oldestKey);
    }

    return res.json({ 
      success: true, 
      data: { 
        response: aiResponse.text, 
        action, 
        cached: false,
        provider: aiResponse.provider
      } 
    });

  } catch (error: any) {
    console.error('❌ Erro no chat com IA:', error);
    const errorMessage = error.message || 'Erro ao processar solicitação';
    
    if (errorMessage.includes('Limite de requisições')) {
      return res.status(429).json({ success: false, message: errorMessage });
    }
    if (errorMessage.includes('não configurada') || errorMessage.includes('Nenhum provedor')) {
      return res.status(503).json({ success: false, message: errorMessage });
    }
    return res.status(500).json({ success: false, message: errorMessage });
  }
});

/**
 * POST /api/ai/summarize - Resumir texto/conteúdo
 */
router.post("/summarize", authenticate, aiRateLimit, async (req: AuthRequest, res: Response) => {
  try {
    const { content, type, provider } = req.body;

    if (!content || typeof content !== 'string') {
      return res.status(400).json({ success: false, message: 'Conteúdo é obrigatório' });
    }

    let prompt = '';
    switch (type) {
      case 'article':
        prompt = `Resuma o seguinte artigo de forma clara, destacando pontos principais para profissionais de saúde:\n\n${content}`;
        break;
      case 'evolution':
        prompt = `Faça um resumo objetivo desta evolução de paciente, destacando pontos-chave e progressos:\n\n${content}`;
        break;
      case 'record':
        prompt = `Resuma este prontuário de forma estruturada, destacando diagnósticos e tratamentos:\n\n${content}`;
        break;
      default:
        prompt = `Resuma o seguinte conteúdo de forma clara e objetiva:\n\n${content}`;
    }

    const aiResponse = await aiProviderManager.call(prompt, provider);
    return res.json({ 
      success: true, 
      data: { 
        summary: aiResponse.text, 
        type,
        provider: aiResponse.provider
      } 
    });

  } catch (error: any) {
    console.error('Erro ao resumir:', error);
    return res.status(500).json({ 
      success: false, 
      message: error.message || 'Erro ao resumir conteúdo' 
    });
  }
});

/**
 * POST /api/ai/suggest - Obter sugestões clínicas
 */
router.post("/suggest", authenticate, aiRateLimit, async (req: AuthRequest, res: Response) => {
  try {
    const { type, data, provider } = req.body;

    if (!type) {
      return res.status(400).json({ success: false, message: 'Tipo de sugestão é obrigatório' });
    }

    let prompt = '';
    switch (type) {
      case 'therapeutic_plan':
        prompt = `Sugira um plano terapêutico inicial baseado nestas informações (sugestão auxiliar, não substitui avaliação clínica):\n\n${JSON.stringify(data)}\n\nInclua: objetivos, abordagens, frequência de sessões e pontos de atenção.`;
        break;
      case 'session_notes':
        prompt = `Ajude a estruturar estas anotações de sessão de forma profissional:\n\n${JSON.stringify(data)}\n\nOrganize em: estado mental, temas abordados, intervenções, resposta do paciente, plano.`;
        break;
      default:
        prompt = `Forneça sugestões profissionais para: ${JSON.stringify(data)}`;
    }

    const aiResponse = await aiProviderManager.call(prompt, provider);
    return res.json({
      success: true,
      data: {
        suggestions: aiResponse.text,
        type,
        provider: aiResponse.provider,
        disclaimer: 'Sugestões auxiliares. Não substituem avaliação profissional.'
      }
    });

  } catch (error: any) {
    console.error('Erro ao sugerir:', error);
    return res.status(500).json({ 
      success: false, 
      message: error.message || 'Erro ao gerar sugestões' 
    });
  }
});

/**
 * POST /api/ai/analyze - Analisar texto
 */
router.post("/analyze", authenticate, aiRateLimit, async (req: AuthRequest, res: Response) => {
  try {
    const { text, analysisType, provider } = req.body;

    if (!text) {
      return res.status(400).json({ success: false, message: 'Texto é obrigatório' });
    }

    let prompt = '';
    switch (analysisType) {
      case 'sentiment':
        prompt = `Analise o sentimento e emoções predominantes neste texto:\n\n${text}`;
        break;
      case 'themes':
        prompt = `Identifique os principais temas e assuntos abordados:\n\n${text}`;
        break;
      case 'clinical':
        prompt = `Faça uma análise clínica breve deste relato (auxiliar, não substitui avaliação profissional):\n\n${text}`;
        break;
      default:
        prompt = `Analise este texto de forma abrangente:\n\n${text}`;
    }

    const aiResponse = await aiProviderManager.call(prompt, provider);
    return res.json({ 
      success: true, 
      data: { 
        analysis: aiResponse.text, 
        analysisType,
        provider: aiResponse.provider
      } 
    });

  } catch (error: any) {
    console.error('Erro na análise:', error);
    return res.status(500).json({ 
      success: false, 
      message: error.message || 'Erro ao analisar texto' 
    });
  }
});

export default router;
