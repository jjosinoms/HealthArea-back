// Retorna tarefas pendentes reais para o dashboard
export const getPendingTasks = async (req: Request, res: Response) => {
  try {
    const psychologistId = (req as any).user._id || (req as any).user.id;
    // Sessões sem prontuário (completed, mas sem medical record)
    const sessionsWithoutRecord = await Session.find({
      psychologistId,
      status: 'completed',
    }).populate('patientId', 'name').lean();
    // Buscar IDs de sessões com prontuário
    const records = await MedicalRecord.find({ psychologistId }).select('sessionId').lean();
    const sessionsWithRecordIds = new Set(records.map(r => String(r.sessionId)));
    const sessionsMissingRecord = sessionsWithoutRecord.filter(s => !sessionsWithRecordIds.has(String(s._id)));

    // Pagamentos pendentes
    const pendingPayments = await Session.find({
      psychologistId,
      paymentStatus: 'pending',
    }).populate('patientId', 'name').lean();

    // Sessões futuras não confirmadas (scheduled para amanhã ou depois)
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const futureSessions = await Session.find({
      psychologistId,
      status: 'scheduled',
      date: { $gte: today }
    }).populate('patientId', 'name').lean();

    // Função auxiliar para formatar data
    const formatDateForDescription = (date: Date | string): string => {
      let dateObj: Date;
      if (date instanceof Date) {
        dateObj = date;
      } else if (typeof date === 'string') {
        dateObj = new Date(date);
      } else {
        return '';
      }
      
      return dateObj.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      });
    };

    // Função auxiliar para normalizar data (sempre retornar string YYYY-MM-DD)
    const normalizeDate = (date: Date | string): string => {
      if (date instanceof Date) {
        return date.toISOString().split('T')[0];
      } else if (typeof date === 'string') {
        // Se já está no formato YYYY-MM-DD, retornar
        if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
          return date;
        }
        // Caso contrário, tentar converter
        const parsed = new Date(date);
        return parsed.toISOString().split('T')[0];
      }
      return '';
    };

    // Montar array de tarefas
    const tasks = [];
    // Prontuários pendentes
    for (const s of sessionsMissingRecord) {
      const patientName = s.patientId && typeof s.patientId === 'object' && 'name' in s.patientId ? s.patientId.name : '';
      const formattedDate = formatDateForDescription(s.date);
      tasks.push({
        id: String(s._id),
        type: 'record',
        title: 'Prontuário pendente',
        description: `Preencher prontuário da consulta de ${formattedDate} (${patientName || 'Paciente'})`,
        priority: 'high',
        dueDate: normalizeDate(s.date),
        patientName,
      });
    }
    // Pagamentos pendentes
    for (const s of pendingPayments) {
      const patientName = s.patientId && typeof s.patientId === 'object' && 'name' in s.patientId ? s.patientId.name : '';
      const formattedDate = formatDateForDescription(s.date);
      tasks.push({
        id: String(s._id),
        type: 'payment',
        title: 'Pagamento em aberto',
        description: `Cobrar sessão de ${formattedDate} (${patientName || 'Paciente'})`,
        priority: 'medium',
        dueDate: normalizeDate(s.date),
        patientName,
        value: s.value || 0,
      });
    }
    // Confirmação de sessão futura
    for (const s of futureSessions) {
      const patientName = s.patientId && typeof s.patientId === 'object' && 'name' in s.patientId ? s.patientId.name : '';
      const formattedDate = formatDateForDescription(s.date);
      tasks.push({
        id: String(s._id),
        type: 'session',
        title: 'Confirmação de sessão',
        description: `Confirmar sessão de ${formattedDate} (${patientName || 'Paciente'})`,
        priority: 'low',
        dueDate: normalizeDate(s.date),
        patientName,
      });
    }
    return res.json({ tasks });
  } catch (error) {
    console.error('Erro ao buscar tarefas pendentes:', error);
    return res.status(500).json({ error: 'Erro ao buscar tarefas pendentes' });
  }
};
import { Request, Response } from 'express'
import Patient from '../models/Patient'
import Session from '../models/Session'
import Finance from '../models/Finance'
import MedicalRecord from '../models/MedicalRecord'
import { cacheService } from '../services/cacheService'

