import { EventEmitter } from 'events';
import { EmailDocument, EmailCategory } from '../types';
import { elasticsearchService } from './elasticsearch';
import { geminiService } from './gemini';
import { webhookService } from './webhook';
import { logger } from '../utils/logger';

export class EmailProcessor extends EventEmitter {
  private isProcessing = false;

  constructor() {
    super();
  }

  async processNewEmail(email: EmailDocument): Promise<void> {
    if (this.isProcessing) {
      logger.warn('Email processor is busy, queuing email for later processing');
      setTimeout(() => this.processNewEmail(email), 1000);
      return;
    }

    this.isProcessing = true;
    
    try {
      logger.info(`Processing new email: ${email.subject} from ${email.from}`);

      await elasticsearchService.indexEmail(email);
      logger.debug(`Indexed email: ${email.id}`);

      await webhookService.sendNewEmailWebhook(email);

      const category = await geminiService.categorizeEmail(email);
      email.aiCategory = category;

      await elasticsearchService.updateEmailCategory(email.id, category);
      logger.info(`Categorized email "${email.subject}" as: ${category}`);

      await webhookService.sendEmailCategorizedWebhook(email);

      if (category === 'Interested') {
        await webhookService.triggerInterestedLeadWebhook(email);
        logger.info(`Triggered interested lead webhooks for: ${email.subject}`);
      }

      this.emit('emailProcessed', email);
      
    } catch (error) {
      logger.error(`Failed to process email ${email.id}:`, error);
      this.emit('emailProcessingError', email, error);
    } finally {
      this.isProcessing = false;
    }
  }

  async reprocessEmail(emailId: string): Promise<void> {
    try {
      const email = await elasticsearchService.getEmailById(emailId);
      if (!email) {
        throw new Error(`Email not found: ${emailId}`);
      }

      logger.info(`Reprocessing email: ${email.subject}`);
      
      const category = await geminiService.categorizeEmail(email);
      email.aiCategory = category;

      await elasticsearchService.updateEmailCategory(emailId, category);
      
      await webhookService.sendEmailCategorizedWebhook(email);
      
      if (category === 'Interested') {
        await webhookService.triggerInterestedLeadWebhook(email);
      }

      logger.info(`Reprocessed email ${emailId} with category: ${category}`);
    } catch (error) {
      logger.error(`Failed to reprocess email ${emailId}:`, error);
      throw error;
    }
  }

  async bulkReprocessEmails(emailIds: string[]): Promise<void> {
    logger.info(`Starting bulk reprocessing of ${emailIds.length} emails`);
    
    const results = {
      success: 0,
      failed: 0,
      errors: [] as string[]
    };

    for (const emailId of emailIds) {
      try {
        await this.reprocessEmail(emailId);
        results.success++;
      } catch (error) {
        results.failed++;
        results.errors.push(`${emailId}: ${(error as Error).message}`);
        logger.error(`Failed to reprocess email ${emailId}:`, error);
      }
    }

    logger.info(`Bulk reprocessing completed: ${results.success} success, ${results.failed} failed`);
    
    if (results.errors.length > 0) {
      logger.error('Bulk reprocessing errors:', results.errors);
    }
  }

  getProcessingStatus(): { isProcessing: boolean } {
    return { isProcessing: this.isProcessing };
  }
}

export const emailProcessor = new EmailProcessor();
