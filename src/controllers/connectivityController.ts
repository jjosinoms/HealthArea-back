import { Request, Response } from 'express';
import mongoose from 'mongoose';
import User from '../models/User';

// @desc    Test login connectivity
// @route   GET /api/auth/test-connectivity
// @access  Public
export const testLoginConnectivity = async (req: Request, res: Response): Promise<void> => {
  const requestId = Math.random().toString(36).substr(2, 9);
  const tests = {
    databaseConnection: false,
    databasePing: false,
    userModelAccess: false,
    queryPerformance: 0
  };

  try {
    console.log(`🧪 [CONNECTIVITY-TEST][${requestId}] Starting connectivity tests...`);

    // Test 1: Check database connection state
    const dbState = mongoose.connection.readyState;
    tests.databaseConnection = dbState === 1;
    
    console.log(`📊 [CONNECTIVITY-TEST][${requestId}] DB State: ${dbState} (${getDbStateString(dbState)})`);

    if (!tests.databaseConnection) {
      res.status(503).json({
        success: false,
        message: 'Database not connected',
        tests,
        requestId
      });
      return;
    }

    // Test 2: Database ping
    try {
      const pingStart = Date.now();
      if (mongoose.connection.db) {
        await mongoose.connection.db.admin().ping();
        tests.databasePing = true;
        console.log(`🏓 [CONNECTIVITY-TEST][${requestId}] Database ping successful`);
      }
    } catch (error) {
      console.error(`❌ [CONNECTIVITY-TEST][${requestId}] Database ping failed:`, error);
    }

    // Test 3: User model access (simple count query)
    try {
      const queryStart = Date.now();
      const userCount = await User.countDocuments({ isActive: true }).limit(1);
      const queryTime = Date.now() - queryStart;
      tests.userModelAccess = true;
      tests.queryPerformance = queryTime;
      
      console.log(`👥 [CONNECTIVITY-TEST][${requestId}] User model access successful, query took ${queryTime}ms`);
    } catch (error) {
      console.error(`❌ [CONNECTIVITY-TEST][${requestId}] User model access failed:`, error);
    }

    const allTestsPassed = tests.databaseConnection && tests.databasePing && tests.userModelAccess;

    console.log(`${allTestsPassed ? '✅' : '❌'} [CONNECTIVITY-TEST][${requestId}] Tests completed:`, tests);

    res.status(allTestsPassed ? 200 : 503).json({
      success: allTestsPassed,
      message: allTestsPassed ? 'All connectivity tests passed' : 'Some connectivity tests failed',
      tests,
      requestId,
      recommendations: generateRecommendations(tests)
    });

  } catch (error: any) {
    console.error(`💥 [CONNECTIVITY-TEST][${requestId}] Test suite failed:`, error);
    
    res.status(500).json({
      success: false,
      message: 'Connectivity test failed',
      error: error.message,
      tests,
      requestId
    });
  }
};

function getDbStateString(state: number): string {
  switch (state) {
    case 0: return 'DISCONNECTED';
    case 1: return 'CONNECTED';
    case 2: return 'CONNECTING';
    case 3: return 'DISCONNECTING';
    default: return 'UNKNOWN';
  }
}

function generateRecommendations(tests: any): string[] {
  const recommendations: string[] = [];

  if (!tests.databaseConnection) {
    recommendations.push('🔧 Check MongoDB connection configuration');
    recommendations.push('🔄 Try restarting the database service');
  }

  if (!tests.databasePing) {
    recommendations.push('🌐 Check network connectivity to MongoDB');
    recommendations.push('🔑 Verify database credentials and permissions');
  }

  if (!tests.userModelAccess) {
    recommendations.push('📊 Check User model and schema configuration');
    recommendations.push('🗃️ Verify database collections exist');
  }

  if (tests.queryPerformance > 2000) {
    recommendations.push('⚡ Database queries are slow, consider optimization');
    recommendations.push('📈 Monitor database performance metrics');
  }

  if (recommendations.length === 0) {
    recommendations.push('✅ All systems operational - login should work normally');
  }

  return recommendations;
}
