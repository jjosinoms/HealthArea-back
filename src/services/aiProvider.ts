import axios from "axios";

/**
 * Tipos de provedores de IA disponíveis
 */
export type AIProvider = "groq" | "huggingface" | "openai" | "ollama";

/**
 * Interface para resposta de um provedor de IA
 */
export interface AIResponse {
  text: string;
  provider: string;
  cached?: boolean;
}

/**
 * Classe base para provedores de IA
 */
abstract class BaseAIProvider {
  abstract name: string;
  abstract call(prompt: string, apiKey?: string): Promise<string>;
  
  protected formatError(error: any): string {
    if (error.response?.status === 429) {
      return "Limite de requisições atingido. Tente novamente em alguns instantes.";
    }
    if (error.response?.status === 401) {
      return "Chave de API inválida. Verifique as configurações.";
    }
    if (error.response?.data?.error?.message) {
      return error.response.data.error.message;
    }
    return "Erro ao processar solicitação de IA.";
  }
}


/**
 * Provedor Groq (RECOMENDADO - Tier gratuito muito generoso: até 14.400 req/min)
 * Modelos disponíveis: llama-3.1-8b-instant (padrão), llama-3.3-70b-versatile, gemma2-9b-it
 * NOTA: Modelos antigos (llama-3.1-70b-versatile, mixtral-8x7b-32768) foram descontinuados
 */
class GroqProvider extends BaseAIProvider {
  name = "Groq";
  
  async call(prompt: string, apiKey?: string): Promise<string> {
    if (!apiKey) {
      throw new Error("GROQ_API_KEY não configurada");
    }

    // Lista de modelos para tentar (em ordem de preferência)
    // Se GROQ_MODEL estiver configurado, tentar ele primeiro, depois os modelos padrão como fallback
    const defaultModels = [
      "llama-3.1-8b-instant",      // Modelo rápido e eficiente
      "llama-3.3-70b-versatile",   // Modelo de alta qualidade
      "gemma2-9b-it",              // Alternativa Gemma
      "llama-3.2-11b-versatile",   // Outra alternativa
      "llama-3.1-70b-versatile"    // Última tentativa (pode estar descontinuado)
    ];
    
    const modelsToTry = process.env.GROQ_MODEL 
      ? [process.env.GROQ_MODEL, ...defaultModels] // Tentar o configurado primeiro, depois os padrão
      : defaultModels;
    
    const url = `https://api.groq.com/openai/v1/chat/completions`;
    let lastError: any = null;

    // Tentar cada modelo até um funcionar
    for (const model of modelsToTry) {
      try {
        console.log(`🔄 Tentando modelo: ${model}`);
        const response = await axios.post(url, {
          model: model,
          messages: [
            { role: "system", content: "Você é um assistente inteligente especializado em auxiliar profissionais de saúde. Sempre responda em português brasileiro de forma profissional e útil." },
            { role: "user", content: prompt }
          ],
          temperature: 0.7,
          max_tokens: 2048,
        }, {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 30000
        });

        if (response.data?.choices && response.data.choices.length > 0) {
          console.log(`✅ Modelo ${model} funcionou!`);
          return response.data.choices[0].message.content || 'Não foi possível gerar uma resposta.';
        }
        return 'Não foi possível gerar uma resposta.';
      } catch (error: any) {
        lastError = error;
        
        // Verificar se o erro é sobre modelo descontinuado (diferentes formatos possíveis)
        const errorMessage = error.response?.data?.error?.message || error.message || '';
        const isDecommissioned = 
          errorMessage.includes('decommissioned') || 
          errorMessage.includes('no longer supported') ||
          errorMessage.includes('has been decommissioned') ||
          (error.response?.status === 400 && errorMessage.toLowerCase().includes('model'));
        
        if (isDecommissioned) {
          console.warn(`⚠️ Modelo ${model} foi descontinuado, tentando próximo modelo...`);
          // Se não for o último modelo, continuar para o próximo
          if (modelsToTry.indexOf(model) < modelsToTry.length - 1) {
            continue; // Tentar próximo modelo
          }
        }
        
        // Se for outro erro ou último modelo, lançar erro
        // Mas só lançar se não houver mais modelos para tentar
        if (!isDecommissioned || modelsToTry.indexOf(model) === modelsToTry.length - 1) {
          throw new Error(this.formatError(error));
        }
      }
    }

    // Se todos os modelos falharam, lançar último erro
    throw new Error(this.formatError(lastError));
  }
}

/**
 * Provedor Hugging Face Inference API
 * Tier gratuito: 30.000 requisições/mês
 */
class HuggingFaceProvider extends BaseAIProvider {
  name = "Hugging Face";
  
