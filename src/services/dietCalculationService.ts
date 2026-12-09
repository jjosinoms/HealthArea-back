/**
 * Serviço de Cálculo de Dietas
 * 
 * Calcula necessidades nutricionais e distribuições de macronutrientes
 * baseado em tabelas TACO, FAO, DRI e Guia Alimentar
 * 
 * Referências:
 * - TACO: Tabela Brasileira de Composição de Alimentos
 * - FAO: Food and Agriculture Organization
 * - DRI: Dietary Reference Intakes
 * - Guia Alimentar para a População Brasileira (Ministério da Saúde)
 */

export interface PatientData {
  weight: number; // kg
  height: number; // cm
  age?: number; // anos
  gender?: "M" | "F";
  activityLevel: "sedentary" | "light" | "moderate" | "active" | "very_active";
  objective?: "weight_loss" | "weight_gain" | "maintenance" | "muscle_gain";
  bodyFat?: number; // %
}

export interface NutritionalNeeds {
  bmr: number; // Basal Metabolic Rate (kcal)
  tdee: number; // Total Daily Energy Expenditure (kcal)
  targetCalories: number; // Calorias alvo baseado no objetivo
  proteins: {
    grams: number;
    calories: number;
    percentage: number;
  };
  carbs: {
    grams: number;
    calories: number;
    percentage: number;
  };
  fats: {
    grams: number;
    calories: number;
    percentage: number;
  };
  fiber: {
    grams: number;
  };
  water: {
    liters: number;
  };
}

export interface FoodDatabase {
  name: string;
  calories: number; // por 100g
  proteins: number; // g por 100g
  carbs: number; // g por 100g
  fats: number; // g por 100g
  fiber?: number; // g por 100g
  source: "TACO" | "FAO" | "DRI" | "GUIA_ALIMENTAR";
}

class DietCalculationService {
  // Fatores de atividade física (FAF) - Guia Alimentar
  private readonly ACTIVITY_FACTORS = {
    sedentary: 1.2,      // Pouco ou nenhum exercício
    light: 1.375,        // Exercício leve 1-3 dias/semana
    moderate: 1.55,       // Exercício moderado 3-5 dias/semana
    active: 1.725,       // Exercício pesado 6-7 dias/semana
    very_active: 1.9,    // Exercício muito pesado, trabalho físico
  };

  // Distribuição de macronutrientes recomendada (DRI e Guia Alimentar)
  private readonly MACRO_DISTRIBUTION = {
    proteins: { min: 0.15, max: 0.30 }, // 15-30% das calorias
    carbs: { min: 0.45, max: 0.65 },    // 45-65% das calorias
    fats: { min: 0.20, max: 0.35 },     // 20-35% das calorias
  };

  /**
   * Calcula TMB (Taxa Metabólica Basal) usando equação de Mifflin-St Jeor
   * Mais precisa que Harris-Benedict para população moderna
   */
  calculateBMR(data: PatientData): number {
    const { weight, height, age = 30, gender = "M" } = data;
    const heightInMeters = height / 100;

    if (gender === "M") {
      // Homens: TMB = 10 × peso(kg) + 6.25 × altura(cm) - 5 × idade(anos) + 5
      return 10 * weight + 6.25 * height - 5 * age + 5;
    } else {
      // Mulheres: TMB = 10 × peso(kg) + 6.25 × altura(cm) - 5 × idade(anos) - 161
      return 10 * weight + 6.25 * height - 5 * age - 161;
    }
  }

  /**
   * Calcula GET (Gasto Energético Total) = TMB × FAF
   */
  calculateTDEE(data: PatientData): number {
    const bmr = this.calculateBMR(data);
    const activityFactor = this.ACTIVITY_FACTORS[data.activityLevel];
    return Math.round(bmr * activityFactor);
  }

