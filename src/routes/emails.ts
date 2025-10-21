import { Router, Request, Response } from 'express';
import { elasticsearchService } from '../services/elasticsearch';
import { emailProcessor } from '../services/emailProcessor';
import { geminiService } from '../services/gemini';
import { qdrantService } from '../services/qdrant';
import { SearchFilters, SuggestedReply } from '../types';
import { logger } from '../utils/logger';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const filters: SearchFilters = {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
      accountId: req.query.accountId as string,
      folder: req.query.folder as string,
      category: req.query.category as any,
      from: req.query.from as string,
      to: req.query.to as string,
      dateFrom: req.query.dateFrom ? new Date(req.query.dateFrom as string) : undefined,
      dateTo: req.query.dateTo ? new Date(req.query.dateTo as string) : undefined,
    };

    const result = await elasticsearchService.searchEmails(filters);
    return res.json(result);
  } catch (error) {
    logger.error('Failed to fetch emails:', error);
    return res.status(500).json({ error: 'Failed to fetch emails' });
  }
});

router.get('/search', async (req: Request, res: Response) => {
  try {
    const filters: SearchFilters = {
      query: req.query.q as string,
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
      accountId: req.query.account as string,
      folder: req.query.folder as string,
      category: req.query.category as any,
    };

    const result = await elasticsearchService.searchEmails(filters);
    return res.json(result);
  } catch (error) {
    logger.error('Failed to search emails:', error);
    return res.status(500).json({ error: 'Failed to search emails' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const email = await elasticsearchService.getEmailById(req.params.id);
    if (!email) {
      return res.status(404).json({ error: 'Email not found' });
    }
    return res.json(email);
  } catch (error) {
    logger.error(`Failed to fetch email ${req.params.id}:`, error);
    return res.status(500).json({ error: 'Failed to fetch email' });
  }
});

router.post('/:id/reprocess', async (req: Request, res: Response) => {
  try {
    await emailProcessor.reprocessEmail(req.params.id);
    return res.json({ message: 'Email reprocessed successfully' });
  } catch (error) {
    logger.error(`Failed to reprocess email ${req.params.id}:`, error);
    return res.status(500).json({ error: 'Failed to reprocess email' });
  }
});

router.post('/:id/suggest-reply', async (req: Request, res: Response) => {
  try {
    const email = await elasticsearchService.getEmailById(req.params.id);
    if (!email) {
      return res.status(404).json({ error: 'Email not found' });
    }

    const searchQuery = `${email.subject} ${email.body}`;
    const relevantContext = await qdrantService.searchSimilarContent(searchQuery, 3);
    
    const contextTexts = relevantContext.map(item => `${item.title}: ${item.content}`);
    
    const suggestedReply: SuggestedReply = await geminiService.generateSuggestedReply(
      email,
      contextTexts
    );

    return res.json(suggestedReply);
  } catch (error) {
    logger.error(`Failed to generate suggested reply for ${req.params.id}:`, error);
    return res.status(500).json({ error: 'Failed to generate suggested reply' });
  }
});

router.post('/bulk-reprocess', async (req: Request, res: Response) => {
  try {
    const { emailIds } = req.body;
    if (!Array.isArray(emailIds)) {
      return res.status(400).json({ error: 'emailIds must be an array' });
    }

    await emailProcessor.bulkReprocessEmails(emailIds);
    return res.json({ message: 'Bulk reprocessing completed' });
  } catch (error) {
    logger.error('Failed to bulk reprocess emails:', error);
    return res.status(500).json({ error: 'Failed to bulk reprocess emails' });
  }
});

export default router;
