import Imap from 'imap';
import { simpleParser } from 'mailparser';
import { EventEmitter } from 'events';
import { IMAPAccount, EmailDocument } from '../types';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export class IMAPService extends EventEmitter {
  private connections: Map<string, Imap> = new Map();
  private accounts: IMAPAccount[];
  private isRunning = false;

  constructor(accounts: IMAPAccount[]) {
    super();
    this.accounts = accounts;
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('IMAP service is already running');
      return;
    }

    this.isRunning = true;
    logger.info('Starting IMAP service...');

    for (const account of this.accounts) {
      await this.connectAccount(account);
    }
  }

  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    logger.info('Stopping IMAP service...');

    for (const [accountId, connection] of this.connections) {
      try {
        connection.end();
        logger.info(`Disconnected from account: ${accountId}`);
      } catch (error) {
        logger.error(`Error disconnecting from account ${accountId}:`, error);
      }
    }

    this.connections.clear();
  }

  private async connectAccount(account: IMAPAccount): Promise<void> {
    try {
      const imap = new Imap({
        user: account.user,
        password: account.password,
        host: account.host,
        port: account.port,
        tls: account.secure,
        tlsOptions: { rejectUnauthorized: false },
        keepalive: {
          interval: 10000,
          idleInterval: 300000,
          forceNoop: true
        }
      });

      imap.once('ready', () => {
        logger.info(`Connected to IMAP account: ${account.user}`);
        this.connections.set(account.id, imap);
        this.setupAccountListeners(account, imap);
        this.performInitialSync(account, imap);
      });

      imap.once('error', (err: any) => {
        logger.error(`IMAP error for account ${account.user}:`, err);
        this.connections.delete(account.id);
        this.scheduleReconnect(account);
      });

      imap.once('end', () => {
        logger.info(`IMAP connection ended for account: ${account.user}`);
        this.connections.delete(account.id);
        if (this.isRunning) {
          this.scheduleReconnect(account);
        }
      });

      imap.connect();
    } catch (error) {
      logger.error(`Failed to connect to account ${account.user}:`, error);
      this.scheduleReconnect(account);
    }
  }

  private setupAccountListeners(account: IMAPAccount, imap: Imap): void {
    imap.on('mail', (numNewMsgs: any) => {
      logger.info(`New mail detected for ${account.user}: ${numNewMsgs} messages`);
      this.fetchNewEmails(account, imap, numNewMsgs);
    });

    imap.on('expunge', (seqno: any) => {
      logger.info(`Email expunged for ${account.user}: sequence ${seqno}`);
    });

    imap.on('update', (seqno: any, info: any) => {
      logger.debug(`Email updated for ${account.user}: sequence ${seqno}`, info);
    });
  }

  private async performInitialSync(account: IMAPAccount, imap: Imap): Promise<void> {
    try {
      for (const folder of account.folders) {
        await this.syncFolder(account, imap, folder);
      }
      
      this.startIdle(account, imap);
    } catch (error) {
      logger.error(`Initial sync failed for account ${account.user}:`, error);
    }
  }

  private async syncFolder(account: IMAPAccount, imap: Imap, folder: string): Promise<void> {
    return new Promise((resolve, reject) => {
      imap.openBox(folder, true, (err, box) => {
        if (err) {
          logger.error(`Failed to open folder ${folder} for ${account.user}:`, err);
          reject(err);
          return;
        }

        logger.info(`Syncing folder ${folder} for ${account.user}: ${box.messages.total} messages`);

        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const searchCriteria = ['SINCE', thirtyDaysAgo];

        imap.search(searchCriteria, (err, results) => {
          if (err) {
            logger.error(`Search failed for folder ${folder}:`, err);
            reject(err);
            return;
          }

          if (results && results.length > 0) {
            this.fetchEmails(account, imap, results, folder);
          }

          resolve();
        });
      });
    });
  }

  private async fetchNewEmails(account: IMAPAccount, imap: Imap, numNewMsgs: number): Promise<void> {
    try {
      const searchCriteria = ['UNSEEN'];
      
      imap.search(searchCriteria, (err, results) => {
        if (err) {
          logger.error(`Failed to search for new emails:`, err);
          return;
        }

        if (results && results.length > 0) {
          const newResults = results.slice(-numNewMsgs);
          this.fetchEmails(account, imap, newResults, 'INBOX');
        }
      });
    } catch (error) {
      logger.error(`Failed to fetch new emails for ${account.user}:`, error);
    }
  }

  private fetchEmails(account: IMAPAccount, imap: Imap, messageIds: number[], folder: string): void {
    if (messageIds.length === 0) return;

    const fetch = imap.fetch(messageIds, {
      bodies: '',
      struct: true
    });

    fetch.on('message', (msg, seqno) => {
      let buffer = '';

      msg.on('body', (stream) => {
        stream.on('data', (chunk) => {
          buffer += chunk.toString('utf8');
        });

        stream.once('end', () => {
          this.parseEmail(buffer, account, folder, seqno);
        });
      });

      msg.once('attributes', (attrs) => {
        // Store attributes for later use if needed
      });

      msg.once('end', () => {
        // Message processing complete
      });
    });

    fetch.once('error', (err) => {
      logger.error(`Fetch error for ${account.user}:`, err);
    });

    fetch.once('end', () => {
      logger.debug(`Finished fetching ${messageIds.length} emails for ${account.user}`);
    });
  }

  private async parseEmail(rawEmail: string, account: IMAPAccount, folder: string, seqno: number): Promise<void> {
    try {
      const parsed = await simpleParser(rawEmail);
      
      const email: EmailDocument = {
        id: uuidv4(),
        accountId: account.id,
        folder,
        subject: parsed.subject || '(No Subject)',
        body: this.extractTextBody(parsed),
        from: this.formatAddress(parsed.from),
        to: this.formatAddresses(parsed.to),
        date: parsed.date || new Date(),
        aiCategory: 'Uncategorized',
        indexedAt: new Date(),
        messageId: parsed.messageId,
        inReplyTo: parsed.inReplyTo,
        references: Array.isArray(parsed.references) ? parsed.references : (parsed.references ? [parsed.references] : []),
        attachments: parsed.attachments?.map(att => ({
          filename: att.filename || 'unknown',
          contentType: att.contentType || 'application/octet-stream',
          size: att.size || 0,
          contentId: att.cid
        })) || []
      };

      logger.info(`Parsed email: ${email.subject} from ${email.from}`);
      
      this.emit('newEmail', email);
    } catch (error) {
      logger.error(`Failed to parse email for ${account.user}:`, error);
    }
  }

  private extractTextBody(parsed: any): string {
    if (parsed.text) {
      return parsed.text;
    }
    
    if (parsed.html) {
      return parsed.html
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .trim();
    }
    
    return '';
  }

  private formatAddress(address: any): string {
    if (!address) return '';
    
    if (typeof address === 'string') {
      return address;
    }
    
    if (address.value && address.value.length > 0) {
      const addr = address.value[0];
      return addr.name ? `${addr.name} <${addr.address}>` : addr.address;
    }
    
    return '';
  }

  private formatAddresses(addresses: any): string[] {
    if (!addresses) return [];
    
    if (typeof addresses === 'string') {
      return [addresses];
    }
    
    if (addresses.value && addresses.value.length > 0) {
      return addresses.value.map((addr: any) => 
        addr.name ? `${addr.name} <${addr.address}>` : addr.address
      );
    }
    
    return [];
  }

  private startIdle(account: IMAPAccount, imap: Imap): void {
    try {
      logger.info(`Started IDLE mode for account: ${account.user}`);
      
      const watchdog = setInterval(() => {
        if (!this.isRunning || !this.connections.has(account.id)) {
          clearInterval(watchdog);
          return;
        }
        
        try {
          (imap as any)._send('NOOP');
          logger.debug(`Refreshed IDLE for account: ${account.user}`);
        } catch (error) {
          logger.error(`Failed to refresh IDLE for ${account.user}:`, error);
        }
      }, 29 * 60 * 1000);
      
    } catch (error) {
      logger.error(`Failed to start IDLE for ${account.user}:`, error);
    }
  }

  private scheduleReconnect(account: IMAPAccount): void {
    if (!this.isRunning) return;
    
    const delay = 30000;
    logger.info(`Scheduling reconnect for ${account.user} in ${delay}ms`);
    
    setTimeout(() => {
      if (this.isRunning && !this.connections.has(account.id)) {
        this.connectAccount(account);
      }
    }, delay);
  }

  getConnectionStatus(): Map<string, boolean> {
    const status = new Map<string, boolean>();
    for (const [accountId, connection] of this.connections) {
      status.set(accountId, connection.state === 'authenticated');
    }
    return status;
  }
}