  /**
   * Calcula calorias alvo baseado no objetivo
   */
  calculateTargetCalories(data: PatientData): number {
    const tdee = this.calculateTDEE(data);
    const { objective, weight, bodyFat } = data;

    switch (objective) {
      case "weight_loss":
        // Déficit de 500-750 kcal/dia (perda de 0.5-1kg/semana)
        // Não menos que TMB (metabolismo basal)
        const bmr = this.calculateBMR(data);
        return Math.max(bmr, tdee - 500);
      
      case "weight_gain":
        // Superávit de 300-500 kcal/dia
        return tdee + 300;
      
      case "muscle_gain":
        // Superávit moderado com foco em proteínas
        return tdee + 300;
      
      case "maintenance":
      default:
        return tdee;
    }
  }

  /**
   * Calcula necessidades de proteínas (DRI)
   * 0.8-2.2g/kg de peso corporal dependendo do objetivo
   */
  calculateProteins(data: PatientData, targetCalories: number): { grams: number; calories: number; percentage: number } {
    const { weight, objective } = data;
    
    let proteinPerKg = 0.8; // Mínimo recomendado (DRI)
    
    if (objective === "muscle_gain") {
      proteinPerKg = 1.6; // 1.6-2.2g/kg para ganho de massa
    } else if (objective === "weight_loss") {
      proteinPerKg = 1.2; // 1.2-1.6g/kg para perda de peso (preserva massa magra)
    } else {
      proteinPerKg = 1.0; // 1.0-1.2g/kg para manutenção
    }

    const grams = Math.round(weight * proteinPerKg);
    const calories = grams * 4; // 1g proteína = 4 kcal
    const percentage = (calories / targetCalories) * 100;

    return { grams, calories, percentage };
  }

  /**
   * Calcula necessidades de carboidratos
   * Restante após proteínas e gorduras
   */
  calculateCarbs(
    targetCalories: number,
    proteinCalories: number,
    fatCalories: number
  ): { grams: number; calories: number; percentage: number } {
    const remainingCalories = targetCalories - proteinCalories - fatCalories;
    const calories = Math.max(0, remainingCalories);
    const grams = Math.round(calories / 4); // 1g carboidrato = 4 kcal
    const percentage = (calories / targetCalories) * 100;

    return { grams, calories, percentage };
  }

  /**
   * Calcula necessidades de gorduras (DRI)
   * 20-35% das calorias totais, mínimo 0.5g/kg
   */
  calculateFats(data: PatientData, targetCalories: number): { grams: number; calories: number; percentage: number } {
    const { weight } = data;
    
    // Mínimo: 0.5g/kg ou 20% das calorias
    const minGrams = weight * 0.5;
    const minCalories = minGrams * 9; // 1g gordura = 9 kcal
    
    // Ideal: 25-30% das calorias
    const idealPercentage = 0.25;
    const idealCalories = targetCalories * idealPercentage;
    
    const calories = Math.max(minCalories, idealCalories);
    const grams = Math.round(calories / 9);
    const percentage = (calories / targetCalories) * 100;

    return { grams, calories, percentage };
  }

  /**
   * Calcula necessidades de fibras (DRI e Guia Alimentar)
   * 25-35g/dia para adultos
   */
  calculateFiber(data: PatientData): { grams: number } {
    const { gender = "M" } = data;
    // DRI: Homens 30-38g, Mulheres 21-25g
    const grams = gender === "M" ? 30 : 25;
    return { grams };
  }

  /**
   * Calcula necessidades de água (DRI)
   * 35ml/kg de peso ou 2-3L/dia
   */
  calculateWater(data: PatientData): { liters: number } {
    const { weight, activityLevel } = data;
    
    // Base: 35ml/kg
    let baseWater = (weight * 35) / 1000; // em litros
    
    // Ajuste por atividade física
    const activityMultiplier = {
      sedentary: 1.0,
      light: 1.2,
      moderate: 1.4,
      active: 1.6,
      very_active: 1.8,
    };
    
    const liters = Math.round((baseWater * activityMultiplier[activityLevel]) * 10) / 10;
    return { liters: Math.max(2.0, Math.min(4.0, liters)) }; // Entre 2-4L
  }

