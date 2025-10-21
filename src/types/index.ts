export interface EmailDocument {
  id: string;
  accountId: string;
  folder: string;
  subject: string;
  body: string;
  from: string;
  to: string[];
  date: Date;
  aiCategory: EmailCategory;
  indexedAt: Date;
  messageId?: string;
  inReplyTo?: string;
  references?: string[];
  attachments?: EmailAttachment[];
}

export type EmailCategory = 
  | 'Interested' 
  | 'Meeting Booked' 
  | 'Not Interested' 
  | 'Spam' 
  | 'Out of Office' 
  | 'Uncategorized';

export interface EmailAttachment {
  filename: string;
  contentType: string;
  size: number;
  contentId?: string;
}

export interface IMAPAccount {
  id: string;
  user: string;
  password: string;
  host: string;
  port: number;
  secure: boolean;
  folders: string[];
}

export interface SearchFilters {
  query?: string;
  accountId?: string;
  folder?: string;
  category?: EmailCategory;
  from?: string;
  to?: string;
  dateFrom?: Date;
  dateTo?: Date;
  page?: number;
  limit?: number;
}

export interface SearchResult {
  emails: EmailDocument[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ProductData {
  id: string;
  title: string;
  content: string;
  category: string;
  embedding?: number[];
}

export interface SuggestedReply {
  reply: string;
  confidence: number;
  context: string[];
}

export interface WebhookPayload {
  event: 'InterestedLead' | 'EmailCategorized' | 'NewEmail';
  email: EmailDocument;
  timestamp: Date;
}

export interface SlackMessage {
  text: string;
  attachments?: Array<{
    color: string;
    fields: Array<{
      title: string;
      value: string;
      short: boolean;
    }>;
  }>;
}
