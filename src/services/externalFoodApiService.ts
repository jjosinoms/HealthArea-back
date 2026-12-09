/**
 * Serviço de Busca de Alimentos
 * 
 * ✅ USA APENAS ARQUIVO JSON LOCAL (alimentos_brasileiros_completo.json)
 * ✅ SEM chamadas de API externa
 * ✅ Busca RÁPIDA e OFFLINE
 * ✅ 222+ alimentos brasileiros com dados completos
 * 
 * NOTA: Open Food Facts e USDA foram removidos - usa apenas JSON local
 */

import axios from "axios"
import * as fs from "fs"
import * as path from "path"

export interface ExternalFood {
  name: string
  calories: number
  proteins: number
  carbs: number
  fats: number
  fiber?: number
  sodium?: number
  calcium?: number
  iron?: number
  potassium?: number // Potássio (novo campo do JSON expandido)
  magnesium?: number // Magnésio (novo campo do JSON expandido)
  source: "OPEN_FOOD_FACTS" | "TACO"
}

class ExternalFoodApiService {
  private readonly OPEN_FOOD_FACTS_URL = "https://world.openfoodfacts.org/api/v2"
  private readonly OPEN_FOOD_FACTS_BR_URL = "https://br.openfoodfacts.org/api/v2" // Versão brasileira (português)
  private tacoDatabaseCache: ExternalFood[] | null = null // Cache do JSON para busca rápida


