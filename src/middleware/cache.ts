import { Request, Response, NextFunction } from 'express';

interface CacheMiddlewareOptions {
  ttl?: number; // Time to live in seconds
  varyBy?: string[]; // Headers to vary cache by
  skipIf?: (req: Request) => boolean; // Skip caching condition
}

// HTTP Cache middleware for adding proper cache headers
export const httpCache = (options: CacheMiddlewareOptions = {}) => {
  const { ttl = 300, varyBy = ['Authorization'], skipIf } = options;

  return (req: Request, res: Response, next: NextFunction) => {
    // Skip if condition is met
    if (skipIf && skipIf(req)) {
      return next();
    }

    // Skip for mutations
    if (!['GET', 'HEAD'].includes(req.method)) {
      return next();
    }

    // Set cache headers
    res.set({
      'Cache-Control': `private, max-age=${ttl}`,
      'Vary': varyBy.join(', '),
      'Last-Modified': new Date().toUTCString()
    });

    next();
  };
};

// No-cache middleware for sensitive endpoints
export const noCache = (req: Request, res: Response, next: NextFunction) => {
  res.set({
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0'
  });
  next();
};

// ETag middleware for conditional requests
export const etag = (req: Request, res: Response, next: NextFunction) => {
  const originalSend = res.send;
  
  res.send = function(data: any) {
    if (typeof data === 'string' || Buffer.isBuffer(data)) {
      const etag = require('crypto')
        .createHash('md5')
        .update(data)
        .digest('hex');
      
      res.set('ETag', `"${etag}"`);
      
      // Check if client has the same version
      if (req.headers['if-none-match'] === `"${etag}"`) {
        return res.status(304).end();
      }
    }
    
    return originalSend.call(this, data);
  };
  
  next();
};
