import axios from 'axios';
import { config } from '../config';
import { ProductData } from '../types';
import { logger } from '../utils/logger';
import { geminiService } from './gemini';

export class QdrantService {
  private baseUrl: string;
  private collectionName: string;

  constructor() {
    this.baseUrl = config.qdrant.url;
    this.collectionName = config.qdrant.collection;
  }

  async initialize(): Promise<void> {
    try {
      await this.healthCheck();
      logger.info('Connected to Qdrant');

      await this.createCollection();
      
      await this.initializeProductData();
      
      logger.info(`Qdrant collection ready: ${this.collectionName}`);
    } catch (error) {
      logger.error('Failed to initialize Qdrant:', error);
      throw error;
    }
  }

  private async healthCheck(): Promise<void> {
    try {
      const response = await axios.get(`${this.baseUrl}`);
      if (response.status !== 200) {
        throw new Error('Qdrant health check failed');
      }
    } catch (error) {
      throw new Error(`Cannot connect to Qdrant: ${error}`);
    }
  }

  private async createCollection(): Promise<void> {
    try {
      const response = await axios.get(`${this.baseUrl}/collections/${this.collectionName}`);
      logger.info(`Collection ${this.collectionName} already exists`);
    } catch (error) {
      if ((error as any).response?.status === 404) {
        await axios.put(`${this.baseUrl}/collections/${this.collectionName}`, {
          vectors: {
            size: 384,
            distance: 'Cosine'
          }
        });
        logger.info(`Created collection: ${this.collectionName}`);
      } else {
        throw error;
      }
    }
  }

  private async initializeProductData(): Promise<void> {
    try {
      const response = await axios.post(`${this.baseUrl}/collections/${this.collectionName}/points/count`, {});
      
      if (response.data.result.count === 0) {
        const sampleData: ProductData[] = [
          {
            id: 'product-1',
            title: 'AI-Powered Email Management',
            content: 'Our AI-powered email management system helps you automatically categorize, prioritize, and respond to emails. Features include real-time sync, intelligent categorization, and suggested replies.',
            category: 'product'
          },
          {
            id: 'product-2',
            title: 'Meeting Scheduling',
            content: 'Schedule meetings directly from your email. Our system integrates with popular calendar applications and provides smart scheduling suggestions based on availability.',
            category: 'feature'
          },
          {
            id: 'product-3',
            title: 'Pricing Information',
            content: 'Our pricing starts at $29/month for the basic plan, $59/month for the professional plan, and $99/month for the enterprise plan. All plans include 30-day free trial.',
            category: 'pricing'
          },
          {
            id: 'product-4',
            title: 'Demo Meeting Link',
            content: 'Book a demo meeting with our team: https://calendly.com/ourcompany/demo. Available slots: Monday-Friday, 9 AM - 6 PM EST.',
            category: 'demo'
          },
          {
            id: 'product-5',
            title: 'Support and Contact',
            content: 'For technical support, email us at support@ourcompany.com or call +1-555-0123. Our support team is available Monday-Friday, 8 AM - 8 PM EST.',
            category: 'support'
          },
          {
            id: 'product-6',
            title: 'Integration Capabilities',
            content: 'We integrate with Gmail, Outlook, Slack, Salesforce, HubSpot, and 50+ other popular business tools. Setup takes less than 5 minutes.',
            category: 'integration'
          }
        ];

        for (const data of sampleData) {
          await this.addProductData(data);
        }
        
        logger.info('Initialized product data in Qdrant');
      }
    } catch (error) {
      logger.error('Failed to initialize product data:', error);
      throw error;
    }
  }

  async addProductData(data: ProductData): Promise<void> {
    try {
      const embedding = await geminiService.generateEmbedding(`${data.title} ${data.content}`);
      
      const payload = {
        points: [
          {
            id: data.id,
            vector: embedding,
            payload: {
              title: data.title,
              content: data.content,
              category: data.category
            }
          }
        ]
      };

      await axios.put(`${this.baseUrl}/collections/${this.collectionName}/points`, payload);
      logger.debug(`Added product data: ${data.title}`);
    } catch (error) {
      logger.error(`Failed to add product data ${data.id}:`, error);
      throw error;
    }
  }

  async searchSimilarContent(query: string, limit: number = 3): Promise<ProductData[]> {
    try {
      const queryEmbedding = await geminiService.generateEmbedding(query);
      
      const payload = {
        vector: queryEmbedding,
        limit,
        with_payload: true
      };

      const response = await axios.post(
        `${this.baseUrl}/collections/${this.collectionName}/points/search`,
        payload
      );

      const results = response.data.result.map((item: any) => ({
        id: item.id,
        title: item.payload.title,
        content: item.payload.content,
        category: item.payload.category,
        score: item.score
      }));

      logger.debug(`Found ${results.length} similar content items for query`);
      return results;
    } catch (error) {
      logger.error('Failed to search similar content:', error);
      throw error;
    }
  }

  async getCollectionInfo(): Promise<any> {
    try {
      const response = await axios.get(`${this.baseUrl}/collections/${this.collectionName}`);
      return response.data.result;
    } catch (error) {
      logger.error('Failed to get collection info:', error);
      throw error;
    }
  }

  async getCollectionCount(): Promise<number> {
    try {
      const response = await axios.post(`${this.baseUrl}/collections/${this.collectionName}/points/count`, {});
      return response.data.result.count;
    } catch (error) {
      logger.error('Failed to get collection count:', error);
      return 0;
    }
  }

  async deleteCollection(): Promise<void> {
    try {
      await axios.delete(`${this.baseUrl}/collections/${this.collectionName}`);
      logger.info(`Deleted collection: ${this.collectionName}`);
    } catch (error) {
      logger.error('Failed to delete collection:', error);
      throw error;
    }
  }
}

export const qdrantService = new QdrantService();