  /**
   * Buscar alimento no Open Food Facts
   * Base de dados open source com produtos do mundo todo
   * NÃO requer API key - funciona sempre!
   * Prioriza produtos brasileiros (português)
   */
  async searchOpenFoodFacts(query: string, pageSize = 20): Promise<ExternalFood[]> {
    try {
      // Tentar primeiro a versão brasileira (português)
      let url = `${this.OPEN_FOOD_FACTS_BR_URL}/search`
      let params = {
        search_terms: query,
        page_size: pageSize,
        fields: "product_name,nutriments,serving_size,countries_tags",
        json: true,
        countries_tags: "en:brazil", // Priorizar produtos do Brasil
      }

      let apiResponse: any = null
      
      try {
        // Tentar primeiro a versão brasileira (português)
        apiResponse = await axios.get(url, { 
          params, 
          timeout: 15000,
          headers: {
            'Accept': 'application/json',
            'User-Agent': 'NutritionSystem/1.0',
          }
        })
      } catch (brError) {
        // Se falhar, tentar versão mundial
        url = `${this.OPEN_FOOD_FACTS_URL}/search`
        const worldParams = {
          search_terms: query,
          page_size: pageSize,
          fields: "product_name,nutriments,serving_size,countries_tags",
          json: true,
        }
        apiResponse = await axios.get(url, { 
          params: worldParams, 
          timeout: 15000,
          headers: {
            'Accept': 'application/json',
            'User-Agent': 'NutritionSystem/1.0',
          }
        })
      }

      const response = apiResponse

      if (!response.data || !response.data.products) {
        return []
      }

      // Priorizar produtos brasileiros
      const products = response.data.products || []
      
      // Separar produtos brasileiros dos outros
      const brazilianProducts = products.filter((p: any) => 
        p.countries_tags?.includes("en:brazil") || 
        p.countries_tags?.includes("brazil") ||
        p.product_name?.toLowerCase().includes(query.toLowerCase())
      )
      
      const otherProducts = products.filter((p: any) => 
        !brazilianProducts.includes(p)
      )
      
      // Combinar: brasileiros primeiro
      const sortedProducts = [...brazilianProducts, ...otherProducts]
      
      // Normalizar query para busca
      const queryLower = query.toLowerCase().trim()
      const queryWords = queryLower.split(/\s+/).filter(w => w.length > 2) // Palavras com mais de 2 caracteres
      
      return sortedProducts
        .filter((product: any) => {
          // Filtrar produtos válidos
          if (!product.nutriments) return false
          if (!product.product_name || product.product_name.trim() === "") return false
          
          // Filtrar produtos que não têm dados nutricionais básicos
          const nutriments = product.nutriments || {}
          const hasCalories = nutriments["energy-kcal_100g"] || nutriments["energy-kcal"]
          const hasProteins = nutriments["proteins_100g"] || nutriments.proteins
          const hasCarbs = nutriments["carbohydrates_100g"] || nutriments.carbohydrates
          const hasFats = nutriments["fat_100g"] || nutriments.fat
          
          // Deve ter pelo menos calorias ou algum macronutriente
          if (!hasCalories && !hasProteins && !hasCarbs && !hasFats) return false
          
          // FILTRO DE RELEVÂNCIA: Verificar se o produto realmente contém a busca
          const productNameLower = product.product_name.toLowerCase()
          
          // Se a busca tem apenas uma palavra, deve estar no nome do produto
          if (queryWords.length === 1) {
            const searchWord = queryWords[0]
            // Verificar se a palavra está no nome (não apenas como substring de outra palavra)
            const wordRegex = new RegExp(`\\b${searchWord}\\b`, 'i')
            if (!wordRegex.test(productNameLower)) {
              // Se não encontrou como palavra completa, verificar se está contida
              if (!productNameLower.includes(searchWord)) {
                return false
              }
            }
          } else {
            // Se tem múltiplas palavras, pelo menos uma deve estar no nome
            const hasRelevantWord = queryWords.some(word => {
              const wordRegex = new RegExp(`\\b${word}\\b`, 'i')
              return wordRegex.test(productNameLower) || productNameLower.includes(word)
            })
            if (!hasRelevantWord) return false
          }
          
          return true
        })
        .map((product: any) => {
          const nutriments = product.nutriments || {}
          const servingSize = product.serving_size || 100 // Default 100g

          // Valores são por 100g, então precisamos ajustar se houver serving_size
          const factor = servingSize / 100

          const calories = Math.round((nutriments["energy-kcal_100g"] || nutriments["energy-kcal"] || 0) * factor)
          const proteins = Math.round((nutriments["proteins_100g"] || nutriments.proteins || 0) * factor * 10) / 10
          const carbs = Math.round((nutriments["carbohydrates_100g"] || nutriments.carbohydrates || 0) * factor * 10) / 10
          const fats = Math.round((nutriments["fat_100g"] || nutriments.fat || 0) * factor * 10) / 10

          return {
            name: product.product_name.trim(),
            calories: calories || 0,
            proteins: proteins || 0,
            carbs: carbs || 0,
            fats: fats || 0,
            fiber: nutriments["fiber_100g"] ? Math.round(nutriments["fiber_100g"] * factor * 10) / 10 : undefined,
            sodium: nutriments["sodium_100g"] ? Math.round(nutriments["sodium_100g"] * factor * 10) / 10 : undefined,
            source: "OPEN_FOOD_FACTS" as const,
          }
        })
        .filter((food: ExternalFood) => {
          // Filtrar alimentos sem dados nutricionais válidos
          // Deve ter pelo menos calorias > 0 ou algum macronutriente > 0
          return food.calories > 0 || food.proteins > 0 || food.carbs > 0 || food.fats > 0
        })
        .map((food: ExternalFood) => {
          // Adicionar score de relevância baseado em quão bem o nome corresponde à busca
          const foodNameLower = food.name.toLowerCase()
          const queryLower = query.toLowerCase().trim()
          const queryWords = queryLower.split(/\s+/).filter(w => w.length > 2)
          
          let relevanceScore = 0
          
          // Score maior se a busca completa está no nome
          if (foodNameLower.includes(queryLower)) {
            relevanceScore += 10
          }
          
          // Score maior se palavras individuais estão no nome
          queryWords.forEach(word => {
            const wordRegex = new RegExp(`\\b${word}\\b`, 'i')
            if (wordRegex.test(foodNameLower)) {
              relevanceScore += 5
            } else if (foodNameLower.includes(word)) {
              relevanceScore += 2
            }
          })
          
          // Score negativo para produtos que claramente não são o que foi buscado
          const irrelevantKeywords: { [key: string]: string[] } = {
            'maçã': ['chocolate', 'creme', 'bonbon', 'milka', 'chef', 'gastronomique'],
            'maça': ['chocolate', 'creme', 'bonbon', 'milka', 'chef', 'gastronomique'],
            'feijão': ['água', 'water', 'eau', 'leite', 'milk', 'lait', 'fromage', 'queijo'],
            'feijao': ['água', 'water', 'eau', 'leite', 'milk', 'lait', 'fromage', 'queijo'],
            'arroz': ['água', 'water', 'eau', 'leite', 'milk', 'lait'],
            'frango': ['água', 'water', 'eau', 'leite', 'milk', 'lait'],
          }
          
          const queryKey = queryLower.replace(/[^a-z0-9]/g, '')
          if (irrelevantKeywords[queryKey]) {
            irrelevantKeywords[queryKey].forEach(keyword => {
              if (foodNameLower.includes(keyword)) {
                relevanceScore -= 20 // Penalidade alta
              }
            })
          }
          
          return { ...food, _relevanceScore: relevanceScore }
        })
        .filter((food: any) => {
          // Remover produtos com score negativo (claramente irrelevantes)
          return food._relevanceScore > 0
        })
        .sort((a: any, b: any) => {
          // Ordenar por relevância (maior score primeiro)
          return b._relevanceScore - a._relevanceScore
        })
        .map((food: any) => {
          // Remover o score antes de retornar
          const { _relevanceScore, ...foodWithoutScore } = food
          return foodWithoutScore as ExternalFood
        })
    } catch (error: any) {
      console.error("❌ Erro ao buscar alimento no Open Food Facts:", error.message || error)
      return []
    }
  }


