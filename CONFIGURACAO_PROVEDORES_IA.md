# 🤖 Configuração de Provedores de IA

O sistema agora suporta múltiplos provedores de IA, permitindo alternar entre diferentes serviços quando um atinge o limite de requisições.

## 📋 Provedores Disponíveis

### 1. **Groq** ⭐ RECOMENDADO (Tier Gratuito Muito Generoso)

**Por que usar:**
- ✅ **Até 14.400 requisições por minuto** no tier gratuito
- ✅ Sem necessidade de cartão de crédito
- ✅ Muito rápido (inferência acelerada)
- ✅ Modelos de alta qualidade (Llama 3.1, Mixtral)

**Como configurar:**

1. Acesse: https://console.groq.com/
2. Crie uma conta gratuita
3. Vá em "API Keys" e crie uma nova chave
4. Adicione no `.env`:
```bash
AI_PROVIDER=groq
GROQ_API_KEY=sua_chave_aqui
GROQ_MODEL=llama-3.1-70b-versatile  # Opcional: llama-3.1-70b-versatile, mixtral-8x7b-32768, gemma-7b-it
```

**Modelos disponíveis:**
- `llama-3.1-70b-versatile` (melhor qualidade, recomendado)
- `mixtral-8x7b-32768` (mais rápido)
- `gemma-7b-it` (mais leve)

---

### 2. **Hugging Face** (Tier Gratuito: 30.000 req/mês)

**Por que usar:**
- ✅ 30.000 requisições gratuitas por mês
- ✅ Muitos modelos disponíveis
- ✅ Boa qualidade

**Como configurar:**

1. Acesse: https://huggingface.co/
2. Crie uma conta gratuita
3. Vá em Settings > Access Tokens e crie um token
4. Adicione no `.env`:
```bash
AI_PROVIDER=huggingface
HUGGINGFACE_API_KEY=seu_token_aqui
HUGGINGFACE_MODEL=meta-llama/Meta-Llama-3.1-8B-Instruct  # Opcional
```

**Modelos recomendados:**
- `meta-llama/Meta-Llama-3.1-8B-Instruct` (português)
- `mistralai/Mistral-7B-Instruct-v0.2`
- `google/flan-t5-xxl`

---

### 3. **Google Gemini** (Original)

**Limitações:**
- ⚠️ Limite de requisições no tier gratuito
- ⚠️ Pode atingir o limite rapidamente

**Como configurar:**

```bash
AI_PROVIDER=gemini
GEMINI_API_KEY=sua_chave_aqui
```

---

### 4. **OpenAI** (GPT-3.5/GPT-4)

**Limitações:**
- ⚠️ Tier gratuito muito limitado
- 💰 Pago por uso após o limite

**Como configurar:**

1. Acesse: https://platform.openai.com/
2. Crie uma conta e adicione créditos
3. Vá em API Keys e crie uma chave
4. Adicione no `.env`:
```bash
AI_PROVIDER=openai
OPENAI_API_KEY=sua_chave_aqui
OPENAI_MODEL=gpt-3.5-turbo  # Opcional: gpt-3.5-turbo, gpt-4, gpt-4-turbo
```

---

### 5. **Ollama** (Local - Sem Limites)

**Por que usar:**
- ✅ **Sem limites de requisições** (roda localmente)
- ✅ Totalmente gratuito
- ✅ Dados nunca saem do seu servidor

**Limitações:**
- ⚠️ Requer servidor próprio com recursos adequados
- ⚠️ Precisa instalar o Ollama no servidor

**Como configurar:**

1. Instale o Ollama: https://ollama.ai/
2. Baixe um modelo: `ollama pull llama3.1:8b`
3. Adicione no `.env`:
```bash
AI_PROVIDER=ollama
OLLAMA_URL=http://localhost:11434  # Ou URL do seu servidor Ollama
OLLAMA_MODEL=llama3.1:8b  # Opcional
```

---

## 🔄 Sistema de Fallback Automático

O sistema possui **fallback automático**! Se o provedor preferido falhar (limite atingido, erro, etc.), ele automaticamente tenta os outros provedores disponíveis na seguinte ordem:

1. Provedor especificado na requisição (se disponível)
2. Provedor padrão configurado em `AI_PROVIDER`
3. Outros provedores disponíveis (em ordem de prioridade)

