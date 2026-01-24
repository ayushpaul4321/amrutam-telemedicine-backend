#!/bin/bash

# Amrutam Telemedicine Platform - Deployment Validation Script
# This script validates the deployment and performs health checks

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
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

print_test() {
    echo -e "${BLUE}[TEST]${NC} $1"
}

# Namespace
NAMESPACE="amrutam-telemedicine"

# Function to check if a resource exists and is ready
check_resource() {
    local resource_type=$1
    local resource_name=$2
    local condition=${3:-""}
    
    if kubectl get $resource_type $resource_name -n $NAMESPACE &> /dev/null; then
        if [ -n "$condition" ]; then
            if kubectl wait --for=condition=$condition $resource_type/$resource_name -n $NAMESPACE --timeout=10s &> /dev/null; then
                echo -e "${GREEN}✓${NC} $resource_type/$resource_name is ready"
                return 0
            else
                echo -e "${RED}✗${NC} $resource_type/$resource_name exists but not ready"
                return 1
            fi
        else
            echo -e "${GREEN}✓${NC} $resource_type/$resource_name exists"
            return 0
        fi
    else
        echo -e "${RED}✗${NC} $resource_type/$resource_name not found"
        return 1
    fi
}

# Function to check service health
check_service_health() {
    local service_name=$1
    local port=$2
    local health_path=${3:-"/health"}
    
    print_test "Checking health of $service_name..."
    
    # Port forward to the service
    kubectl port-forward svc/$service_name $port:$port -n $NAMESPACE &> /dev/null &
    local pf_pid=$!
    
    # Wait a moment for port forward to establish
    sleep 2
    
    # Check health endpoint
    if curl -f -s http://localhost:$port$health_path &> /dev/null; then
        echo -e "${GREEN}✓${NC} $service_name health check passed"
        kill $pf_pid 2>/dev/null || true
        return 0
    else
        echo -e "${RED}✗${NC} $service_name health check failed"
        kill $pf_pid 2>/dev/null || true
        return 1
    fi
}

# Function to check database connectivity
check_database_connectivity() {
    print_test "Checking database connectivity..."
    
    # Get a pod that can connect to the database
    local pod=$(kubectl get pods -l app=auth-service -n $NAMESPACE -o jsonpath='{.items[0].metadata.name}')
    
    if [ -z "$pod" ]; then
        echo -e "${RED}✗${NC} No auth-service pod found for database test"
        return 1
    fi
    
    # Test database connection
    if kubectl exec $pod -n $NAMESPACE -- node -e "
        const { Pool } = require('pg');
        const pool = new Pool({
            host: process.env.DB_HOST,
            port: process.env.DB_PORT,
            database: process.env.DB_NAME,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD
        });
        pool.query('SELECT 1').then(() => {
            console.log('Database connection successful');
            process.exit(0);
        }).catch(err => {
            console.error('Database connection failed:', err.message);
            process.exit(1);
        });
    " &> /dev/null; then
        echo -e "${GREEN}✓${NC} Database connectivity check passed"
        return 0
    else
        echo -e "${RED}✗${NC} Database connectivity check failed"
        return 1
    fi
}

# Function to check Redis connectivity
check_redis_connectivity() {
    print_test "Checking Redis connectivity..."
    
    # Get a pod that can connect to Redis
    local pod=$(kubectl get pods -l app=auth-service -n $NAMESPACE -o jsonpath='{.items[0].metadata.name}')
    
    if [ -z "$pod" ]; then
        echo -e "${RED}✗${NC} No auth-service pod found for Redis test"
        return 1
    fi
    
    # Test Redis connection
    if kubectl exec $pod -n $NAMESPACE -- node -e "
        const redis = require('redis');
        const client = redis.createClient({ url: process.env.REDIS_URL });
        client.connect().then(() => {
            return client.ping();
        }).then(() => {
            console.log('Redis connection successful');
            client.disconnect();
            process.exit(0);
        }).catch(err => {
            console.error('Redis connection failed:', err.message);
            process.exit(1);
        });
    " &> /dev/null; then
        echo -e "${GREEN}✓${NC} Redis connectivity check passed"
        return 0
    else
        echo -e "${RED}✗${NC} Redis connectivity check failed"
        return 1
    fi
}