  /**
   * Buscar alimento no JSON local TACO (rápido e direto)
   * Usa apenas o arquivo JSON local - sem chamadas de API externa
   */
  async searchTACOFood(query: string): Promise<ExternalFood[]> {
    // Usar diretamente o JSON local (mais rápido)
    return this.searchTACOLocal(query)
  }

  /**
   * Carregar base de dados TACO do arquivo JSON (com cache)
   * Suporta JSON expandido com 222+ alimentos brasileiros
   * Cache é mantido em memória para busca ultra-rápida
   */
  private loadTACODatabase(): ExternalFood[] {
    // Se já tem cache, retornar direto (muito mais rápido - evita ler arquivo novamente)
    if (this.tacoDatabaseCache) {
      return this.tacoDatabaseCache
    }

    try {
      // Tentar diferentes caminhos possíveis
      const possiblePaths = [
        path.join(__dirname, '../../alimentos_brasileiros_completo.json'), // Desenvolvimento
        path.join(process.cwd(), 'alimentos_brasileiros_completo.json'), // Raiz do projeto
        path.join(process.cwd(), 'src/alimentos_brasileiros_completo.json'), // Alternativa
      ]

      let jsonData: string | null = null
      let jsonPath: string | null = null
      
      for (const testPath of possiblePaths) {
        try {
          if (fs.existsSync(testPath)) {
            jsonData = fs.readFileSync(testPath, 'utf-8')
            jsonPath = testPath
            break
          }
        } catch (err) {
          continue
        }
      }

      if (!jsonData) {
        throw new Error('Arquivo JSON não encontrado em nenhum dos caminhos')
      }

      const data = JSON.parse(jsonData)

      const foods: ExternalFood[] = []

      // Processar todos os grupos alimentares
      if (data.grupos_alimentares && Array.isArray(data.grupos_alimentares)) {
        data.grupos_alimentares.forEach((grupo: any) => {
          if (grupo.alimentos && Array.isArray(grupo.alimentos)) {
            grupo.alimentos.forEach((alimento: any) => {
              foods.push({
                name: alimento.nome || "Alimento desconhecido",
                calories: alimento.energia_kcal || 0,
                proteins: alimento.proteinas_g || 0,
                carbs: alimento.carboidratos_g || 0,
                fats: alimento.lipideos_g || 0,
                fiber: alimento.fibras_g,
                sodium: alimento.sodio_mg,
                calcium: alimento.calcio_mg,
                iron: alimento.ferro_mg,
                potassium: alimento.potassio_mg, // Novo campo do JSON expandido
                magnesium: alimento.magnesio_mg, // Novo campo do JSON expandido
                source: "TACO" as const,
              })
            })
          }
        })
      }

      // Armazenar em cache para próximas buscas (muito mais rápido - não precisa ler arquivo novamente)
      this.tacoDatabaseCache = foods

      // Log de sucesso com informações do JSON
      const totalAlimentos = foods.length
      const versao = data.metadata?.versao || 'desconhecida'
      const totalGrupos = data.grupos_alimentares?.length || 0
      console.log(`✅ Base de dados TACO carregada e em cache: ${totalAlimentos} alimentos em ${totalGrupos} grupos (versão ${versao})`)

      return foods
    } catch (error) {
      console.error("❌ Erro ao carregar base de dados TACO do JSON:", error)
      // Retornar base mínima em caso de erro
      return this.getMinimalTACODatabase()
    }
  }

