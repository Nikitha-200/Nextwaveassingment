# ReachInbox Onebox - Real-Time AI Email Management System

A comprehensive email management system that provides real-time IMAP synchronization, AI-powered categorization, intelligent search, and RAG-based suggested replies.

## Features

### Core Functionality
- **Real-Time Email Sync**: IMAP IDLE implementation for instant email synchronization
- **AI Categorization**: Gemini API-powered email classification into 5 categories
- **Full-Text Search**: Elasticsearch-powered search with advanced filtering
- **RAG System**: Vector database integration for context-aware reply suggestions
- **Webhook Integration**: Slack notifications and external automation triggers
- **Modern Web UI**: Clean, responsive interface for email management

### Email Categories
- **Interested** - Genuine interest in products/services
- **Meeting Booked** - Confirmed meetings or appointments
- **Not Interested** - Explicit declines or rejections
- **Spam** - Unsolicited commercial content
- **Out of Office** - Automated vacation/away messages
- **Uncategorized** - Default category for new emails

## Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   IMAP Service  │───▶│  Email Processor │───▶│ Elasticsearch   │
│  (Real-time)    │    │   (Orchestrator) │    │   (Search)      │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                │
                                ▼
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Gemini AI     │◀───│  Email Processor │───▶│     Qdrant      │
│ (Categorization)│    │   (Orchestrator) │    │ (Vector Store)  │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌──────────────────┐
                       │  Webhook Service │
                       │ (Slack + Custom) │
                       └──────────────────┘
```

## Prerequisites

- Node.js 18+ and npm
- Docker and Docker Compose
- Gmail App Password (for IMAP access)
- Gemini API Key
- Slack Webhook URL (optional)
- Webhook.site URL (optional)

## Installation & Setup

### 1. Clone and Install Dependencies

```bash
git clone <repository-url>
cd nextwave
npm install
```

### 2. Environment Configuration

Copy the example environment file and configure your settings:

```bash
cp env.example .env
```

Edit `.env` with your configuration:

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# IMAP Configuration
IMAP_HOST=imap.gmail.com
IMAP_PORT=993
IMAP_SECURE=true

# Test Account 1 (Required)
EMAIL1_USER=your-email@gmail.com
EMAIL1_PASS=your-app-password

# Test Account 2 (Optional)
EMAIL2_USER=your-second-email@gmail.com
EMAIL2_PASS=your-second-app-password

# Elasticsearch Configuration
ELASTICSEARCH_URL=http://localhost:9200
ELASTICSEARCH_INDEX=emails

# Gemini API Configuration
GEMINI_API_KEY=your-gemini-api-key

# Webhook Configuration
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK
WEBHOOK_SITE_URL=https://webhook.site/your-unique-url

# Qdrant Configuration
QDRANT_URL=http://localhost:6333
QDRANT_COLLECTION=product_data

# Logging
LOG_LEVEL=info
```

### 3. Start Infrastructure Services

Start Elasticsearch and Qdrant using Docker Compose:

```bash
docker-compose up -d
```

Wait for services to be ready (check with `docker-compose ps`).

### 4. Build and Start the Application

```bash
# Build TypeScript
npm run build

# Start the application
npm start

# Or run in development mode
npm run dev
```

The application will be available at `http://localhost:3000`.

## Gmail Setup

To use Gmail with IMAP:

1. Enable 2-Factor Authentication on your Google account
2. Generate an App Password:
   - Go to Google Account settings
   - Security → 2-Step Verification → App passwords
   - Generate a password for "Mail"
3. Use this app password in your `.env` file (not your regular password)

## API Endpoints

### Email Management
- `GET /api/emails` - List emails with pagination and filters
- `GET /api/emails/search` - Search emails with query
- `GET /api/emails/:id` - Get specific email
- `POST /api/emails/:id/reprocess` - Reprocess email categorization
- `POST /api/emails/:id/suggest-reply` - Generate AI suggested reply
- `POST /api/emails/bulk-reprocess` - Bulk reprocess multiple emails

### Account Management
- `GET /api/accounts` - List configured IMAP accounts
- `GET /api/accounts/status` - Get connection status

### System Information
- `GET /api/stats` - System statistics and metrics
- `GET /api/stats/health` - Health check endpoint
- `GET /health` - Basic health check

## Usage Examples

### Search Emails
```bash
# Search for emails containing "meeting"
curl "http://localhost:3000/api/emails/search?q=meeting"

# Filter by category and account
curl "http://localhost:3000/api/emails/search?category=Interested&account=account1"

# Paginated results
curl "http://localhost:3000/api/emails?page=2&limit=10"
```

