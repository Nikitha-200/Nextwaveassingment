import dotenv from 'dotenv';
import { IMAPAccount } from '../types';

dotenv.config();

export const config = {
  server: {
    port: parseInt(process.env.PORT || '3000', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
  },
  
  imap: {
    host: process.env.IMAP_HOST || 'imap.gmail.com',
    port: parseInt(process.env.IMAP_PORT || '993', 10),
    secure: process.env.IMAP_SECURE === 'true',
  },
  
  elasticsearch: {
    url: process.env.ELASTICSEARCH_URL || 'http://localhost:9200',
    index: process.env.ELASTICSEARCH_INDEX || 'emails',
  },
  
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || '',
  },
  
  webhooks: {
    slack: process.env.SLACK_WEBHOOK_URL || '',
    site: process.env.WEBHOOK_SITE_URL || '',
  },
  
  qdrant: {
    url: process.env.QDRANT_URL || 'http://localhost:6333',
    collection: process.env.QDRANT_COLLECTION || 'product_data',
  },
  
  logging: {
    level: process.env.LOG_LEVEL || 'info',
  },
};

export const getIMAPAccounts = (): IMAPAccount[] => {
  const accounts: IMAPAccount[] = [];
  
  if (process.env.EMAIL1_USER && process.env.EMAIL1_PASS) {
    accounts.push({
      id: 'account1',
      user: process.env.EMAIL1_USER,
      password: process.env.EMAIL1_PASS,
      host: config.imap.host,
      port: config.imap.port,
      secure: config.imap.secure,
      folders: ['INBOX', 'Sent', 'Drafts', 'Trash'],
    });
  }
  
  if (process.env.EMAIL2_USER && process.env.EMAIL2_PASS) {
    accounts.push({
      id: 'account2',
      user: process.env.EMAIL2_USER,
      password: process.env.EMAIL2_PASS,
      host: config.imap.host,
      port: config.imap.port,
      secure: config.imap.secure,
      folders: ['INBOX', 'Sent', 'Drafts', 'Trash'],
    });
  }
  
  return accounts;
};

export default config;
