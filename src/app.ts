import express from 'express';
import cors from 'cors';
import path from 'path';
import { config } from './config';
import { logger } from './utils/logger';

import emailsRouter from './routes/emails';
import accountsRouter from './routes/accounts';
import statsRouter from './routes/stats';

export function createApp(): express.Application {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  
  app.use(express.static(path.join(__dirname, '../public')));

  app.use((req, res, next) => {
    logger.info(`${req.method} ${req.path}`, {
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });
    next();
  });

  app.use('/api/emails', emailsRouter);
  app.use('/api/accounts', accountsRouter);
  app.use('/api/stats', statsRouter);

  app.get('/health', (req, res) => {
    res.json({ 
      status: 'ok', 
      timestamp: new Date().toISOString(),
      version: '1.0.0'
    });
  });

  app.get('/', (req, res) => {
    res.json({
      message: 'ReachInbox Onebox API',
      version: '1.0.0',
      endpoints: {
        emails: '/api/emails',
        accounts: '/api/accounts',
        stats: '/api/stats',
        health: '/health'
      }
    });
  });

  app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    logger.error('Unhandled error:', err);
    res.status(500).json({
      error: 'Internal server error',
      message: config.server.nodeEnv === 'development' ? err.message : 'Something went wrong'
    });
  });

  app.use((req, res) => {
    res.status(404).json({
      error: 'Not found',
      message: `Route ${req.method} ${req.path} not found`
    });
  });

  return app;
}
