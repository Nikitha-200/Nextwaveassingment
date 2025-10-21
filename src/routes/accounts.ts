import { Router, Request, Response } from 'express';
import { getIMAPAccounts } from '../config';
import { logger } from '../utils/logger';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const accounts = getIMAPAccounts();
    const accountList = accounts.map(account => ({
      id: account.id,
      user: account.user,
      host: account.host,
      port: account.port,
      secure: account.secure,
      folders: account.folders
    }));
    
    return res.json(accountList);
  } catch (error) {
    logger.error('Failed to fetch accounts:', error);
    return res.status(500).json({ error: 'Failed to fetch accounts' });
  }
});

router.get('/status', async (req: Request, res: Response) => {
  try {
    const accounts = getIMAPAccounts();
    const status = accounts.map(account => ({
      id: account.id,
      user: account.user,
      connected: false,
      lastSync: null
    }));
    
    return res.json(status);
  } catch (error) {
    logger.error('Failed to fetch account status:', error);
    return res.status(500).json({ error: 'Failed to fetch account status' });
  }
});

export default router;
