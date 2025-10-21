import { Client } from '@elastic/elasticsearch';
import { config } from '../config';
import { EmailDocument, SearchFilters, SearchResult } from '../types';
import { logger } from '../utils/logger';

export class ElasticsearchService {
  private client: Client;
  private indexName: string;

  constructor() {
    this.client = new Client({
      node: config.elasticsearch.url,
    });
    this.indexName = config.elasticsearch.index;
  }

  async initialize(): Promise<void> {
    try {
      await this.client.ping();
      logger.info('Connected to Elasticsearch');

      const indexExists = await this.client.indices.exists({
        index: this.indexName,
      });

      if (!indexExists) {
        await this.createIndex();
        logger.info(`Created Elasticsearch index: ${this.indexName}`);
      } else {
        logger.info(`Elasticsearch index already exists: ${this.indexName}`);
      }
    } catch (error) {
      logger.error('Failed to initialize Elasticsearch:', error);
      throw error;
    }
  }

  private async createIndex(): Promise<void> {
    await this.client.indices.create({
      index: this.indexName,
      body: {
        mappings: {
          properties: {
            id: { type: 'keyword' },
            accountId: { type: 'keyword' },
            folder: { type: 'keyword' },
            subject: { 
              type: 'text',
              analyzer: 'standard',
              fields: {
                keyword: { type: 'keyword' }
              }
            },
            body: { 
              type: 'text',
              analyzer: 'standard'
            },
            from: { 
              type: 'text',
              fields: {
                keyword: { type: 'keyword' }
              }
            },
            to: { type: 'keyword' },
            date: { type: 'date' },
            aiCategory: { type: 'keyword' },
            indexedAt: { type: 'date' },
            messageId: { type: 'keyword' },
            inReplyTo: { type: 'keyword' },
            references: { type: 'keyword' },
            attachments: {
              type: 'nested',
              properties: {
                filename: { type: 'keyword' },
                contentType: { type: 'keyword' },
                size: { type: 'long' },
                contentId: { type: 'keyword' }
              }
            }
          }
        },
        settings: {
          number_of_shards: 1,
          number_of_replicas: 0,
          analysis: {
            analyzer: {
              email_analyzer: {
                type: 'custom',
                tokenizer: 'standard',
                filter: ['lowercase', 'stop', 'snowball']
              }
            }
          }
        }
      }
    });
  }

  async indexEmail(email: EmailDocument): Promise<void> {
    try {
      await this.client.index({
        index: this.indexName,
        id: email.id,
        body: {
          ...email,
          indexedAt: new Date(),
        }
      });
      logger.debug(`Indexed email: ${email.id}`);
    } catch (error) {
      logger.error(`Failed to index email ${email.id}:`, error);
      throw error;
    }
  }

  async updateEmailCategory(emailId: string, category: string): Promise<void> {
    try {
      await this.client.update({
        index: this.indexName,
        id: emailId,
        body: {
          doc: {
            aiCategory: category,
            indexedAt: new Date(),
          }
        }
      });
      logger.debug(`Updated email category: ${emailId} -> ${category}`);
    } catch (error) {
      logger.error(`Failed to update email category ${emailId}:`, error);
      throw error;
    }
  }

  async searchEmails(filters: SearchFilters): Promise<SearchResult> {
    try {
      const page = filters.page || 1;
      const limit = filters.limit || 20;
      const from = (page - 1) * limit;

      const query: any = {
        bool: {
          must: [],
          filter: []
        }
      };

      if (filters.query) {
        query.bool.must.push({
          multi_match: {
            query: filters.query,
            fields: ['subject^2', 'body', 'from'],
            type: 'best_fields',
            fuzziness: 'AUTO'
          }
        });
      }

      if (filters.accountId) {
        query.bool.filter.push({
          term: { accountId: filters.accountId }
        });
      }

      if (filters.folder) {
        query.bool.filter.push({
          term: { folder: filters.folder }
        });
      }

      if (filters.category) {
        query.bool.filter.push({
          term: { aiCategory: filters.category }
        });
      }

      if (filters.from) {
        query.bool.filter.push({
          wildcard: { from: `*${filters.from}*` }
        });
      }

      if (filters.to) {
        query.bool.filter.push({
          term: { to: filters.to }
        });
      }

      if (filters.dateFrom || filters.dateTo) {
        const dateRange: any = {};
        if (filters.dateFrom) dateRange.gte = filters.dateFrom;
        if (filters.dateTo) dateRange.lte = filters.dateTo;
        
        query.bool.filter.push({
          range: { date: dateRange }
        });
      }

      if (!filters.query && query.bool.must.length === 0) {
        query.bool.must.push({ match_all: {} });
      }

      const response = await this.client.search({
        index: this.indexName,
        body: {
          query,
          sort: [{ date: { order: 'desc' } }],
          from,
          size: limit,
          _source: true
        }
      });

      const emails = response.hits.hits.map((hit: any) => ({
        ...hit._source,
        date: new Date(hit._source.date),
        indexedAt: new Date(hit._source.indexedAt)
      }));

      const total = typeof response.hits.total === 'number' ? response.hits.total : response.hits.total?.value || 0;
      const totalPages = Math.ceil(total / limit);

      return {
        emails,
        total,
        page,
        limit,
        totalPages
      };
    } catch (error) {
      logger.error('Failed to search emails:', error);
      throw error;
    }
  }

  async getEmailById(emailId: string): Promise<EmailDocument | null> {
    try {
      const response = await this.client.get({
        index: this.indexName,
        id: emailId
      });

      if (response.found && response._source) {
        const source = response._source as any;
        return {
          ...source,
          date: new Date(source.date),
          indexedAt: new Date(source.indexedAt)
        };
      }
      return null;
    } catch (error: any) {
      if (error.statusCode === 404) {
        return null;
      }
      logger.error(`Failed to get email ${emailId}:`, error);
      throw error;
    }
  }

  async getStats(): Promise<any> {
    try {
      const response = await this.client.count({
        index: this.indexName
      });

      const categoryStats = await this.client.search({
        index: this.indexName,
        body: {
          size: 0,
          aggs: {
            categories: {
              terms: {
                field: 'aiCategory',
                size: 10
              }
            },
            accounts: {
              terms: {
                field: 'accountId',
                size: 10
              }
            },
            folders: {
              terms: {
                field: 'folder',
                size: 10
              }
            }
          }
        }
      });

      const aggs = categoryStats.aggregations as any;
      return {
        totalEmails: response.count,
        categories: aggs?.categories?.buckets || [],
        accounts: aggs?.accounts?.buckets || [],
        folders: aggs?.folders?.buckets || []
      };
    } catch (error) {
      logger.error('Failed to get stats:', error);
      throw error;
    }
  }
}

export const elasticsearchService = new ElasticsearchService();