  async call(prompt: string, apiKey?: string): Promise<string> {
    if (!apiKey) {
      throw new Error("HUGGINGFACE_API_KEY não configurada");
    }

    // Usar modelo Meta Llama 3.1 8B (gratuito e bom para português)
    const model = process.env.HUGGINGFACE_MODEL || "meta-llama/Meta-Llama-3.1-8B-Instruct";
    const url = `https://api-inference.huggingface.co/models/${model}`;

    try {
      const response = await axios.post(url, {
        inputs: prompt,
        parameters: {
          max_new_tokens: 2048,
          temperature: 0.7,
          return_full_text: false
        }
      }, {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000 // Hugging Face pode ser mais lento
      });

      if (Array.isArray(response.data) && response.data.length > 0) {
        return response.data[0].generated_text || 'Não foi possível gerar uma resposta.';
      }
      if (response.data?.generated_text) {
        return response.data.generated_text;
      }
      return 'Não foi possível gerar uma resposta.';
    } catch (error: any) {
      // Se o modelo estiver carregando, retornar mensagem amigável
      if (error.response?.status === 503) {
        throw new Error("Modelo está carregando. Aguarde alguns segundos e tente novamente.");
      }
      throw new Error(this.formatError(error));
    }
  }
}

/**
 * Provedor OpenAI (GPT)
 * Tier gratuito limitado, mas pode ser usado como fallback
 */
class OpenAIProvider extends BaseAIProvider {
  name = "OpenAI";
  
  async call(prompt: string, apiKey?: string): Promise<string> {
    if (!apiKey) {
      throw new Error("OPENAI_API_KEY não configurada");
    }

    const model = process.env.OPENAI_MODEL || "gpt-3.5-turbo";
    const url = `https://api.openai.com/v1/chat/completions`;

    try {
      const response = await axios.post(url, {
        model: model,
        messages: [
          { role: "system", content: "Você é um assistente inteligente especializado em auxiliar profissionais de saúde. Sempre responda em português brasileiro de forma profissional e útil." },
          { role: "user", content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 2048,
      }, {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });

      if (response.data?.choices && response.data.choices.length > 0) {
        return response.data.choices[0].message.content || 'Não foi possível gerar uma resposta.';
      }
      return 'Não foi possível gerar uma resposta.';
    } catch (error: any) {
      throw new Error(this.formatError(error));
    }
  }
}

/**
 * Provedor Ollama (local - sem limites, mas requer servidor próprio)
 * Útil para desenvolvimento ou se você tiver um servidor dedicado
 */
class OllamaProvider extends BaseAIProvider {
  name = "Ollama";
  
  async call(prompt: string, apiKey?: string): Promise<string> {
    // Ollama não precisa de API key, mas precisa de URL do servidor
    const ollamaUrl = process.env.OLLAMA_URL || "http://localhost:11434";
    const model = process.env.OLLAMA_MODEL || "llama3.1:8b";
    const url = `${ollamaUrl}/api/generate`;

    try {
      const response = await axios.post(url, {
        model: model,
        prompt: prompt,
        stream: false,
        options: {
          temperature: 0.7,
          num_predict: 2048
        }
      }, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 120000 // Ollama pode ser mais lento
      });

      if (response.data?.response) {
        return response.data.response;
      }
      return 'Não foi possível gerar uma resposta.';
    } catch (error: any) {
      if (error.code === 'ECONNREFUSED') {
        throw new Error("Servidor Ollama não está rodando. Verifique se o Ollama está instalado e em execução.");
      }
      throw new Error(this.formatError(error));
    }
  }
}

/**
 * Gerenciador de provedores de IA
 * Permite alternar entre diferentes provedores e fazer fallback automático
 */
export class AIProviderManager {
  private providers: Map<AIProvider, BaseAIProvider> = new Map();
  private defaultProvider: AIProvider;

  constructor() {
    // Registrar todos os provedores (apenas Groq, Hugging Face, OpenAI e Ollama)
    this.providers.set("groq", new GroqProvider());
    this.providers.set("huggingface", new HuggingFaceProvider());
    this.providers.set("openai", new OpenAIProvider());
    this.providers.set("ollama", new OllamaProvider());

    // Se Groq estiver configurado, usar apenas ele
    if (process.env.GROQ_API_KEY) {
      this.defaultProvider = "groq";
      console.log('✅ Groq configurado como provedor padrão de IA');
    } else {
      // Caso contrário, usar variável de ambiente ou padrão
      const envProvider = (process.env.AI_PROVIDER || "groq").toLowerCase() as AIProvider;
      this.defaultProvider = this.providers.has(envProvider) ? envProvider : "groq";
      console.warn('⚠️ GROQ_API_KEY não encontrada. Usando provedor:', this.defaultProvider);
    }
  }