  /**
   * Calcula todas as necessidades nutricionais
   */
  calculateNutritionalNeeds(data: PatientData): NutritionalNeeds {
    const bmr = this.calculateBMR(data);
    const tdee = this.calculateTDEE(data);
    const targetCalories = this.calculateTargetCalories(data);
    
    const proteins = this.calculateProteins(data, targetCalories);
    const fats = this.calculateFats(data, targetCalories);
    const carbs = this.calculateCarbs(targetCalories, proteins.calories, fats.calories);
    const fiber = this.calculateFiber(data);
    const water = this.calculateWater(data);

    return {
      bmr: Math.round(bmr),
      tdee: Math.round(tdee),
      targetCalories: Math.round(targetCalories),
      proteins,
      carbs,
      fats,
      fiber,
      water,
    };
  }

  /**
   * Busca alimento na base de dados (simulada)
   * Em produção, isso viria de uma API ou banco de dados com TACO/FAO
   */
  searchFood(foodName: string): FoodDatabase | null {
    // Base de dados simplificada - em produção, usar API TACO ou banco de dados
    const foodDatabase: FoodDatabase[] = [
      // Exemplos da TACO
      { name: "Arroz branco cozido", calories: 128, proteins: 2.5, carbs: 28, fats: 0.3, fiber: 1.6, source: "TACO" },
      { name: "Feijão preto cozido", calories: 77, proteins: 4.5, carbs: 14, fats: 0.5, fiber: 8.4, source: "TACO" },
      { name: "Frango grelhado", calories: 159, proteins: 31, carbs: 0, fats: 3.6, fiber: 0, source: "TACO" },
      { name: "Ovo cozido", calories: 155, proteins: 13, carbs: 1.1, fats: 10.6, fiber: 0, source: "TACO" },
      { name: "Banana prata", calories: 98, proteins: 1.3, carbs: 26, fats: 0.1, fiber: 2.6, source: "TACO" },
      { name: "Maçã", calories: 56, proteins: 0.3, carbs: 15, fats: 0.2, fiber: 2.4, source: "TACO" },
      { name: "Leite integral", calories: 61, proteins: 3.1, carbs: 4.7, fats: 3.3, fiber: 0, source: "TACO" },
      { name: "Pão francês", calories: 300, proteins: 8, carbs: 58, fats: 3.1, fiber: 2.3, source: "TACO" },
    ];

    const found = foodDatabase.find(
      food => food.name.toLowerCase().includes(foodName.toLowerCase())
    );

    return found || null;
  }

  /**
   * Calcula valores nutricionais de uma quantidade de alimento
   */
  calculateFoodNutrition(foodName: string, quantity: number, unit: string): {
    calories: number;
    proteins: number;
    carbs: number;
    fats: number;
    fiber?: number;
  } | null {
    const food = this.searchFood(foodName);
    if (!food) return null;

    // Converter quantidade para gramas
    let grams = quantity;
    if (unit.toLowerCase().includes("g") || unit.toLowerCase() === "gramas") {
      grams = quantity;
    } else if (unit.toLowerCase().includes("kg")) {
      grams = quantity * 1000;
    } else if (unit.toLowerCase().includes("ml") || unit.toLowerCase() === "ml") {
      // Assumir densidade similar à água para líquidos
      grams = quantity;
    } else if (unit.toLowerCase().includes("l") || unit.toLowerCase() === "litros") {
      grams = quantity * 1000;
    } else {
      // Unidades comuns (colher, xícara, etc.) - simplificado
      // Em produção, usar tabela de conversão
      grams = quantity * 100; // Estimativa
    }

    const factor = grams / 100; // Valores são por 100g

    return {
      calories: Math.round(food.calories * factor),
      proteins: Math.round(food.proteins * factor * 10) / 10,
      carbs: Math.round(food.carbs * factor * 10) / 10,
      fats: Math.round(food.fats * factor * 10) / 10,
      fiber: food.fiber ? Math.round(food.fiber * factor * 10) / 10 : undefined,
    };
  }
}

export default new DietCalculationService();

