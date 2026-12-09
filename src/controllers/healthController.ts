import { Request, Response } from 'express';
import mongoose from 'mongoose';
import User from '../models/User';

// @desc    Health check endpoint
// @route   GET /health
// @access  Public
export const healthCheck = async (req: Request, res: Response) => {
  const startTime = Date.now();
  
  try {
    const healthData = {
      status: 'OK',
      timestamp: new Date().toISOString(),
      uptime: Math.round(process.uptime()),
      environment: process.env.NODE_ENV || 'development',
      version: process.env.npm_package_version || '1.0.0',
      services: {
        database: 'unknown' as 'connected' | 'disconnected' | 'error',
        memory: {
          used: Math.round((process.memoryUsage().heapUsed / 1024 / 1024) * 100) / 100,
          total: Math.round((process.memoryUsage().heapTotal / 1024 / 1024) * 100) / 100,
        }
      },
      responseTime: 0
    };

    // Test database connection
    try {
      if (mongoose.connection.readyState === 1) {
        // Test with a simple query
        await User.countDocuments({}).limit(1);
        healthData.services.database = 'connected';
      } else {
        healthData.services.database = 'disconnected';
        healthData.status = 'DEGRADED';
      }
    } catch (dbError) {
      console.error('🏥 Database health check failed:', dbError);
      healthData.services.database = 'error';
      healthData.status = 'DEGRADED';
    }

    healthData.responseTime = Date.now() - startTime;
    const statusCode = healthData.status === 'OK' ? 200 : 503;
    
    console.log(`🏥 Health check completed in ${healthData.responseTime}ms - Status: ${healthData.status}`);
    
    return res.status(statusCode).json(healthData);
  } catch (error) {
    const responseTime = Date.now() - startTime;
    console.error('🏥 Health check error:', error);
    
    return res.status(503).json({
      status: 'ERROR',
      timestamp: new Date().toISOString(),
      responseTime,
      error: 'Internal server error during health check'
    });
  }
};
