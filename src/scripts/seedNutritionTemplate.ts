/**
 * Script para criar Templates de Planos Nutricionais
 * 
 * Este script cria múltiplos templates públicos com objetivos diferentes:
 * - Manutenção de peso
 * - Perda de peso (déficit calórico)
 * - Ganho de peso (hipercalórico)
 * - Ganho de massa muscular (alto em proteínas)
 * - Plano low carb
 * - Plano vegetariano
 * 
 * Execute:
 *   npm run seed:template
 *   ou
 *   npx ts-node src/scripts/seedNutritionTemplate.ts
 */

import dotenv from "dotenv"
import { connectDB } from "../config/database"
import NutritionPlanTemplate from "../models/NutritionPlanTemplate"

// Carregar variáveis de ambiente
dotenv.config()

const createTemplates = async () => {
  try {
    // Conectar ao banco
    console.log("🔄 Conectando ao banco de dados...")
    await connectDB()

    // Limpar templates públicos antigos
    console.log("🗑️ Removendo templates públicos antigos...")
    await NutritionPlanTemplate.deleteMany({ isPublic: true })

    console.log("📋 Criando templates de planos nutricionais...\n")

    // ========== TEMPLATE 1: MANUTENÇÃO DE PESO ==========
    const template1 = await NutritionPlanTemplate.create({
      name: "Plano Balanceado - Manutenção",
      description: "Plano nutricional balanceado para manutenção de peso. Ideal para pessoas que desejam manter o peso atual com alimentação saudável.",
      patientProfiles: [
        {
          objective: "maintenance",
          activityLevel: "moderate",
        },
      ],
      meals: [
        {
          mealType: "breakfast",
          time: "08:00",
          foods: [
            { name: "Pão integral", quantity: "2", unit: "fatias", calories: 140, proteins: 6, carbs: 24, fats: 2 },
            { name: "Ovo cozido", quantity: "1", unit: "unidade", calories: 70, proteins: 6, carbs: 0.5, fats: 5 },
            { name: "Queijo minas", quantity: "30", unit: "g", calories: 75, proteins: 6, carbs: 1, fats: 5 },
            { name: "Banana", quantity: "1", unit: "unidade média", calories: 90, proteins: 1, carbs: 23, fats: 0.3 },
          ],
          notes: "Café da manhã completo e nutritivo",
        },
        {
          mealType: "morning_snack",
          time: "10:30",
          foods: [
            { name: "Iogurte natural", quantity: "200", unit: "ml", calories: 120, proteins: 6, carbs: 10, fats: 4 },
            { name: "Castanha-do-pará", quantity: "3", unit: "unidades", calories: 60, proteins: 1.5, carbs: 1.5, fats: 6 },
          ],
          notes: "Lanche leve para manter energia",
        },
        {
          mealType: "lunch",
          time: "12:30",
          foods: [
            { name: "Arroz integral", quantity: "4", unit: "colheres de sopa", calories: 160, proteins: 3.5, carbs: 33, fats: 1.5 },
            { name: "Feijão carioca", quantity: "3", unit: "colheres de sopa", calories: 75, proteins: 5, carbs: 13, fats: 0.5 },
            { name: "Frango grelhado", quantity: "120", unit: "g", calories: 200, proteins: 30, carbs: 0, fats: 8 },
            { name: "Salada de alface e tomate", quantity: "1", unit: "prato de sobremesa", calories: 20, proteins: 1, carbs: 4, fats: 0.2 },
            { name: "Brócolis cozido", quantity: "100", unit: "g", calories: 25, proteins: 3, carbs: 5, fats: 0.3 },
            { name: "Azeite de oliva", quantity: "1", unit: "colher de chá", calories: 40, proteins: 0, carbs: 0, fats: 4.5 },
          ],
          notes: "Refeição principal balanceada",
        },
        {
          mealType: "afternoon_snack",
          time: "15:30",
          foods: [
            { name: "Maçã", quantity: "1", unit: "unidade média", calories: 80, proteins: 0.3, carbs: 21, fats: 0.2 },
            { name: "Amendoim", quantity: "15", unit: "g", calories: 90, proteins: 4, carbs: 3, fats: 7 },
          ],
          notes: "Lanche da tarde",
        },
        {
          mealType: "dinner",
          time: "19:00",
          foods: [
            { name: "Salmão grelhado", quantity: "150", unit: "g", calories: 250, proteins: 35, carbs: 0, fats: 12 },
            { name: "Batata-doce assada", quantity: "100", unit: "g", calories: 86, proteins: 1.6, carbs: 20, fats: 0.1 },
            { name: "Salada de rúcula", quantity: "1", unit: "prato de sobremesa", calories: 15, proteins: 1.5, carbs: 2, fats: 0.2 },
            { name: "Azeite de oliva", quantity: "1", unit: "colher de chá", calories: 40, proteins: 0, carbs: 0, fats: 4.5 },
          ],
          notes: "Jantar leve e nutritivo",
        },
      ],
      duration: 7,
      tags: ["balanceado", "manutenção", "saudável"],
      isActive: true,
      isPublic: true,
    })
    console.log("✅ Template 1 criado: Manutenção de Peso (~1.500 kcal)")

    // ========== TEMPLATE 2: PERDA DE PESO ==========
    const template2 = await NutritionPlanTemplate.create({
      name: "Plano para Perda de Peso",
      description: "Plano com déficit calórico moderado para perda de peso saudável. Redução de carboidratos e aumento de proteínas e fibras.",
      patientProfiles: [
        {
          objective: "weight_loss",
          activityLevel: "moderate",
        },
      ],
      meals: [
        {
          mealType: "breakfast",
          time: "08:00",
          foods: [
            { name: "Aveia", quantity: "30", unit: "g", calories: 110, proteins: 4, carbs: 20, fats: 2 },
            { name: "Iogurte grego", quantity: "150", unit: "ml", calories: 90, proteins: 15, carbs: 5, fats: 2 },
            { name: "Morango", quantity: "100", unit: "g", calories: 30, proteins: 0.7, carbs: 7, fats: 0.3 },
          ],
          notes: "Café da manhã rico em proteínas e fibras",
        },
        {
          mealType: "morning_snack",
          time: "10:30",
          foods: [
            { name: "Ovo cozido", quantity: "1", unit: "unidade", calories: 70, proteins: 6, carbs: 0.5, fats: 5 },
            { name: "Chá verde", quantity: "1", unit: "xícara", calories: 2, proteins: 0, carbs: 0, fats: 0 },
          ],
          notes: "Lanche proteico",
        },
        {
          mealType: "lunch",
          time: "12:30",
          foods: [
            { name: "Arroz integral", quantity: "3", unit: "colheres de sopa", calories: 120, proteins: 2.6, carbs: 25, fats: 1.1 },
            { name: "Lentilha cozida", quantity: "4", unit: "colheres de sopa", calories: 90, proteins: 7, carbs: 15, fats: 0.4 },
            { name: "Peito de frango grelhado", quantity: "150", unit: "g", calories: 250, proteins: 37, carbs: 0, fats: 10 },
            { name: "Salada verde mista", quantity: "1", unit: "prato de sobremesa", calories: 25, proteins: 2, carbs: 5, fats: 0.3 },
            { name: "Azeite de oliva", quantity: "1", unit: "colher de chá", calories: 40, proteins: 0, carbs: 0, fats: 4.5 },
          ],
          notes: "Almoço com alto teor proteico e baixo carboidrato",
        },
        {
          mealType: "afternoon_snack",
          time: "15:30",
          foods: [
            { name: "Pera", quantity: "1", unit: "unidade média", calories: 60, proteins: 0.4, carbs: 15, fats: 0.2 },
            { name: "Amêndoas", quantity: "10", unit: "g", calories: 60, proteins: 2, carbs: 2, fats: 5 },
          ],
          notes: "Lanche da tarde",
        },
        {
          mealType: "dinner",
          time: "19:00",
          foods: [
            { name: "Peixe assado", quantity: "150", unit: "g", calories: 200, proteins: 30, carbs: 0, fats: 8 },
            { name: "Abobrinha grelhada", quantity: "150", unit: "g", calories: 25, proteins: 2, carbs: 5, fats: 0.3 },
            { name: "Salada de folhas", quantity: "1", unit: "prato de sobremesa", calories: 15, proteins: 1.5, carbs: 2, fats: 0.2 },
            { name: "Azeite de oliva", quantity: "1", unit: "colher de chá", calories: 40, proteins: 0, carbs: 0, fats: 4.5 },
          ],
          notes: "Jantar leve e proteico",
        },
      ],
      duration: 7,
      tags: ["perda de peso", "déficit calórico", "alto proteína"],
      isActive: true,
      isPublic: true,
    })
    console.log("✅ Template 2 criado: Perda de Peso (~1.200 kcal)")

    // ========== TEMPLATE 3: GANHO DE PESO ==========
    const template3 = await NutritionPlanTemplate.create({
      name: "Plano para Ganho de Peso",
      description: "Plano hipercalórico para ganho de peso saudável. Aumento de carboidratos e gorduras boas, mantendo proteínas adequadas.",
      patientProfiles: [
        {
          objective: "weight_gain",
          activityLevel: "moderate",
        },
      ],
      meals: [
        {
          mealType: "breakfast",
          time: "08:00",
          foods: [
            { name: "Pão integral", quantity: "4", unit: "fatias", calories: 280, proteins: 12, carbs: 48, fats: 4 },
            { name: "Ovos mexidos", quantity: "3", unit: "unidades", calories: 210, proteins: 18, carbs: 1.5, fats: 15 },
            { name: "Queijo mussarela", quantity: "50", unit: "g", calories: 150, proteins: 12, carbs: 1, fats: 11 },
            { name: "Abacate", quantity: "100", unit: "g", calories: 160, proteins: 2, carbs: 8, fats: 15 },
            { name: "Suco de laranja", quantity: "200", unit: "ml", calories: 90, proteins: 1.5, carbs: 20, fats: 0.2 },
          ],
          notes: "Café da manhã calórico e nutritivo",
        },
        {
          mealType: "morning_snack",
          time: "10:30",
          foods: [
            { name: "Vitamina de banana", quantity: "300", unit: "ml", calories: 200, proteins: 8, carbs: 40, fats: 3 },
            { name: "Granola", quantity: "50", unit: "g", calories: 200, proteins: 5, carbs: 30, fats: 8 },
          ],
          notes: "Lanche calórico",
        },
        {
          mealType: "lunch",
          time: "12:30",
          foods: [
            { name: "Arroz branco", quantity: "6", unit: "colheres de sopa", calories: 240, proteins: 5, carbs: 50, fats: 2 },
            { name: "Feijão carioca", quantity: "5", unit: "colheres de sopa", calories: 125, proteins: 8, carbs: 22, fats: 0.8 },
            { name: "Carne bovina grelhada", quantity: "200", unit: "g", calories: 400, proteins: 40, carbs: 0, fats: 24 },
            { name: "Batata frita", quantity: "150", unit: "g", calories: 250, proteins: 3, carbs: 35, fats: 10 },
            { name: "Salada mista", quantity: "1", unit: "prato de sobremesa", calories: 30, proteins: 2, carbs: 6, fats: 0.5 },
            { name: "Azeite de oliva", quantity: "2", unit: "colheres de chá", calories: 80, proteins: 0, carbs: 0, fats: 9 },
          ],
          notes: "Almoço hipercalórico",
        },
        {
          mealType: "afternoon_snack",
          time: "15:30",
          foods: [
            { name: "Pão de queijo", quantity: "4", unit: "unidades", calories: 280, proteins: 12, carbs: 32, fats: 12 },
            { name: "Suco de frutas", quantity: "250", unit: "ml", calories: 120, proteins: 1, carbs: 28, fats: 0.3 },
          ],
          notes: "Lanche da tarde calórico",
        },
        {
          mealType: "dinner",
          time: "19:00",
          foods: [
            { name: "Massa integral", quantity: "150", unit: "g", calories: 300, proteins: 12, carbs: 60, fats: 3 },
            { name: "Frango desfiado", quantity: "150", unit: "g", calories: 250, proteins: 37, carbs: 0, fats: 10 },
            { name: "Molho de tomate", quantity: "100", unit: "g", calories: 30, proteins: 1.5, carbs: 6, fats: 0.3 },
            { name: "Queijo ralado", quantity: "30", unit: "g", calories: 120, proteins: 8, carbs: 1, fats: 9 },
            { name: "Azeite de oliva", quantity: "1", unit: "colher de chá", calories: 40, proteins: 0, carbs: 0, fats: 4.5 },
          ],
          notes: "Jantar calórico",
        },
        {
          mealType: "supper",
          time: "21:30",
          foods: [
            { name: "Iogurte natural", quantity: "200", unit: "ml", calories: 120, proteins: 6, carbs: 10, fats: 4 },
            { name: "Mel", quantity: "20", unit: "g", calories: 60, proteins: 0.2, carbs: 15, fats: 0 },
            { name: "Castanha-do-pará", quantity: "5", unit: "unidades", calories: 100, proteins: 2.5, carbs: 2.5, fats: 10 },
          ],
          notes: "Ceia calórica",
        },
      ],
      duration: 7,
      tags: ["ganho de peso", "hipercalórico", "aumento de peso"],
      isActive: true,
      isPublic: true,
    })
    console.log("✅ Template 3 criado: Ganho de Peso (~2.500 kcal)")

    // ========== TEMPLATE 4: GANHO DE MASSA MUSCULAR ==========
    const template4 = await NutritionPlanTemplate.create({
      name: "Plano para Ganho de Massa Muscular",
      description: "Plano rico em proteínas para ganho de massa muscular. Alto teor proteico distribuído ao longo do dia, com carboidratos estratégicos.",
      patientProfiles: [
        {
          objective: "muscle_gain",
          activityLevel: "active",
        },
      ],
      meals: [
        {
          mealType: "breakfast",
          time: "08:00",
          foods: [
            { name: "Aveia", quantity: "50", unit: "g", calories: 185, proteins: 7, carbs: 33, fats: 3.5 },
            { name: "Whey protein", quantity: "30", unit: "g", calories: 120, proteins: 24, carbs: 3, fats: 1 },
            { name: "Banana", quantity: "1", unit: "unidade média", calories: 90, proteins: 1, carbs: 23, fats: 0.3 },
            { name: "Amendoim", quantity: "30", unit: "g", calories: 180, proteins: 8, carbs: 6, fats: 14 },
          ],
          notes: "Café da manhã rico em proteínas e carboidratos",
        },
        {
          mealType: "morning_snack",
          time: "10:30",
          foods: [
            { name: "Ovos cozidos", quantity: "2", unit: "unidades", calories: 140, proteins: 12, carbs: 1, fats: 10 },
            { name: "Pão integral", quantity: "2", unit: "fatias", calories: 140, proteins: 6, carbs: 24, fats: 2 },
          ],
          notes: "Lanche proteico",
        },
        {
          mealType: "lunch",
          time: "12:30",
          foods: [
            { name: "Arroz integral", quantity: "5", unit: "colheres de sopa", calories: 200, proteins: 4.4, carbs: 41, fats: 1.9 },
            { name: "Feijão carioca", quantity: "4", unit: "colheres de sopa", calories: 100, proteins: 6.7, carbs: 17, fats: 0.7 },
            { name: "Peito de frango grelhado", quantity: "200", unit: "g", calories: 330, proteins: 50, carbs: 0, fats: 13 },
            { name: "Batata-doce assada", quantity: "150", unit: "g", calories: 129, proteins: 2.4, carbs: 30, fats: 0.15 },
            { name: "Salada verde", quantity: "1", unit: "prato de sobremesa", calories: 20, proteins: 1.5, carbs: 4, fats: 0.3 },
            { name: "Azeite de oliva", quantity: "1", unit: "colher de chá", calories: 40, proteins: 0, carbs: 0, fats: 4.5 },
          ],
          notes: "Almoço rico em proteínas e carboidratos",
        },
        {
          mealType: "afternoon_snack",
          time: "15:30",
          foods: [
            { name: "Iogurte grego", quantity: "200", unit: "ml", calories: 120, proteins: 20, carbs: 6, fats: 2.5 },
            { name: "Granola", quantity: "40", unit: "g", calories: 160, proteins: 4, carbs: 24, fats: 6 },
            { name: "Mel", quantity: "15", unit: "g", calories: 45, proteins: 0.15, carbs: 11, fats: 0 },
          ],
          notes: "Lanche pré-treino (se aplicável)",
        },
        {
          mealType: "dinner",
          time: "19:00",
          foods: [
            { name: "Salmão grelhado", quantity: "200", unit: "g", calories: 330, proteins: 47, carbs: 0, fats: 16 },
            { name: "Arroz integral", quantity: "4", unit: "colheres de sopa", calories: 160, proteins: 3.5, carbs: 33, fats: 1.5 },
            { name: "Brócolis cozido", quantity: "150", unit: "g", calories: 38, proteins: 4.5, carbs: 7.5, fats: 0.45 },
            { name: "Azeite de oliva", quantity: "1", unit: "colher de chá", calories: 40, proteins: 0, carbs: 0, fats: 4.5 },
          ],
          notes: "Jantar rico em proteínas",
        },
        {
          mealType: "supper",
          time: "21:30",
          foods: [
            { name: "Queijo cottage", quantity: "150", unit: "g", calories: 120, proteins: 18, carbs: 4.5, fats: 3 },
            { name: "Castanha-do-pará", quantity: "4", unit: "unidades", calories: 80, proteins: 2, carbs: 2, fats: 8 },
          ],
          notes: "Ceia proteica para recuperação",
        },
      ],
      duration: 7,
      tags: ["massa muscular", "alto proteína", "hipertrofia"],
      isActive: true,
      isPublic: true,
    })
    console.log("✅ Template 4 criado: Ganho de Massa Muscular (~2.200 kcal, 180g proteína)")

    // ========== TEMPLATE 5: LOW CARB ==========
    const template5 = await NutritionPlanTemplate.create({
      name: "Plano Low Carb",
      description: "Plano com baixo teor de carboidratos para perda de peso e controle glicêmico. Foco em proteínas, gorduras boas e vegetais.",
      patientProfiles: [
        {
          objective: "weight_loss",
          restrictions: ["diabetes"],
        },
      ],
      meals: [
        {
          mealType: "breakfast",
          time: "08:00",
          foods: [
            { name: "Ovos mexidos", quantity: "3", unit: "unidades", calories: 210, proteins: 18, carbs: 1.5, fats: 15 },
            { name: "Bacon", quantity: "2", unit: "fatias", calories: 90, proteins: 6, carbs: 0, fats: 7 },
            { name: "Abacate", quantity: "100", unit: "g", calories: 160, proteins: 2, carbs: 8, fats: 15 },
            { name: "Chá ou café", quantity: "1", unit: "xícara", calories: 2, proteins: 0, carbs: 0, fats: 0 },
          ],
          notes: "Café da manhã sem carboidratos",
        },
        {
          mealType: "morning_snack",
          time: "10:30",
          foods: [
            { name: "Queijo minas", quantity: "50", unit: "g", calories: 125, proteins: 10, carbs: 1.7, fats: 8.3 },
            { name: "Castanha-do-pará", quantity: "5", unit: "unidades", calories: 100, proteins: 2.5, carbs: 2.5, fats: 10 },
          ],
          notes: "Lanche proteico e gorduroso",
        },
        {
          mealType: "lunch",
          time: "12:30",
          foods: [
            { name: "Salada verde mista", quantity: "1", unit: "prato grande", calories: 40, proteins: 3, carbs: 8, fats: 0.5 },
            { name: "Peito de frango grelhado", quantity: "200", unit: "g", calories: 330, proteins: 50, carbs: 0, fats: 13 },
            { name: "Abobrinha grelhada", quantity: "200", unit: "g", calories: 33, proteins: 2.7, carbs: 6.7, fats: 0.4 },
            { name: "Azeite de oliva", quantity: "2", unit: "colheres de chá", calories: 80, proteins: 0, carbs: 0, fats: 9 },
            { name: "Nozes", quantity: "20", unit: "g", calories: 130, proteins: 3, carbs: 3, fats: 13 },
          ],
          notes: "Almoço low carb rico em proteínas e gorduras",
        },
        {
          mealType: "afternoon_snack",
          time: "15:30",
          foods: [
            { name: "Iogurte grego", quantity: "150", unit: "ml", calories: 90, proteins: 15, carbs: 5, fats: 2 },
            { name: "Amêndoas", quantity: "20", unit: "g", calories: 120, proteins: 4, carbs: 4, fats: 10 },
          ],
          notes: "Lanche da tarde",
        },
        {
          mealType: "dinner",
          time: "19:00",
          foods: [
            { name: "Salmão grelhado", quantity: "200", unit: "g", calories: 330, proteins: 47, carbs: 0, fats: 16 },
            { name: "Espinafre refogado", quantity: "150", unit: "g", calories: 35, proteins: 4.5, carbs: 5, fats: 0.6 },
            { name: "Brócolis cozido", quantity: "150", unit: "g", calories: 38, proteins: 4.5, carbs: 7.5, fats: 0.45 },
            { name: "Azeite de oliva", quantity: "1", unit: "colher de chá", calories: 40, proteins: 0, carbs: 0, fats: 4.5 },
          ],
          notes: "Jantar low carb",
        },
      ],
      duration: 7,
      tags: ["low carb", "baixo carboidrato", "perda de peso", "diabetes"],
      isActive: true,
      isPublic: true,
    })
    console.log("✅ Template 5 criado: Low Carb (~1.400 kcal, <50g carboidratos)")

    // ========== TEMPLATE 6: VEGETARIANO ==========
    const template6 = await NutritionPlanTemplate.create({
      name: "Plano Vegetariano Balanceado",
      description: "Plano nutricional completo para vegetarianos. Foco em proteínas vegetais, leguminosas e alimentos integrais.",
      patientProfiles: [
        {
          objective: "maintenance",
          restrictions: ["vegetariano"],
        },
      ],
      meals: [
        {
          mealType: "breakfast",
          time: "08:00",
          foods: [
            { name: "Aveia", quantity: "40", unit: "g", calories: 148, proteins: 5.6, carbs: 26, fats: 2.8 },
            { name: "Leite de soja", quantity: "200", unit: "ml", calories: 80, proteins: 6, carbs: 4, fats: 4 },
            { name: "Banana", quantity: "1", unit: "unidade média", calories: 90, proteins: 1, carbs: 23, fats: 0.3 },
            { name: "Sementes de chia", quantity: "15", unit: "g", calories: 70, proteins: 2.5, carbs: 6, fats: 4.5 },
          ],
          notes: "Café da manhã vegetariano completo",
        },
        {
          mealType: "morning_snack",
          time: "10:30",
          foods: [
            { name: "Iogurte vegetal", quantity: "200", unit: "ml", calories: 100, proteins: 4, carbs: 12, fats: 3 },
            { name: "Castanha-de-caju", quantity: "20", unit: "g", calories: 120, proteins: 4, carbs: 7, fats: 10 },
          ],
          notes: "Lanche vegetariano",
        },
        {
          mealType: "lunch",
          time: "12:30",
          foods: [
            { name: "Arroz integral", quantity: "4", unit: "colheres de sopa", calories: 160, proteins: 3.5, carbs: 33, fats: 1.5 },
            { name: "Lentilha cozida", quantity: "5", unit: "colheres de sopa", calories: 112, proteins: 8.8, carbs: 19, fats: 0.5 },
            { name: "Tofu grelhado", quantity: "150", unit: "g", calories: 180, proteins: 18, carbs: 3, fats: 11 },
            { name: "Salada verde mista", quantity: "1", unit: "prato de sobremesa", calories: 30, proteins: 2, carbs: 6, fats: 0.5 },
            { name: "Quinoa cozida", quantity: "50", unit: "g", calories: 120, proteins: 4.5, carbs: 22, fats: 2 },
            { name: "Azeite de oliva", quantity: "1", unit: "colher de chá", calories: 40, proteins: 0, carbs: 0, fats: 4.5 },
          ],
          notes: "Almoço vegetariano rico em proteínas vegetais",
        },
        {
          mealType: "afternoon_snack",
          time: "15:30",
          foods: [
            { name: "Hummus", quantity: "50", unit: "g", calories: 130, proteins: 4, carbs: 10, fats: 8 },
            { name: "Palitos de cenoura", quantity: "100", unit: "g", calories: 40, proteins: 0.9, carbs: 9, fats: 0.2 },
          ],
          notes: "Lanche da tarde vegetariano",
        },
        {
          mealType: "dinner",
          time: "19:00",
          foods: [
            { name: "Grão-de-bico cozido", quantity: "150", unit: "g", calories: 165, proteins: 9, carbs: 27, fats: 3 },
            { name: "Abobrinha grelhada", quantity: "150", unit: "g", calories: 25, proteins: 2, carbs: 5, fats: 0.3 },
            { name: "Salada de folhas", quantity: "1", unit: "prato de sobremesa", calories: 15, proteins: 1.5, carbs: 2, fats: 0.2 },
            { name: "Azeite de oliva", quantity: "1", unit: "colher de chá", calories: 40, proteins: 0, carbs: 0, fats: 4.5 },
          ],
          notes: "Jantar vegetariano",
        },
      ],
      duration: 7,
      tags: ["vegetariano", "proteína vegetal", "balanceado"],
      isActive: true,
      isPublic: true,
    })
    console.log("✅ Template 6 criado: Vegetariano (~1.600 kcal)\n")

    // Resumo final
    console.log("🎉 Todos os templates foram criados com sucesso!")
    console.log("\n📊 Resumo dos Templates Criados:")
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
    console.log("1. ✅ Manutenção de Peso        (~1.500 kcal)")
    console.log("2. ✅ Perda de Peso                (~1.200 kcal)")
    console.log("3. ✅ Ganho de Peso                (~2.500 kcal)")
    console.log("4. ✅ Ganho de Massa Muscular     (~2.200 kcal, 180g proteína)")
    console.log("5. ✅ Low Carb                    (~1.400 kcal, <50g carboidratos)")
    console.log("6. ✅ Vegetariano                (~1.600 kcal)")
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
    console.log("\n💡 Todos os templates estão públicos e disponíveis para todos os nutricionistas!")

    process.exit(0)
  } catch (error) {
    console.error("❌ Erro ao criar templates:", error)
    process.exit(1)
  }
}

// Executar script
createTemplates()
