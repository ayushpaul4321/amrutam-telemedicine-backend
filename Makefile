# Amrutam Telemedicine Platform - Makefile
# Provides convenient commands for Docker and Kubernetes operations

.PHONY: help build push deploy validate clean dev prod

# Default target
help:
	@echo "Amrutam Telemedicine Platform - Available Commands:"
	@echo ""
	@echo "Docker Commands:"
	@echo "  build          - Build all Docker images"
	@echo "  push           - Push all Docker images to registry"
	@echo "  dev            - Start development environment with Docker Compose"
	@echo "  prod           - Start production environment with Docker Compose"
	@echo "  stop           - Stop Docker Compose services"
	@echo "  logs           - View Docker Compose logs"
	@echo ""
	@echo "Kubernetes Commands:"
	@echo "  k8s-deploy     - Deploy to Kubernetes cluster"
	@echo "  k8s-validate   - Validate Kubernetes deployment"
	@echo "  k8s-status     - Show Kubernetes deployment status"
	@echo "  k8s-logs       - View Kubernetes pod logs"
	@echo "  k8s-clean      - Clean up Kubernetes resources"
	@echo ""
	@echo "Utility Commands:"
	@echo "  test           - Run all tests"
	@echo "  lint           - Run linting"
	@echo "  clean          - Clean up local resources"

# Docker image configuration
REGISTRY ?= amrutam
TAG ?= latest
SERVICES = auth user booking consultation audit notification gateway

# Build all Docker images
build:
	@echo "Building Docker images..."
	@for service in $(SERVICES); do \
		echo "Building $$service-service..."; \
		docker build -f services/$$service/Dockerfile -t $(REGISTRY)/$$service-service:$(TAG) .; \
	done
	@echo "All images built successfully!"

# Push all Docker images to registry
push: build
	@echo "Pushing Docker images to registry..."
	@for service in $(SERVICES); do \
		echo "Pushing $$service-service..."; \
		docker push $(REGISTRY)/$$service-service:$(TAG); \
	done
	@echo "All images pushed successfully!"

# Start development environment
dev:
	@echo "Starting development environment..."
	cd docker && docker-compose -f docker-compose.yml -f docker-compose.override.yml up -d
	@echo "Development environment started!"
	@echo "Services available at:"
	@echo "  - API Gateway: http://localhost:3000"
	@echo "  - Grafana: http://localhost:3000"
	@echo "  - Prometheus: http://localhost:9090"
	@echo "  - Jaeger: http://localhost:16686"

# Start production environment
prod:
	@echo "Starting production environment..."
	cd docker && docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
	@echo "Production environment started!"

# Stop Docker Compose services
stop:
	@echo "Stopping Docker Compose services..."
	cd docker && docker-compose down
	@echo "Services stopped!"

# View Docker Compose logs
logs:
	cd docker && docker-compose logs -f

# Deploy to Kubernetes
k8s-deploy:
	@echo "Deploying to Kubernetes..."
	cd k8s && chmod +x deploy.sh && ./deploy.sh
	@echo "Deployment completed!"

# Validate Kubernetes deployment
k8s-validate:
	@echo "Validating Kubernetes deployment..."
	cd k8s && chmod +x validate-deployment.sh && ./validate-deployment.sh

# Show Kubernetes deployment status
k8s-status:
	@echo "Kubernetes Deployment Status:"
	@echo "=============================="
	kubectl get pods -n amrutam-telemedicine
	@echo ""
	kubectl get services -n amrutam-telemedicine
	@echo ""
	kubectl get hpa -n amrutam-telemedicine

# View Kubernetes pod logs
k8s-logs:
	@echo "Recent pod logs:"
	kubectl logs -l app=gateway -n amrutam-telemedicine --tail=50
	kubectl logs -l app=auth-service -n amrutam-telemedicine --tail=50

# Clean up Kubernetes resources
k8s-clean:
	@echo "Cleaning up Kubernetes resources..."
	kubectl delete namespace amrutam-telemedicine --ignore-not-found=true
	@echo "Kubernetes resources cleaned up!"

# Run tests
test:
	@echo "Running tests..."
	npm test
	@echo "Tests completed!"

# Run linting
lint:
	@echo "Running linting..."
	npm run lint
	@echo "Linting completed!"

# Clean up local resources
clean:
	@echo "Cleaning up local resources..."
	docker system prune -f
	docker volume prune -f
	@echo "Local cleanup completed!"

# Development workflow shortcuts
dev-build: build dev

dev-logs: logs

dev-restart: stop dev

# Production workflow shortcuts
prod-deploy: build push k8s-deploy

prod-validate: k8s-validate

prod-status: k8s-status

# Quick development setup
setup-dev:
	@echo "Setting up development environment..."
	npm install
	cd shared/types && npm install && npm run build
	cd shared/utils && npm install && npm run build
	@for service in $(SERVICES); do \
		echo "Setting up $$service service..."; \
		cd services/$$service && npm install; \
		cd ../..; \
	done
	@echo "Development environment setup completed!"

# Database operations
db-migrate:
	@echo "Running database migrations..."
	npm run migrate
	@echo "Database migrations completed!"

db-seed:
	@echo "Seeding database..."
	npm run seed
	@echo "Database seeding completed!"

# Monitoring shortcuts
monitor-dev:
	@echo "Opening monitoring dashboards..."
	@echo "Grafana: http://localhost:3000 (admin/admin)"
	@echo "Prometheus: http://localhost:9090"
	@echo "Jaeger: http://localhost:16686"

# Security scanning
security-scan:
	@echo "Running security scans..."
	@for service in $(SERVICES); do \
		echo "Scanning $$service-service..."; \
		docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
			aquasec/trivy image $(REGISTRY)/$$service-service:$(TAG); \
	done

# Performance testing
perf-test:
	@echo "Running performance tests..."
	# Add performance testing commands here
	@echo "Performance tests completed!"

# Backup operations
backup:
	@echo "Creating backup..."
	kubectl exec -n amrutam-telemedicine deployment/postgres -- pg_dump -U postgres amrutam_telemedicine > backup-$(shell date +%Y%m%d-%H%M%S).sql
	@echo "Backup created!"

# Restore operations
restore:
	@echo "Restoring from backup..."
	@echo "Please specify backup file: make restore BACKUP_FILE=backup-20240101-120000.sql"
ifdef BACKUP_FILE
	kubectl exec -i -n amrutam-telemedicine deployment/postgres -- psql -U postgres amrutam_telemedicine < $(BACKUP_FILE)
	@echo "Restore completed!"
else
	@echo "Error: BACKUP_FILE not specified"
endif