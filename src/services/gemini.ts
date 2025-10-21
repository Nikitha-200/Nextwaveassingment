import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../config';
import { EmailDocument, EmailCategory, SuggestedReply } from '../types';
import { logger } from '../utils/logger';

export class GeminiService {
  private genAI: GoogleGenerativeAI;
  private model: any;

  constructor() {
    if (!config.gemini.apiKey) {
      throw new Error('GEMINI_API_KEY is required');
    }
    
    this.genAI = new GoogleGenerativeAI(config.gemini.apiKey);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
  }

  async categorizeEmail(email: EmailDocument): Promise<EmailCategory> {
    try {
      const systemInstruction = `You are an expert email classifier for a sales and business development team. Your task is to analyze the provided email text and categorize it into one of the following labels:

1. "Interested" - The sender shows genuine interest in the product/service, asks questions, requests more information, or wants to schedule a meeting
2. "Meeting Booked" - The email confirms a meeting, appointment, or call has been scheduled
3. "Not Interested" - The sender explicitly declines, says no, or shows no interest in the product/service
4. "Spam" - Unsolicited commercial emails, promotional content, or irrelevant messages
5. "Out of Office" - Automated out-of-office replies, vacation notices, or unavailability messages

Analyze the email content carefully and respond with only one of these exact labels.`;

      const prompt = `Email Subject: ${email.subject}
Email From: ${email.from}
Email Body: ${email.body}

Please categorize this email into one of the five categories: Interested, Meeting Booked, Not Interested, Spam, or Out of Office.`;

      const result = await this.model.generateContent([
        {
          text: systemInstruction
        },
        {
          text: prompt
        }
      ]);

      const response = await result.response;
      const text = response.text().trim();

      const category = this.parseCategory(text);
      
      logger.info(`Categorized email "${email.subject}" as: ${category}`);
      return category;
    } catch (error) {
      logger.error(`Failed to categorize email:`, error);
      return 'Uncategorized';
    }
  }

  private parseCategory(text: string): EmailCategory {
    const categories: EmailCategory[] = [
      'Interested',
      'Meeting Booked', 
      'Not Interested',
      'Spam',
      'Out of Office'
    ];

    const lowerText = text.toLowerCase();
    
    for (const category of categories) {
      if (lowerText.includes(category.toLowerCase())) {
        return category;
      }
    }

    if (lowerText.includes('interested') || lowerText.includes('more info') || lowerText.includes('tell me more')) {
      return 'Interested';
    }
    
    if (lowerText.includes('meeting') || lowerText.includes('call') || lowerText.includes('schedule')) {
      return 'Meeting Booked';
    }
    
    if (lowerText.includes('not interested') || lowerText.includes('no thank') || lowerText.includes('decline')) {
      return 'Not Interested';
    }
    
    if (lowerText.includes('out of office') || lowerText.includes('vacation') || lowerText.includes('away')) {
      return 'Out of Office';
    }

    return 'Uncategorized';
  }

  async generateEmbedding(text: string): Promise<number[]> {
    try {
      const words = text.toLowerCase().split(/\s+/);
      const embedding = new Array(384).fill(0);
      
      words.forEach((word, index) => {
        const hash = this.simpleHash(word);
        embedding[hash % embedding.length] += 1;
      });
      
      const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
      return embedding.map(val => val / magnitude);
    } catch (error) {
      logger.error('Failed to generate embedding:', error);
      throw error;
    }
  }

  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  async generateSuggestedReply(
    originalEmail: EmailDocument,
    context: string[]
  ): Promise<SuggestedReply> {
    try {
      const systemInstruction = `You are a professional sales assistant. Based on the provided context about our product/service and the original email, write a helpful and professional reply. 

Guidelines:
- Be concise and professional
- Address the sender's specific questions or concerns
- Include relevant information from the context
- Maintain a helpful and friendly tone
- Keep the reply under 200 words`;

      const contextText = context.join('\n\n');
      
      const prompt = `Context about our product/service:
${contextText}

Original Email:
Subject: ${originalEmail.subject}
From: ${originalEmail.from}
Body: ${originalEmail.body}

Please write a professional reply to this email.`;

      const result = await this.model.generateContent([
        {
          text: systemInstruction
        },
        {
          text: prompt
        }
      ]);

      const response = await result.response;
      const reply = response.text().trim();

      const confidence = Math.min(0.9, Math.max(0.1, reply.length / 200));

      logger.info(`Generated suggested reply for email: ${originalEmail.subject}`);

      return {
        reply,
        confidence,
        context
      };
    } catch (error) {
      logger.error('Failed to generate suggested reply:', error);
      throw error;
    }
  }
}

export const geminiService = new GeminiService();
