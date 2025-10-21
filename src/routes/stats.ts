import { Router, Request, Response } from 'express';
import { elasticsearchService } from '../services/elasticsearch';
import { qdrantService } from '../services/qdrant';
import { logger } from '../utils/logger';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const [elasticsearchStats, qdrantInfo, qdrantCount] = await Promise.all([
      elasticsearchService.getStats(),
      qdrantService.getCollectionInfo(),
      qdrantService.getCollectionCount()
    ]);

    const stats = {
      elasticsearch: elasticsearchStats,
      qdrant: {
        collectionName: qdrantInfo.config.params.collection_name,
        vectorSize: qdrantInfo.config.params.vectors.size,
        pointsCount: qdrantCount
      },
      timestamp: new Date().toISOString()
    };

    return res.json(stats);
  } catch (error) {
    logger.error('Failed to fetch stats:', error);
    return res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

router.get('/health', async (req: Request, res: Response) => {
  try {
    const health = {
      status: 'healthy',
      services: {
        elasticsearch: 'unknown',
        qdrant: 'unknown',
        gemini: 'unknown'
      },
      timestamp: new Date().toISOString()
    };

    try {
      await elasticsearchService.getStats();
      health.services.elasticsearch = 'healthy';
    } catch (error) {
      health.services.elasticsearch = 'unhealthy';
      health.status = 'degraded';
    }

    try {
      await qdrantService.getCollectionInfo();
      health.services.qdrant = 'healthy';
    } catch (error) {
      health.services.qdrant = 'unhealthy';
      health.status = 'degraded';
    }

    try {
      health.services.gemini = process.env.GEMINI_API_KEY ? 'healthy' : 'unhealthy';
      if (!process.env.GEMINI_API_KEY) {
        health.status = 'degraded';
      }
    } catch (error) {
      health.services.gemini = 'unhealthy';
      health.status = 'degraded';
    }

    const statusCode = health.status === 'healthy' ? 200 : 503;
    return res.status(statusCode).json(health);
  } catch (error) {
    logger.error('Health check failed:', error);
    return res.status(503).json({ 
      status: 'unhealthy', 
      error: 'Health check failed',
      timestamp: new Date().toISOString()
    });
  }
});

export default router;
