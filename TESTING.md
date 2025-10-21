# ReachInbox Onebox Testing Guide

This guide will help you test the ReachInbox Onebox system step by step.

## Quick Start Testing

### 1. Start the System

First, make sure you have Docker running, then start the infrastructure:

```bash
# Start infrastructure services (Elasticsearch & Qdrant)
docker-compose up -d

# Wait for services to be ready (about 30 seconds)
sleep 30

# Start the application
npm start
```

### 2. Run Automated Tests

```bash
# Run the test suite
node test-system.js
```

Choose option 1 to run all tests automatically.

## Manual Testing Steps

### Step 1: Basic Health Check

```bash
curl http://localhost:3000/health
```

**Expected Response:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-20T10:30:00.000Z",
  "version": "1.0.0"
}
```

### Step 2: Test API Endpoints

#### Stats Endpoint
```bash
curl http://localhost:3000/api/stats
```

#### Accounts Endpoint
```bash
curl http://localhost:3000/api/accounts
```

#### Emails Endpoint
```bash
curl http://localhost:3000/api/emails?limit=5
```

#### Search Endpoint
```bash
curl "http://localhost:3000/api/emails/search?q=test&limit=5"
```

### Step 3: Test Web Interface

Open your browser and go to: `http://localhost:3000`

You should see the ReachInbox Onebox interface with:
- Statistics dashboard
- Search and filter options
- Email list (empty initially)

## Configuration Testing

### Test with Real Email Accounts

To test with real email accounts, you need to:

1. **Set up Gmail App Passwords:**
   - Enable 2-Factor Authentication on your Google account
   - Generate an App Password for "Mail"
   - Use this password in your `.env` file

2. **Configure Environment Variables:**
   ```bash
   # Edit .env file
   nano .env
   
   # Add your credentials:
   EMAIL1_USER=your-email@gmail.com
   EMAIL1_PASS=your-app-password
   GEMINI_API_KEY=your-gemini-api-key
   ```

3. **Restart the application:**
   ```bash
   npm start
   ```

### Test IMAP Integration

Once configured with real credentials:

1. **Check IMAP Connection:**
   ```bash
   curl http://localhost:3000/api/accounts/status
   ```

2. **Send a test email** to your configured account

3. **Check if it appears** in the system:
   ```bash
   curl http://localhost:3000/api/emails
   ```

## AI Categorization Testing

### Test with Sample Emails

1. **Create test emails** with different content:
   - Interested: "I'm interested in your product, can we schedule a demo?"
   - Meeting Booked: "Meeting confirmed for tomorrow at 2 PM"
   - Not Interested: "Thanks but we're not interested"
   - Spam: "Buy now! Limited time offer!"
   - Out of Office: "I'm currently out of office until next week"

2. **Check categorization:**
   ```bash
   curl http://localhost:3000/api/emails/search?category=Interested
   ```

### Test Reprocessing

```bash
# Get an email ID first
EMAIL_ID=$(curl -s http://localhost:3000/api/emails | jq -r '.emails[0].id')

# Reprocess the email
curl -X POST "http://localhost:3000/api/emails/$EMAIL_ID/reprocess"
```

## Webhook Testing

### Test Slack Integration

1. **Set up Slack Webhook:**
   - Create a Slack app
   - Add Incoming Webhooks
   - Copy the webhook URL to your `.env` file

2. **Test with interested email:**
   - Send an email that should be categorized as "Interested"
   - Check your Slack channel for notifications

### Test Generic Webhooks

1. **Use webhook.site:**
   - Go to https://webhook.site
   - Copy the unique URL
   - Add it to your `.env` file as `WEBHOOK_SITE_URL`

2. **Test webhook triggers:**
   - Send test emails
   - Check webhook.site for incoming requests

## RAG System Testing

### Test Suggested Replies

1. **Get an email ID:**
   ```bash
   EMAIL_ID=$(curl -s http://localhost:3000/api/emails | jq -r '.emails[0].id')
   ```

2. **Generate suggested reply:**
   ```bash
   curl -X POST "http://localhost:3000/api/emails/$EMAIL_ID/suggest-reply"
   ```

3. **Check the response** for:
   - Generated reply text
   - Confidence score
   - Context used

## Troubleshooting

### Common Issues

1. **Docker not running:**
   ```bash
   # Start Docker Desktop
   # Then run:
   docker-compose up -d
   ```

2. **Port conflicts:**
   ```bash
   # Check if ports are in use:
   lsof -i :3000
   lsof -i :9200
   lsof -i :6333
   ```

3. **Elasticsearch not ready:**
   ```bash
   # Check Elasticsearch health:
   curl http://localhost:9200/_cluster/health
   ```

4. **Qdrant not ready:**
   ```bash
   # Check Qdrant health:
   curl http://localhost:6333/health
   ```

### Debug Mode

Enable debug logging:
```bash
# Edit .env file
LOG_LEVEL=debug

# Restart application
npm start
```

### Check Logs

```bash
# Application logs
tail -f logs/combined.log

# Error logs
tail -f logs/error.log

# Docker logs
docker-compose logs elasticsearch
docker-compose logs qdrant
```

## Performance Testing

### Load Testing

```bash
# Install artillery for load testing
npm install -g artillery

# Create a simple load test
cat > load-test.yml << EOF
config:
  target: 'http://localhost:3000'
  phases:
    - duration: 60
      arrivalRate: 10
scenarios:
  - name: "API Test"
    requests:
      - get:
          url: "/api/emails"
      - get:
          url: "/api/stats"
EOF

# Run load test
artillery run load-test.yml
```

## Test Checklist

- [ ] Infrastructure services running (Elasticsearch, Qdrant)
- [ ] Application starts without errors
- [ ] Health check endpoint responds
- [ ] All API endpoints accessible
- [ ] Web interface loads correctly
- [ ] IMAP connection works (if configured)
- [ ] Email categorization works
- [ ] Search functionality works
- [ ] Webhook notifications work
- [ ] RAG reply suggestions work
- [ ] Error handling works correctly

## Demo Scenarios

### Scenario 1: New Email Processing
1. Send an email to your configured account
2. Check that it appears in the system within seconds
3. Verify it gets categorized automatically
4. Check webhook notifications (if configured)

### Scenario 2: Search and Filter
1. Use the web interface to search for emails
2. Test different filters (account, folder, category)
3. Verify pagination works
4. Test sorting by date

### Scenario 3: AI-Powered Features
1. Find an "Interested" email
2. Generate a suggested reply
3. Verify the reply is contextually relevant
4. Check confidence scoring

### Scenario 4: System Monitoring
1. Check system statistics
2. Monitor health endpoints
3. Review application logs
4. Test error scenarios

## Test Results Template

```
Test Date: ___________
Tester: ___________

Infrastructure:
- [ ] Docker services running
- [ ] Elasticsearch accessible
- [ ] Qdrant accessible

API Endpoints:
- [ ] Health check
- [ ] Stats endpoint
- [ ] Accounts endpoint
- [ ] Emails endpoint
- [ ] Search endpoint

Features:
- [ ] Email synchronization
- [ ] AI categorization
- [ ] Webhook notifications
- [ ] RAG reply suggestions
- [ ] Web interface

Performance:
- [ ] Response times acceptable
- [ ] No memory leaks
- [ ] Error handling works

Notes:
_________________________________
_________________________________
_________________________________
```

This testing guide should help you thoroughly test the ReachInbox Onebox system!