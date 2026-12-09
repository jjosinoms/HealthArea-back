import { Request, Response } from 'express';

interface AnalyticsData {
  type: string;
  data: any;
  timestamp: string;
}

export const trackEvent = async (req: Request, res: Response): Promise<Response> => {
  try {
    const { type, data, timestamp }: AnalyticsData = req.body;
    
    // Validação básica
    if (!type || !timestamp) {
      return res.status(400).json({ 
        error: 'Type and timestamp are required' 
      });
    }

    // Log do evento de analytics (em produção, você pode salvar no banco ou enviar para serviços como Google Analytics)
    console.log(`📊 Analytics Event [${timestamp}]:`, {
      type,
      data,
      userAgent: req.get('User-Agent'),
      ip: req.ip,
      userId: (req as any).userId // Se existir middleware de autenticação
    });

    // Em um ambiente de produção, você pode:
    // 1. Salvar no MongoDB
    // 2. Enviar para Google Analytics
    // 3. Enviar para outros serviços de analytics
    // 4. Processar métricas em tempo real

    // Por enquanto, apenas confirma que recebeu
    return res.status(200).json({ 
      success: true,
      message: 'Analytics event tracked successfully',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Analytics tracking error:', error);
    return res.status(500).json({ 
      error: 'Internal server error while tracking analytics' 
    });
  }
};

export const getAnalyticsStatus = async (req: Request, res: Response): Promise<Response> => {
  try {
    return res.status(200).json({
      status: 'active',
      service: 'PSI System Analytics',
      timestamp: new Date().toISOString(),
      version: '1.0.0'
    });
  } catch (error) {
    console.error('❌ Analytics status error:', error);
    return res.status(500).json({ 
      error: 'Internal server error' 
    });
  }
};