**Exemplo:**
- Se `AI_PROVIDER=groq` e o Groq atingir o limite, o sistema automaticamente tenta Hugging Face, depois Gemini, etc.

---

## ⚙️ Configuração Recomendada

Para começar rapidamente com o melhor provedor gratuito:

```bash
# .env
AI_PROVIDER=groq
GROQ_API_KEY=sua_chave_groq_aqui

# Fallbacks (opcional, mas recomendado)
HUGGINGFACE_API_KEY=seu_token_hf_aqui
GEMINI_API_KEY=sua_chave_gemini_aqui
```

Dessa forma, se o Groq falhar, o sistema automaticamente usa Hugging Face ou Gemini.

---

## 🧪 Testando a Configuração

Após configurar, teste o endpoint de status:

```bash
GET /api/ai/status
```

Resposta esperada:
```json
{
  "success": true,
  "data": {
    "available": true,
    "provider": "Groq",
    "providerType": "groq",
    "availableProviders": ["groq", "huggingface", "gemini"],
    "features": ["chat", "summarize", "suggest", "analyze"]
  }
}
```

---

## 📊 Comparação de Provedores

| Provedor | Tier Gratuito | Velocidade | Qualidade | Recomendado |
|----------|---------------|------------|-----------|-------------|
| **Groq** | ⭐⭐⭐⭐⭐ 14.400 req/min | ⭐⭐⭐⭐⭐ Muito rápido | ⭐⭐⭐⭐ Alta | ✅ **SIM** |
| **Hugging Face** | ⭐⭐⭐⭐ 30k req/mês | ⭐⭐⭐ Média | ⭐⭐⭐⭐ Boa | ✅ Sim |
| **Ollama** | ⭐⭐⭐⭐⭐ Ilimitado | ⭐⭐⭐ Depende do hardware | ⭐⭐⭐⭐ Boa | ✅ Se tiver servidor |
| **Gemini** | ⭐⭐ Limitado | ⭐⭐⭐⭐ Rápido | ⭐⭐⭐⭐⭐ Excelente | ⚠️ Se não atingir limite |
| **OpenAI** | ⭐ Muito limitado | ⭐⭐⭐⭐ Rápido | ⭐⭐⭐⭐⭐ Excelente | ⚠️ Pago após limite |

---

## 🚀 Migração do Gemini para Groq

Se você estava usando Gemini e atingiu o limite:

1. **Crie conta no Groq** (gratuito, sem cartão): https://console.groq.com/
2. **Obtenha a API Key**
3. **Atualize o `.env`**:
   ```bash
   # Remova ou comente GEMINI_API_KEY (opcional, pode manter como fallback)
   # GEMINI_API_KEY=sua_chave_antiga
   
   # Adicione Groq
   AI_PROVIDER=groq
   GROQ_API_KEY=sua_nova_chave_groq
   ```
4. **Reinicie o servidor**
5. **Pronto!** O sistema agora usa Groq por padrão, mas ainda pode usar Gemini como fallback se configurado.

---

## 💡 Dicas

1. **Configure múltiplos provedores** para ter fallback automático
2. **Groq é a melhor opção gratuita** para começar
3. **Ollama é ideal** se você tem um servidor dedicado e quer privacidade total
4. **Monitore os limites** através dos logs do servidor
5. **Use cache** - o sistema já tem cache de 5 minutos para evitar chamadas repetidas

---

## ❓ Problemas Comuns

### "Nenhum provedor de IA disponível"
- Verifique se pelo menos uma API key está configurada
- Verifique se as variáveis de ambiente estão corretas no `.env`

### "Limite de requisições atingido"
- O sistema tentará automaticamente outro provedor
- Configure múltiplos provedores para fallback

### "Modelo está carregando" (Hugging Face)
- Aguarde alguns segundos e tente novamente
- Modelos gratuitos do Hugging Face podem demorar para carregar na primeira vez

### Ollama não conecta
- Verifique se o Ollama está rodando: `ollama list`
- Verifique a URL em `OLLAMA_URL`
- Se estiver em servidor remoto, configure o firewall adequadamente

---

## 📝 Notas

- O sistema mantém **compatibilidade total** com o código existente
- Todas as rotas continuam funcionando da mesma forma
- O provedor usado é retornado na resposta para monitoramento
- Cache funciona normalmente independente do provedor

