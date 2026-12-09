import type { Response } from "express"
import User from "../models/User"
import type { AuthRequest } from "../middleware/auth"

/**
 * @desc    Get subscription conversion metrics
 * @route   GET /api/metrics/conversion
 * @access  Private (Admin)
 */
export const getConversionMetrics = async (req: AuthRequest, res: Response) => {
  try {
    // Apenas admins podem ver métricas
    if (req.user?.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: "Acesso negado. Apenas administradores podem ver métricas."
      });
    }

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Buscar todos os usuários
    const users = await User.find({
      createdAt: { $gte: thirtyDaysAgo }
    }).select('subscriptionStatus subscriptionExpiry createdAt lastPaymentDate').lean();

    // Calcular métricas
    const totalTrials = users.filter(u => u.subscriptionStatus === 'trial' || 
      (u.subscriptionStatus === 'inactive' && !u.lastPaymentDate)).length;
    
    const convertedUsers = users.filter(u => 
      u.subscriptionStatus === 'active' && u.lastPaymentDate
    ).length;

    const expiredTrials = users.filter(u => 
      (u.subscriptionStatus === 'trial' || u.subscriptionStatus === 'inactive') &&
      u.subscriptionExpiry &&
      new Date(u.subscriptionExpiry) < now &&
      !u.lastPaymentDate
    ).length;

    // Taxa de conversão
    const conversionRate = totalTrials > 0 
      ? (convertedUsers / totalTrials) * 100 
      : 0;

    // Calcular tempo médio até primeiro pagamento
    const usersWithPayment = users.filter(u => u.lastPaymentDate);
    let averageTimeToPayment = 0;

    if (usersWithPayment.length > 0) {
      const totalTime = usersWithPayment.reduce((sum, user) => {
        if (user.createdAt && user.lastPaymentDate) {
          const created = new Date(user.createdAt);
          const paid = new Date(user.lastPaymentDate);
          return sum + (paid.getTime() - created.getTime());
        }
        return sum;
      }, 0);
      
      averageTimeToPayment = totalTime / usersWithPayment.length / (1000 * 60 * 60 * 24); // Converter para dias
    }

    // Usuários ativos
    const activeUsers = users.filter(u => 
      u.subscriptionStatus === 'active' && 
      u.subscriptionExpiry &&
      new Date(u.subscriptionExpiry) > now
    ).length;

    // Usuários expirando em breve (1-3 dias)
    const expiringSoon = users.filter(u => {
      if (!u.subscriptionExpiry || u.subscriptionStatus !== 'active') return false;
      const expiry = new Date(u.subscriptionExpiry);
      const daysUntilExpiry = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return daysUntilExpiry >= 1 && daysUntilExpiry <= 3;
    }).length;

    return res.status(200).json({
      success: true,
      data: {
        period: {
          start: thirtyDaysAgo,
          end: now,
          days: 30
        },
        totals: {
          totalUsers: users.length,
          totalTrials,
          convertedUsers,
          expiredTrials,
          activeUsers,
          expiringSoon
        },
        conversion: {
          rate: Math.round(conversionRate * 100) / 100,
          converted: convertedUsers,
          notConverted: expiredTrials
        },
        timing: {
          averageTimeToPayment: Math.round(averageTimeToPayment * 100) / 100, // em dias
          averageTimeToPaymentFormatted: `${Math.round(averageTimeToPayment)} dias`
        },
        revenue: {
          // Calcular receita estimada (assumindo R$ 79.90 por usuário ativo)
          estimatedMonthlyRevenue: activeUsers * 79.90,
          estimatedAnnualRevenue: activeUsers * 79.90 * 12
        }
      }
    });
  } catch (error) {
    console.error("Erro ao buscar métricas de conversão:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor"
    });
  }
};