export const getDashboardStats = async (req: Request, res: Response) => {
  const startTime = Date.now();
  const requestId = Math.random().toString(36).substr(2, 9);
  
  try {
  const psychologistId = (req as any).user._id || (req as any).user.id;
  const psychologistObjectId = typeof psychologistId === 'string' ? new (require('mongoose').Types.ObjectId)(psychologistId) : psychologistId;
    console.log(`📊🚀 [${requestId}] Getting dashboard stats - User: ${psychologistId}`);

    // Create cache key for dashboard stats
    const cacheKey = `dashboard:${psychologistId}`;
    
    // Try cache first
    const cachedResult = await cacheService.get(cacheKey);
    if (cachedResult) {
      console.log(`📊💾 [${requestId}] Cache hit - returning cached dashboard`);
      return res.status(200).json(cachedResult);
    }

    // Logar o psychologistId usado na contagem
    console.log('🔎 [DASHBOARD] psychologistId usado na contagem:', psychologistId);
    // Buscar dados do psicólogo usando Promise.all for parallel execution
    const [
      totalPatients,
      activePatients,
      todaySessions,
      upcomingSessions,
      completedSessions,
      pendingPayments,
      totalRevenueSession,
      totalRevenueFinance,
      totalExpensesFinance,
      weeklyStats
    ] = await Promise.all([
      // Total de pacientes - using lean for better performance
      Patient.countDocuments({ psychologistId }),
      // Pacientes ativos (corrigido para status: "active")
      Patient.countDocuments({ psychologistId, status: "active" }),
      
      // Sessões de hoje
      Session.countDocuments({
        psychologistId,
        date: new Date().toISOString().split('T')[0],
        status: { $in: ['scheduled', 'in_progress'] }
      }),
      
      // Próximas sessões (próximos 7 dias) - optimized with lean and select
      Session.find({
        psychologistId,
        date: {
          $gte: new Date(),
          $lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        },
        status: { $in: ['scheduled', 'completed'] }
      })
        .select("patientId date time status")
        .populate('patientId', 'name')
        .sort({ date: 1, time: 1 })
        .limit(5)
        .lean(),
      
      // Sessões completadas no mês atual - optimized query with select and lean
      Session.find({
        psychologistId,
        status: 'completed',
        date: {
          $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
        }
      })
        .select("value date")
        .lean(),
      
      // Pagamentos pendentes
      Session.aggregate([
        {
          $match: {
            psychologistId,
            paymentStatus: 'pending'
          }
        },
        {
          $group: {
            _id: null,
            total: { $sum: '$value' }
          }
        }
      ]),
      
      // Receita total do mês (Session)
      Session.aggregate([
        {
          $match: {
            psychologistId,
            status: 'completed',
            paymentStatus: 'paid',
            date: {
              $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
              $lt: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1)
            }
          }
        },
        {
          $group: {
            _id: null,
            total: { $sum: '$value' }
          }
        }
      ]),
      // Receita total do mês (Finance - tipo: receita, status: pago)
      Finance.aggregate([
        {
          $match: {
            userId: psychologistObjectId,
            tipo: 'receita',
            status: 'pago',
            date: {
              $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
              $lt: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1)
            }
          }
        },
        {
          $group: {
            _id: null,
            total: { $sum: '$value' }
          }
        }
      ]),
      // Despesas totais do mês (Finance - tipo: despesa, status: pago)
      Finance.aggregate([
        {
          $match: {
            userId: psychologistObjectId,
            tipo: 'despesa',
            status: 'pago',
            date: {
              $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
              $lt: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1)
            }
          }
        },
        {
          $group: {
            _id: null,
            total: { $sum: '$value' }
          }
        }
      ]),
      // Estatísticas semanais
      Session.aggregate([
        {
          $match: {
            psychologistId,
            date: {
              $gte: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
              $lt: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000)
            },
            status: { $in: ['completed', 'scheduled'] },
            paymentStatus: { $in: ['paid', 'pending'] }
          }
        },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            total: { $sum: '$value' }
          }
        }
      ])
    ])

    // Calcular estatísticas
    console.log('totalPatients:', totalPatients)
    console.log('activePatients:', activePatients)
    console.log('todaySessions:', todaySessions)
    console.log('upcomingSessions:', upcomingSessions)
    console.log('completedSessions:', completedSessions)
    console.log('pendingPayments:', pendingPayments)
    console.log('totalRevenueSession (aggregate result):', JSON.stringify(totalRevenueSession, null, 2))
    console.log('totalRevenueFinance (aggregate result):', JSON.stringify(totalRevenueFinance, null, 2))
    console.log('totalExpensesFinance (aggregate result):', JSON.stringify(totalExpensesFinance, null, 2))
    if (totalRevenueSession && totalRevenueSession.length > 0) {
      console.log('Receita mensal (Session):', totalRevenueSession[0].total)
    } else {
      console.log('Receita mensal (Session): 0')
    }
    if (totalRevenueFinance && totalRevenueFinance.length > 0) {
      console.log('Receita mensal (Finance):', totalRevenueFinance[0].total)
    } else {
      console.log('Receita mensal (Finance): 0')
    }
    if (totalExpensesFinance && totalExpensesFinance.length > 0) {
      console.log('Despesas mensais (Finance):', totalExpensesFinance[0].total)
    } else {
      console.log('Despesas mensais (Finance): 0')
    }
    console.log('upcomingSessions (raw):', upcomingSessions)
    console.log('weeklyStats (aggregate result):', JSON.stringify(weeklyStats, null, 2))
    if (weeklyStats && weeklyStats.length > 0) {
      weeklyStats.forEach(stat => {
        console.log(`Status: ${stat._id}, Count: ${stat.count}, Total: ${stat.total}`)
      })
    } else {
      console.log('Sem estatísticas semanais disponíveis.')
    }
    
  const pendingPaymentsTotal = pendingPayments[0]?.total || 0
  const totalRevenueMonthSession = totalRevenueSession[0]?.total || 0
  const totalRevenueMonthFinance = totalRevenueFinance[0]?.total || 0
  const totalExpensesMonthFinance = totalExpensesFinance[0]?.total || 0
  const receitaMensal = totalRevenueMonthSession + totalRevenueMonthFinance
  const saldo = totalRevenueMonthFinance - totalExpensesMonthFinance

  console.log('💰 Cálculo do Saldo:')
  console.log('  - Receitas (Finance):', totalRevenueMonthFinance)
  console.log('  - Despesas (Finance):', totalExpensesMonthFinance)
  console.log('  - Saldo Final:', saldo)

  const completedThisWeek = weeklyStats.find((s: any) => s._id === 'completed')?.count || 0
  const totalSessionsThisWeek = weeklyStats.reduce((sum: number, s: any) => sum + s.count, 0)
  const attendanceRate = totalSessionsThisWeek > 0 ? Math.round((completedThisWeek / totalSessionsThisWeek) * 100) : 0
    const proximasSessoes = upcomingSessions.map((session: any) => {
      let dateStr: string;
      const dateVal: string | Date = session.date;
      if (dateVal instanceof Date) {
        dateStr = dateVal.toISOString().split('T')[0];
      } else if (typeof dateVal === 'string') {
        dateStr = dateVal.length > 10 ? dateVal.substring(0, 10) : dateVal;
      } else {
        dateStr = '';
      }
      return {
        id: session._id,
        patientName: typeof session.patientId === 'object' && 'name' in session.patientId ? (session.patientId as any).name : 'Paciente não encontrado',
        date: dateStr,
        time: session.time,
        status: session.status,
        value: session.value,
        paymentStatus: session.paymentStatus
      };
    });
    const estatisticasSemanais = {
      completedSessions: 0,
      scheduledSessions: 0,
      attendanceRate: 0,
      newPatients: 0,
      weeklyRevenue: 0
    }
    if (weeklyStats && weeklyStats.length > 0) {
      estatisticasSemanais.completedSessions = weeklyStats.find(s => s._id === 'completed')?.count || 0
      estatisticasSemanais.scheduledSessions = weeklyStats.find(s => s._id === 'scheduled')?.count || 0
      estatisticasSemanais.weeklyRevenue = weeklyStats.reduce((sum, s) => sum + s.total, 0)
      const totalSessions = weeklyStats.reduce((sum, s) => sum + s.count, 0)
      estatisticasSemanais.attendanceRate = totalSessions > 0 ? Math.round((estatisticasSemanais.completedSessions / totalSessions) * 100) : 0
    }
    // Novos pacientes na semana
    estatisticasSemanais.newPatients = await Patient.countDocuments({
      psychologistId,
      createdAt: {
        $gte: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)
      }
    })
    
    // Calculate final stats
    const duration = Date.now() - startTime;
    console.log(`📊✅ [${requestId}] Dashboard stats calculated in ${duration}ms`);
    
    const result = {
      stats: {
        totalPatients,
        activePatients,
        todaySessions,
        receitaMensal,
        saldo
      },
      proximasSessoes,
      estatisticasSemanais
    };

    console.log('📊📤 Final response being sent:', JSON.stringify(result, null, 2));
    
    // Cache dashboard stats for 2 minutes
    await cacheService.set(cacheKey, result, { ttl: 120 });

    return res.json(result);
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error(`📊💥 [${requestId}] Dashboard error after ${duration}ms:`, error);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export const getReports = async (req: Request, res: Response) => {
  try {
    const today = new Date()
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1)
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0)
    const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000)

    // Buscar dados para relatórios
    const [
      sessionsByPsychologist,
      financialPerformance,
      generalStats,
      newPatients,
      detailedPsychologistReport
    ] = await Promise.all([
      // Sessões por psicólogo (últimos 30 dias)
      Session.aggregate([
        {
          $match: {
            date: { $gte: thirtyDaysAgo },
          },
        },
        {
          $group: {
            _id: "$psychologistId",
            sessions: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: "users",
            localField: "_id",
            foreignField: "_id",
            as: "psychologist",
          },
        },
        {
          $unwind: "$psychologist",
        },
        {
          $project: {
            name: "$psychologist.name",
            sessions: 1,
          },
        },
      ]),

      // Performance financeira
      Session.aggregate([
        {
          $match: {
            date: { $gte: startOfMonth, $lte: endOfMonth },
          },
        },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: "$value" },
            pendingPayments: {
              $sum: {
                $cond: [{ $eq: ["$paymentStatus", "pending"] }, "$value", 0],
              },
            },
          },
        },
      ]),

      // Estatísticas gerais
      Session.aggregate([
        {
          $match: {
            date: { $gte: startOfMonth, $lte: endOfMonth },
          },
        },
        {
          $group: {
            _id: null,
            totalSessions: { $sum: 1 },
            completedSessions: {
              $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
            },
            cancelledSessions: {
              $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
            },
          },
        },
      ]),

      // Novos pacientes no mês
      Patient.countDocuments({
        createdAt: { $gte: startOfMonth, $lte: endOfMonth },
      }),

      // Relatório detalhado por psicólogo
      Session.aggregate([
        {
          $match: {
            date: { $gte: startOfMonth, $lte: endOfMonth },
          },
        },
        {
          $group: {
            _id: "$psychologistId",
            sessionsCompleted: { $sum: 1 },
            revenue: { $sum: "$value" },
          },
        },
        {
          $lookup: {
            from: "users",
            localField: "_id",
            foreignField: "_id",
            as: "psychologist",
          },
        },
        {
          $unwind: "$psychologist",
        },
        {
          $lookup: {
            from: "patients",
            localField: "_id",
            foreignField: "psychologistId",
            as: "patients",
          },
        },
        {
          $project: {
            name: "$psychologist.name",
            activePatients: {
              $size: {
                $filter: {
                  input: "$patients",
                  cond: { $eq: ["$$this.isActive", true] },
                },
              },
            },
            sessionsCompleted: 1,
            revenue: 1,
          },
        },
      ]),
    ])

    const stats = generalStats[0] || {
      totalSessions: 0,
      completedSessions: 0,
      cancelledSessions: 0,
    }

    const attendanceRate = stats.totalSessions > 0 
      ? Math.round((stats.completedSessions / stats.totalSessions) * 100)
      : 0

    res.json({
      success: true,
      data: {
        sessionsByPsychologist,
        financialPerformance: {
          totalRevenue: financialPerformance[0]?.totalRevenue || 0,
          pendingPayments: financialPerformance[0]?.pendingPayments || 0,
          conversionRate: 94, // Mocked for now
        },
        generalStats: {
          attendanceRate,
          newPatients,
          cancelledSessions: stats.cancelledSessions,
        },
        detailedPsychologistReport,
      },
    })
  } catch (error) {
    console.error("Erro ao buscar relatórios:", error)
    res.status(500).json({
      success: false,
      message: "Erro interno do servidor",
    })
  }
}
