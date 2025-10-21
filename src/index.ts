import { createApp } from './app';
import { config, getIMAPAccounts } from './config';
import { elasticsearchService } from './services/elasticsearch';
import { qdrantService } from './services/qdrant';
import { IMAPService } from './services/imap';
import { emailProcessor } from './services/emailProcessor';
import { logger } from './utils/logger';

async function startServer(): Promise<void> {
  try {
    logger.info('Starting ReachInbox Onebox server...');

    logger.info('Initializing Elasticsearch...');
    await elasticsearchService.initialize();

    logger.info('Initializing Qdrant...');
    try {
      await qdrantService.initialize();
    } catch (error) {
      logger.warn('Qdrant initialization failed, continuing without RAG functionality:', error);
    }

    const app = createApp();
    const server = app.listen(config.server.port, () => {
      logger.info(`Server running on port ${config.server.port}`);
      logger.info(`Environment: ${config.server.nodeEnv}`);
    });

    const accounts = getIMAPAccounts();
    if (accounts.length === 0) {
      logger.warn('No IMAP accounts configured. Please set EMAIL1_USER, EMAIL1_PASS, etc.');
    } else {
      logger.info(`Found ${accounts.length} IMAP accounts`);
      
      const imapService = new IMAPService(accounts);
      
      imapService.on('newEmail', async (email) => {
        logger.info(`New email received: ${email.subject}`);
        await emailProcessor.processNewEmail(email);
      });

      await imapService.start();
      logger.info('IMAP service started');

      const gracefulShutdown = async (signal: string) => {
        logger.info(`Received ${signal}, shutting down gracefully...`);
        
        server.close(async () => {
          logger.info('HTTP server closed');
          
          try {
            await imapService.stop();
            logger.info('IMAP service stopped');
          } catch (error) {
            logger.error('Error stopping IMAP service:', error);
          }
          
          process.exit(0);
        });
      };

      process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
      process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    }

  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

startServer();
