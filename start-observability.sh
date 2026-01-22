#!/bin/bash

echo "🚀 Starting Amrutam Telemedicine Platform with Observability..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker first."
    exit 1
fi

# Start monitoring stack first
echo "📊 Starting monitoring stack..."
docker-compose -f docker/docker-compose.yml up -d prometheus grafana alertmanager jaeger node-exporter postgres-exporter redis-exporter

# Wait for monitoring stack to be ready
echo "⏳ Waiting for monitoring stack to be ready..."
sleep 10

# Start core infrastructure
echo "🗄️  Starting core infrastructure..."
docker-compose -f docker/docker-compose.yml up -d postgres redis

# Wait for databases to be ready
echo "⏳ Waiting for databases to be ready..."
sleep 15

# Start services
echo "🚀 Starting microservices..."
docker-compose -f docker/docker-compose.yml up -d auth-service user-service booking-service consultation-service audit-service notification-service

echo "✅ All services started successfully!"
echo ""
echo "🔗 Access URLs:"
echo "   Grafana:     http://localhost:3000 (admin/admin)"
echo "   Prometheus:  http://localhost:9090"
echo "   Jaeger:      http://localhost:16686"
echo "   AlertManager: http://localhost:9093"
echo ""
echo "🏥 Service URLs:"
echo "   Auth Service:         http://localhost:3001"
echo "   User Service:         http://localhost:3002"
echo "   Booking Service:      http://localhost:3003"
echo "   Consultation Service: http://localhost:3004"
echo "   Audit Service:        http://localhost:3005"
echo "   Notification Service: http://localhost:3006"
echo ""
echo "📊 Health Checks:"
echo "   curl http://localhost:3001/health"
echo "   curl http://localhost:3002/health"
echo "   curl http://localhost:3003/health"
echo "   curl http://localhost:3004/health"
echo "   curl http://localhost:3005/health"
echo "   curl http://localhost:3006/health"
echo ""
echo "📈 Metrics:"
echo "   curl http://localhost:3001/metrics"
echo "   curl http://localhost:3002/metrics"
echo "   curl http://localhost:3003/metrics"
echo "   curl http://localhost:3004/metrics"
echo "   curl http://localhost:3005/metrics"
echo "   curl http://localhost:3006/metrics"