  /**
   * Obtém a chave de API apropriada para o provedor
   */
  private getApiKey(provider: AIProvider): string | undefined {
    switch (provider) {
      case "groq":
        return process.env.GROQ_API_KEY;
      case "huggingface":
        return process.env.HUGGINGFACE_API_KEY;
      case "openai":
        return process.env.OPENAI_API_KEY;
      case "ollama":
        return undefined; // Ollama não precisa de API key
      default:
        return undefined;
    }
  }

  /**
   * Verifica se um provedor está disponível (tem API key configurada)
   */
  isProviderAvailable(provider: AIProvider): boolean {
    if (provider === "ollama") {
      return true; // Ollama sempre disponível se o servidor estiver rodando
    }
    return !!this.getApiKey(provider);
  }

  /**
   * Obtém lista de provedores disponíveis
   * Se Groq estiver configurado, retorna apenas ele
   */
  getAvailableProviders(): AIProvider[] {
    // Se Groq estiver configurado, retornar apenas ele
    if (process.env.GROQ_API_KEY) {
      return ["groq"];
    }
    return Array.from(this.providers.keys()).filter(p => this.isProviderAvailable(p));
  }

  /**
   * Chama a IA usando o provedor especificado ou faz fallback automático
   * Se Groq estiver configurado, usa APENAS ele (ignora qualquer outro provedor especificado)
   */
  async call(prompt: string, preferredProvider?: AIProvider): Promise<AIResponse> {
    const providersToTry: AIProvider[] = [];
    
    // Se Groq estiver configurado, usar APENAS ele (ignorar qualquer provedor especificado)
    const groqApiKey = process.env.GROQ_API_KEY;
    if (groqApiKey) {
      console.log('🤖 Groq configurado - usando APENAS Groq (ignorando provedor especificado se houver)');
      if (preferredProvider && preferredProvider !== "groq") {
        console.warn(`⚠️ Provedor ${preferredProvider} foi especificado, mas será ignorado porque GROQ_API_KEY está configurada`);
      }
      providersToTry.push("groq");
    } else {
      console.warn('⚠️ GROQ_API_KEY não encontrada, tentando outros provedores');
      // Se um provedor foi especificado, tentar ele primeiro
      if (preferredProvider && this.isProviderAvailable(preferredProvider)) {
        providersToTry.push(preferredProvider);
      }
      
      // Adicionar provedor padrão se não estiver na lista
      if (!providersToTry.includes(this.defaultProvider) && this.isProviderAvailable(this.defaultProvider)) {
        providersToTry.push(this.defaultProvider);
      }
      
      // Adicionar outros provedores disponíveis como fallback (apenas se Groq não estiver configurado)
      const availableProviders = this.getAvailableProviders();
      for (const provider of availableProviders) {
        if (!providersToTry.includes(provider)) {
          providersToTry.push(provider);
        }
      }
    }

    // Tentar cada provedor até um funcionar
    let lastError: Error | null = null;
    for (const provider of providersToTry) {
      try {
        const providerInstance = this.providers.get(provider);
        if (!providerInstance) {
          console.warn(`⚠️ Provedor ${provider} não encontrado`);
          continue;
        }

        const apiKey = this.getApiKey(provider);
        if (!apiKey && provider !== "ollama") {
          console.warn(`⚠️ API key não encontrada para ${provider}`);
          continue;
        }

        console.log(`🔄 Chamando provedor: ${providerInstance.name}`);
        const text = await providerInstance.call(prompt, apiKey);
        console.log(`✅ Resposta recebida de ${providerInstance.name}`);
        
        return {
          text,
          provider: providerInstance.name
        };
      } catch (error: any) {
        lastError = error;
        console.error(`❌ Provedor ${provider} falhou:`, error.message);
        // Se Groq estiver configurado, não tentar outros provedores
        if (process.env.GROQ_API_KEY) {
          console.error('❌ Groq falhou e está configurado como único provedor. Parando.');
          break; // Parar imediatamente se Groq falhar
        }
        // Continuar para o próximo provedor apenas se Groq não estiver configurado
        continue;
      }
    }

    // Se todos os provedores falharam, lançar erro
    throw new Error(
      lastError?.message || 
      "Nenhum provedor de IA disponível. Configure GROQ_API_KEY (recomendado), HUGGINGFACE_API_KEY ou OPENAI_API_KEY."
    );
  }

  /**
   * Obtém informações sobre o provedor padrão
   */
  getDefaultProviderInfo(): { name: string; provider: AIProvider } {
    const providerInstance = this.providers.get(this.defaultProvider);
    return {
      name: providerInstance?.name || "Desconhecido",
      provider: this.defaultProvider
    };
  }
}

// Exportar instância singleton
export const aiProviderManager = new AIProviderManager();

