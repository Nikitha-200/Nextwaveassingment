#!/bin/bash

# ReachInbox Onebox Startup Script

echo "Starting ReachInbox Onebox..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "Docker is not running. Please start Docker and try again."
    exit 1
fi

# Check if .env file exists
if [ ! -f .env ]; then
    echo ".env file not found. Copying from env.example..."
    cp env.example .env
    echo "Please edit .env file with your configuration before running again."
    exit 1
fi

# Start infrastructure services
echo "Starting infrastructure services (Elasticsearch & Qdrant)..."
docker-compose up -d

# Wait for services to be ready
echo "Waiting for services to be ready..."
sleep 10

# Check if services are running
echo "Checking service health..."
if ! curl -f http://localhost:9200 > /dev/null 2>&1; then
    echo "Elasticsearch is not responding. Check docker-compose logs."
    exit 1
fi

if ! curl -f http://localhost:6333/health > /dev/null 2>&1; then
    echo "Qdrant is not responding. Check docker-compose logs."
    exit 1
fi

echo "Infrastructure services are ready!"

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "Installing dependencies..."
    npm install
fi

# Build the application
echo "Building application..."
npm run build

# Start the application
echo "Starting ReachInbox Onebox server..."
npm start