### Generate Suggested Reply
```bash
curl -X POST "http://localhost:3000/api/emails/email-id/suggest-reply"
```

### Reprocess Email Categorization
```bash
curl -X POST "http://localhost:3000/api/emails/email-id/reprocess"
```

## Web Interface

Access the web interface at `http://localhost:3000` to:

- View real-time email statistics
- Search and filter emails
- See AI categorization results
- Generate suggested replies for interested leads
- Monitor system health

## AI Categorization

The system uses Google's Gemini API to automatically categorize emails:

1. **System Prompt**: Defines the classification task and categories
2. **Email Analysis**: Processes subject, sender, and body content
3. **Category Assignment**: Returns one of 5 predefined categories
4. **Confidence Scoring**: Provides reliability metrics
5. **Webhook Triggers**: Automatically notifies for "Interested" leads

## RAG System (Retrieval-Augmented Generation)

The RAG pipeline for suggested replies:

1. **Query Processing**: Converts email content to vector embedding
2. **Context Retrieval**: Searches Qdrant for relevant product information
3. **Prompt Assembly**: Combines context with original email
4. **Reply Generation**: Uses Gemini to create contextual responses
5. **Quality Scoring**: Provides confidence metrics

## Monitoring & Logging

- **Structured Logging**: Winston-based logging with multiple levels
- **Health Checks**: Comprehensive system health monitoring
- **Error Tracking**: Detailed error logging and recovery
- **Performance Metrics**: Request timing and system statistics

## Webhook Integration

### Slack Notifications
When an email is categorized as "Interested":
- Sends formatted notification to Slack channel
- Includes email details and metadata
- Provides quick access to lead information

### Generic Webhooks
- Triggers external automation systems
- Sends structured JSON payloads
- Supports multiple webhook endpoints

## Development

### Project Structure
```
src/
├── config/          # Configuration management
├── services/        # Core business logic
│   ├── elasticsearch.ts
│   ├── imap.ts
│   ├── gemini.ts
│   ├── qdrant.ts
│   ├── webhook.ts
│   └── emailProcessor.ts
├── routes/          # API endpoints
├── types/           # TypeScript definitions
├── utils/           # Utility functions
└── app.ts           # Express application setup
```

### Available Scripts
```bash
npm run build        # Compile TypeScript
npm start           # Start production server
npm run dev         # Start development server
npm run watch       # Start with file watching
npm test            # Run tests
```

## Docker Deployment

### Production Dockerfile
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist/ ./dist/
EXPOSE 3000
CMD ["npm", "start"]
```

### Docker Compose for Production
```yaml
version: '3.8'
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
    depends_on:
      - elasticsearch
      - qdrant
  
  elasticsearch:
    image: docker.elastic.co/elasticsearch/elasticsearch:7.17.1
    environment:
      - discovery.type=single-node
      - xpack.security.enabled=false
    volumes:
      - esdata:/usr/share/elasticsearch/data
  
  qdrant:
    image: qdrant/qdrant
    volumes:
      - qdrant_storage:/qdrant/storage

volumes:
  esdata:
  qdrant_storage:
```

## Security Considerations

- **Environment Variables**: Never commit sensitive credentials
- **IMAP Security**: Use app passwords, not account passwords
- **API Keys**: Rotate Gemini API keys regularly
- **Network Security**: Use HTTPS in production
- **Input Validation**: All user inputs are sanitized
- **Rate Limiting**: Implement rate limiting for production use

## Troubleshooting

### Common Issues

1. **IMAP Connection Failed**
   - Verify app password is correct
   - Check IMAP settings in Gmail
   - Ensure 2FA is enabled

2. **Elasticsearch Connection Error**
   - Wait for Docker container to fully start
   - Check `docker-compose logs elasticsearch`
   - Verify port 9200 is available

3. **Gemini API Errors**
   - Verify API key is valid
   - Check API quota limits
   - Ensure proper billing setup

4. **Qdrant Connection Issues**
   - Check `docker-compose logs qdrant`
   - Verify port 6333 is available
   - Restart Qdrant container if needed

### Debug Mode
Set `LOG_LEVEL=debug` in your `.env` file for detailed logging.

## License

MIT License - see LICENSE file for details.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## Support

For issues and questions:
- Check the troubleshooting section
- Review application logs
- Create an issue in the repository

---

**Built for the ReachInbox assignment**