# Main validation function
main() {
    print_status "Starting deployment validation for Amrutam Telemedicine Platform..."
    
    local failed_checks=0
    
    # Check namespace
    print_test "Checking namespace..."
    if ! check_resource "namespace" $NAMESPACE; then
        ((failed_checks++))
    fi
    
    # Check ConfigMaps and Secrets
    print_test "Checking configuration..."
    if ! check_resource "configmap" "amrutam-config"; then
        ((failed_checks++))
    fi
    if ! check_resource "secret" "amrutam-secrets"; then
        ((failed_checks++))
    fi
    
    # Check databases
    print_test "Checking databases..."
    if ! check_resource "deployment" "postgres" "available"; then
        ((failed_checks++))
    fi
    if ! check_resource "deployment" "redis" "available"; then
        ((failed_checks++))
    fi
    if ! check_resource "service" "postgres-service"; then
        ((failed_checks++))
    fi
    if ! check_resource "service" "redis-service"; then
        ((failed_checks++))
    fi
    
    # Check services
    print_test "Checking microservices..."
    local services=("auth-service" "user-service" "booking-service" "consultation-service" "audit-service" "notification-service" "gateway")
    
    for service in "${services[@]}"; do
        if ! check_resource "deployment" $service "available"; then
            ((failed_checks++))
        fi
        if ! check_resource "service" $service; then
            ((failed_checks++))
        fi
    done
    
    # Check HPA
    print_test "Checking Horizontal Pod Autoscalers..."
    for service in "${services[@]}"; do
        if ! check_resource "hpa" "${service}-hpa"; then
            ((failed_checks++))
        fi
    done
    
    # Check PDB
    print_test "Checking Pod Disruption Budgets..."
    for service in "${services[@]}"; do
        if ! check_resource "pdb" "${service}-pdb"; then
            ((failed_checks++))
        fi
    done
    
    # Check Network Policies
    print_test "Checking Network Policies..."
    if ! check_resource "networkpolicy" "deny-all"; then
        ((failed_checks++))
    fi
    
    # Check Istio resources (if available)
    if kubectl get crd gateways.networking.istio.io &> /dev/null; then
        print_test "Checking Istio resources..."
        if ! check_resource "gateway" "amrutam-gateway"; then
            ((failed_checks++))
        fi
        if ! check_resource "virtualservice" "amrutam-vs"; then
            ((failed_checks++))
        fi
    else
        print_warning "Istio CRDs not found, skipping Istio resource checks"
    fi
    
    # Wait for all pods to be ready
    print_test "Waiting for all pods to be ready..."
    if kubectl wait --for=condition=ready pod --all -n $NAMESPACE --timeout=300s &> /dev/null; then
        echo -e "${GREEN}✓${NC} All pods are ready"
    else
        echo -e "${RED}✗${NC} Some pods are not ready"
        ((failed_checks++))
    fi
    
    # Check database connectivity
    if ! check_database_connectivity; then
        ((failed_checks++))
    fi
    
    # Check Redis connectivity
    if ! check_redis_connectivity; then
        ((failed_checks++))
    fi
    
    # Check service health endpoints
    print_test "Checking service health endpoints..."
    local service_ports=("auth-service:3001" "user-service:3002" "booking-service:3003" "consultation-service:3004" "audit-service:3005" "notification-service:3006")
    
    for service_port in "${service_ports[@]}"; do
        IFS=':' read -r service port <<< "$service_port"
        if ! check_service_health $service $port; then
            ((failed_checks++))
        fi
    done
    
    # Summary
    echo ""
    print_status "Validation Summary:"
    echo "===================="
    
    if [ $failed_checks -eq 0 ]; then
        echo -e "${GREEN}✓ All checks passed! Deployment is healthy.${NC}"
        
        # Display useful information
        echo ""
        print_status "Deployment Information:"
        echo "Namespace: $NAMESPACE"
        echo "Services: $(kubectl get services -n $NAMESPACE --no-headers | wc -l)"
        echo "Pods: $(kubectl get pods -n $NAMESPACE --no-headers | wc -l)"
        echo "Ready Pods: $(kubectl get pods -n $NAMESPACE --no-headers | grep -c Running)"
        
        # Get external IP
        if kubectl get service gateway-service -n $NAMESPACE &> /dev/null; then
            local external_ip=$(kubectl get service gateway-service -n $NAMESPACE -o jsonpath='{.status.loadBalancer.ingress[0].ip}')
            if [ -n "$external_ip" ]; then
                echo "External IP: $external_ip"
            else
                echo "External IP: Pending..."
            fi
        fi
        
        exit 0
    else
        echo -e "${RED}✗ $failed_checks checks failed. Please review the issues above.${NC}"
        
        # Show problematic pods
        echo ""
        print_status "Pod Status:"
        kubectl get pods -n $NAMESPACE
        
        echo ""
        print_status "Recent Events:"
        kubectl get events -n $NAMESPACE --sort-by='.lastTimestamp' | tail -10
        
        exit 1
    fi
}

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    print_error "kubectl is not installed or not in PATH"
    exit 1
fi

# Check if cluster is accessible
if ! kubectl cluster-info &> /dev/null; then
    print_error "Cannot connect to Kubernetes cluster"
    exit 1
fi

# Run main validation
main