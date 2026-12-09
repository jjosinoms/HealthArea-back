import { Request, Response } from 'express';
import { dbCircuitBreaker } from '../middleware/circuitBreaker';
import { AuthRequest } from '../middleware/auth';

// @desc    Get circuit breaker status
// @route   GET /api/admin/circuit-breaker
// @access  Private (Admin)
export const getCircuitBreakerStatus = async (req: AuthRequest, res: Response) => {
  try {
    const stats = dbCircuitBreaker.getStats();
    
    res.status(200).json({
      success: true,
      data: {
        timestamp: new Date().toISOString(),
        stats,
        recommendations: generateRecommendations(stats)
      }
    });
  } catch (error) {
    console.error('Error getting circuit breaker status:', error);
    res.status(500).json({
      success: false,
      message: 'Erro ao obter status do circuit breaker'
    });
  }
};

// @desc    Reset circuit breaker
// @route   POST /api/admin/circuit-breaker/reset
// @access  Private (Admin)
export const resetCircuitBreaker = async (req: AuthRequest, res: Response) => {
  try {
    const { userId } = req.body;
    
    if (userId) {
      dbCircuitBreaker.reset(userId);
      console.log(`🔄 Admin ${req.user?._id} reset circuit breaker for user ${userId}`);
    } else {
      dbCircuitBreaker.reset();
      console.log(`🔄 Admin ${req.user?._id} reset all circuit breakers`);
    }
    
    res.status(200).json({
      success: true,
      message: userId 
        ? `Circuit breaker resetado para usuário ${userId}`
        : 'Todos os circuit breakers foram resetados'
    });
  } catch (error) {
    console.error('Error resetting circuit breaker:', error);
    res.status(500).json({
      success: false,
      message: 'Erro ao resetar circuit breaker'
    });
  }
};

// @desc    Test database health
// @route   POST /api/admin/test-database
// @access  Private (Admin)
export const testDatabaseHealth = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { withLoad = false } = req.body;
    const userId = req.user?._id?.toString();
    
    // Verificar se pode executar
    if (!dbCircuitBreaker.canExecute(userId)) {
      res.status(503).json({
        success: false,
        message: 'Circuit breaker está ativo. Não é possível testar agora.',
        circuitBreakerStats: dbCircuitBreaker.getStats()
      });
      return;
    }

    const startTime = Date.now();
    let testResults: any = {
      basicConnection: false,
      queryPerformance: null,
      loadTest: null
    };

    try {
      // Teste básico de conexão
      const mongoose = require('mongoose');
      testResults.basicConnection = mongoose.connection.readyState === 1;
      
      if (testResults.basicConnection) {
        // Teste de performance de query
        const queryStart = Date.now();
        await mongoose.connection.db.admin().ping();
        testResults.queryPerformance = Date.now() - queryStart;
        
        // Teste de carga (opcional)
        if (withLoad) {
          const loadStart = Date.now();
          const promises = Array.from({ length: 10 }, () => 
            mongoose.connection.db.admin().ping()
          );
          await Promise.all(promises);
          testResults.loadTest = Date.now() - loadStart;
        }
        
        // Registrar sucesso
        dbCircuitBreaker.onSuccess(userId);
      }
    } catch (error: any) {
      // Registrar falha
      dbCircuitBreaker.onFailure(error, userId);
      throw error;
    }

    const totalTime = Date.now() - startTime;

    res.status(200).json({
      success: true,
      data: {
        testResults,
        totalTime,
        timestamp: new Date().toISOString(),
        circuitBreakerStats: dbCircuitBreaker.getStats()
      }
    });

  } catch (error: any) {
    console.error('Database health test failed:', error);
    res.status(500).json({
      success: false,
      message: 'Teste de saúde do banco falhou',
      error: error.message,
      circuitBreakerStats: dbCircuitBreaker.getStats()
    });
  }
};

function generateRecommendations(stats: any): string[] {
  const recommendations: string[] = [];
  
  if (stats.globalCircuit.state === 'OPEN') {
    recommendations.push('🚨 Circuit breaker global está ABERTO - sistema em modo de proteção');
    recommendations.push('💡 Verifique a conectividade com o MongoDB');
    recommendations.push('🔧 Considere reiniciar o servidor se o problema persistir');
  }
  
  if (stats.activeOpenCircuits > 0) {
    recommendations.push(`⚠️ ${stats.activeOpenCircuits} usuários com circuit breaker ativo`);
    recommendations.push('👥 Identifique usuários problemáticos e considere limitar acesso');
  }
  
  if (stats.globalCircuit.failures > 0) {
    recommendations.push('📊 Monitore logs para identificar padrões de falha');
    recommendations.push('🔍 Verifique performance das queries mais utilizadas');
  }
  
  if (stats.userCircuits > 50) {
    recommendations.push('📈 Alto número de circuit breakers ativos');
    recommendations.push('🧹 Execute limpeza periódica de circuit breakers inativos');
  }
  
  if (recommendations.length === 0) {
    recommendations.push('✅ Sistema funcionando normalmente');
  }
  
  return recommendations;
}
