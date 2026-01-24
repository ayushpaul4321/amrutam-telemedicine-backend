#!/bin/bash

# Amrutam Telemedicine Platform - Kubernetes Deployment Script
# This script deploys the entire platform to a Kubernetes cluster with Istio service mesh

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    print_error "kubectl is not installed or not in PATH"
    exit 1
fi

# Check if istioctl is available
if ! command -v istioctl &> /dev/null; then
    print_warning "istioctl is not installed. Istio service mesh features will be skipped."
    SKIP_ISTIO=true
else
    SKIP_ISTIO=false
fi

# Check if cluster is accessible
if ! kubectl cluster-info &> /dev/null; then
    print_error "Cannot connect to Kubernetes cluster"
    exit 1
fi

print_status "Starting deployment of Amrutam Telemedicine Platform..."

# Create namespace
print_status "Creating namespace..."
kubectl apply -f namespace.yaml

# Apply RBAC
print_status "Applying RBAC configuration..."
kubectl apply -f rbac.yaml

# Apply ConfigMaps and Secrets
print_status "Applying configuration..."
kubectl apply -f configmap.yaml
kubectl apply -f secrets.yaml

# Deploy databases
print_status "Deploying PostgreSQL..."
kubectl apply -f postgres.yaml

print_status "Deploying Redis..."
kubectl apply -f redis.yaml

# Wait for databases to be ready
print_status "Waiting for databases to be ready..."
kubectl wait --for=condition=ready pod -l app=postgres -n amrutam-telemedicine --timeout=300s
kubectl wait --for=condition=ready pod -l app=redis -n amrutam-telemedicine --timeout=300s

# Deploy services
print_status "Deploying Auth Service..."
kubectl apply -f auth-service.yaml

print_status "Deploying User Service..."
kubectl apply -f user-service.yaml

print_status "Deploying Booking Service..."
kubectl apply -f booking-service.yaml

print_status "Deploying Consultation Service..."
kubectl apply -f consultation-service.yaml

print_status "Deploying Audit Service..."
kubectl apply -f audit-service.yaml

print_status "Deploying Notification Service..."
kubectl apply -f notification-service.yaml

print_status "Deploying API Gateway..."
kubectl apply -f gateway.yaml

# Apply HPA and PDB
print_status "Applying Horizontal Pod Autoscalers..."
kubectl apply -f hpa.yaml

print_status "Applying Pod Disruption Budgets..."
kubectl apply -f pdb.yaml

# Apply Network Policies
print_status "Applying Network Policies..."
kubectl apply -f network-policies.yaml

# Deploy Istio configuration if available
if [ "$SKIP_ISTIO" = false ]; then
    print_status "Applying Istio service mesh configuration..."
    kubectl apply -f istio/gateway.yaml
    kubectl apply -f istio/destination-rules.yaml
    kubectl apply -f istio/security-policies.yaml
    kubectl apply -f istio/telemetry.yaml
else
    print_warning "Skipping Istio configuration"
fi

# Wait for services to be ready
print_status "Waiting for services to be ready..."
kubectl wait --for=condition=ready pod -l app=auth-service -n amrutam-telemedicine --timeout=300s
kubectl wait --for=condition=ready pod -l app=user-service -n amrutam-telemedicine --timeout=300s
kubectl wait --for=condition=ready pod -l app=booking-service -n amrutam-telemedicine --timeout=300s
kubectl wait --for=condition=ready pod -l app=consultation-service -n amrutam-telemedicine --timeout=300s
kubectl wait --for=condition=ready pod -l app=audit-service -n amrutam-telemedicine --timeout=300s
kubectl wait --for=condition=ready pod -l app=notification-service -n amrutam-telemedicine --timeout=300s
kubectl wait --for=condition=ready pod -l app=gateway -n amrutam-telemedicine --timeout=300s

print_status "Deployment completed successfully!"

# Display service information
print_status "Service endpoints:"
kubectl get services -n amrutam-telemedicine

print_status "Pod status:"
kubectl get pods -n amrutam-telemedicine

if [ "$SKIP_ISTIO" = false ]; then
    print_status "Istio Gateway status:"
    kubectl get gateway -n amrutam-telemedicine
fi

print_status "Deployment summary:"
echo "- Namespace: amrutam-telemedicine"
echo "- Services: 6 microservices + API Gateway"
echo "- Databases: PostgreSQL + Redis"
echo "- Security: Network policies, RBAC, Service accounts"
echo "- Scaling: HPA configured for all services"
echo "- High Availability: PDB configured"
if [ "$SKIP_ISTIO" = false ]; then
    echo "- Service Mesh: Istio with mTLS, telemetry, and security policies"
fi

print_status "To access the API Gateway:"
if [ "$SKIP_ISTIO" = false ]; then
    echo "External IP: $(kubectl get svc istio-ingressgateway -n istio-system -o jsonpath='{.status.loadBalancer.ingress[0].ip}')"
else
    echo "External IP: $(kubectl get svc gateway-service -n amrutam-telemedicine -o jsonpath='{.status.loadBalancer.ingress[0].ip}')"
fi

print_status "Deployment completed!"