  /**
   * Base de dados mínima TACO (fallback se JSON não carregar)
   */
  private getMinimalTACODatabase(): ExternalFood[] {
    return [
      // Leguminosas
      { name: "Feijão preto cozido", calories: 77, proteins: 4.5, carbs: 14, fats: 0.5, fiber: 8.4, source: "TACO" as const },
      { name: "Feijão carioca cozido", calories: 76, proteins: 4.8, carbs: 13.6, fats: 0.5, fiber: 6.4, source: "TACO" as const },
      { name: "Arroz branco cozido", calories: 128, proteins: 2.5, carbs: 28, fats: 0.3, fiber: 1.6, source: "TACO" as const },
      { name: "Frango grelhado", calories: 159, proteins: 31, carbs: 0, fats: 3.6, fiber: 0, source: "TACO" as const },
      { name: "Maçã", calories: 56, proteins: 0.3, carbs: 15, fats: 0.2, fiber: 2.4, source: "TACO" as const },
    ]
  }

  /**
   * Buscar em dados locais TACO (fallback quando API não está disponível)
   * Usa o arquivo JSON completo de alimentos brasileiros
   */
  private searchTACOLocal(query: string): ExternalFood[] {
    // Carregar base de dados do JSON
    const tacoDatabase = this.loadTACODatabase()

    const queryLower = query.toLowerCase().trim()
    const queryWords = queryLower.split(/\s+/).filter((w: string) => w.length > 1)
    
    // Busca mais inteligente: verifica se alguma palavra da busca está no nome do alimento
    return tacoDatabase.filter((food: ExternalFood) => {
      const foodNameLower = food.name.toLowerCase()
      
      // Se busca tem apenas uma palavra, verificar se está contida
      if (queryWords.length === 1) {
        return foodNameLower.includes(queryWords[0])
      }
      
      // Se tem múltiplas palavras, verificar se pelo menos uma está no nome
      return queryWords.some((word: string) => foodNameLower.includes(word))
    })
    // Ordenar por relevância (alimentos que começam com a busca primeiro)
    .sort((a: ExternalFood, b: ExternalFood) => {
      const aStarts = a.name.toLowerCase().startsWith(queryLower) ? 1 : 0
      const bStarts = b.name.toLowerCase().startsWith(queryLower) ? 1 : 0
      return bStarts - aStarts
    })
  }

  /**
   * Buscar em múltiplas fontes e combinar resultados
   * PRIORIDADE: JSON local TACO (RÁPIDO - sem chamadas de API externa)
   * Open Food Facts apenas como último recurso se não encontrar nada
   */
  async searchMultipleSources(query: string): Promise<ExternalFood[]> {
    try {
      // Buscar APENAS no JSON local TACO (SEM APIs externas)
      const tacoResults = this.searchTACOLocal(query)
      
      // Retornar resultados do JSON local (limitar a 50)
      return tacoResults.slice(0, 50)
    } catch (error) {
      console.error("❌ Erro ao buscar alimentos no JSON local:", error)
      // Em caso de erro, retornar vazio
      return []
    }
  }
}

export default new ExternalFoodApiService()

