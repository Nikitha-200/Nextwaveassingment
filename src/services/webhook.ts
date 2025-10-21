import axios from 'axios';
import { config } from '../config';
import { EmailDocument, WebhookPayload, SlackMessage } from '../types';
import { logger } from '../utils/logger';

export class WebhookService {
  async triggerInterestedLeadWebhook(email: EmailDocument): Promise<void> {
    try {
      const payload: WebhookPayload = {
        event: 'InterestedLead',
        email,
        timestamp: new Date()
      };

      if (config.webhooks.slack) {
        await this.sendSlackNotification(email);
      }

      if (config.webhooks.site) {
        await this.sendGenericWebhook(payload);
      }

      logger.info(`Triggered webhooks for interested lead: ${email.subject}`);
    } catch (error) {
      logger.error('Failed to trigger webhooks:', error);
      throw error;
    }
  }

  private async sendSlackNotification(email: EmailDocument): Promise<void> {
    try {
      const slackMessage: SlackMessage = {
        text: `New Interested Lead Detected!`,
        attachments: [
          {
            color: 'good',
            fields: [
              {
                title: 'Subject',
                value: email.subject,
                short: false
              },
              {
                title: 'From',
                value: email.from,
                short: true
              },
              {
                title: 'Account',
                value: email.accountId,
                short: true
              },
              {
                title: 'Date',
                value: email.date.toISOString(),
                short: true
              },
              {
                title: 'Folder',
                value: email.folder,
                short: true
              }
            ]
          }
        ]
      };

      await axios.post(config.webhooks.slack, slackMessage, {
        headers: {
          'Content-Type': 'application/json'
        }
      });

      logger.info('Slack notification sent successfully');
    } catch (error) {
      logger.error('Failed to send Slack notification:', error);
      throw error;
    }
  }

  private async sendGenericWebhook(payload: WebhookPayload): Promise<void> {
    try {
      await axios.post(config.webhooks.site, payload, {
        headers: {
          'Content-Type': 'application/json'
        }
      });

      logger.info('Generic webhook sent successfully');
    } catch (error) {
      logger.error('Failed to send generic webhook:', error);
      throw error;
    }
  }

  async sendEmailCategorizedWebhook(email: EmailDocument): Promise<void> {
    try {
      const payload: WebhookPayload = {
        event: 'EmailCategorized',
        email,
        timestamp: new Date()
      };

      if (config.webhooks.site) {
        await this.sendGenericWebhook(payload);
      }

      logger.info(`Sent categorization webhook for: ${email.subject}`);
    } catch (error) {
      logger.error('Failed to send categorization webhook:', error);
      throw error;
    }
  }

  async sendNewEmailWebhook(email: EmailDocument): Promise<void> {
    try {
      const payload: WebhookPayload = {
        event: 'NewEmail',
        email,
        timestamp: new Date()
      };

      if (config.webhooks.site) {
        await this.sendGenericWebhook(payload);
      }

      logger.info(`Sent new email webhook for: ${email.subject}`);
    } catch (error) {
      logger.error('Failed to send new email webhook:', error);
      throw error;
    }
  }
}

export const webhookService = new WebhookService();
