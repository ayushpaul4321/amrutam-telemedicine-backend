# Amrutam Telemedicine Platform - Docker & Kubernetes Deployment

This directory contains Docker containerization and Kubernetes orchestration configurations for the Amrutam Telemedicine Platform.

## Overview

The platform is deployed as a microservices architecture with the following components:

- **API Gateway**: Entry point with authentication, rate limiting, and routing
- **Auth Service**: Authentication and authorization
- **User Service**: User and doctor profile management
- **Booking Service**: Consultation booking and availability management
- **Consultation Service**: Consultation lifecycle and prescriptions
- **Audit Service**: Compliance logging and audit trails
- **Notification Service**: Email and notification handling
- **PostgreSQL**: Primary database
- **Redis**: Caching and session storage

## Docker Configuration

### Dockerfiles

All services use multi-stage builds with the following features:

- **Security**: Non-root user execution
- **Optimization**: Multi-stage builds to reduce image size
- **Health Checks**: Built-in health check endpoints
- **Logging**: Structured logging with correlation IDs

### Building Images

```bash
# Build all service images
docker build -f services/auth/Dockerfile -t amrutam/auth-service:latest .
docker build -f services/user/Dockerfile -t amrutam/user-service:latest .
docker build -f services/booking/Dockerfile -t amrutam/booking-service:latest .
docker build -f services/consultation/Dockerfile -t amrutam/consultation-service:latest .
docker build -f services/audit/Dockerfile -t amrutam/audit-service:latest .
docker build -f services/notification/Dockerfile -t amrutam/notification-service:latest .
docker build -f services/gateway/Dockerfile -t amrutam/gateway:latest .
```

### Local Development with Docker Compose

```bash
# Start all services for local development
cd docker
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

## Kubernetes Deployment

### Prerequisites

1. **Kubernetes Cluster**: v1.24+ with the following features:
   - LoadBalancer support
   - Persistent Volume support
   - Network Policy support (Calico/Cilium recommended)

2. **Istio Service Mesh** (optional but recommended):
   ```bash
   istioctl install --set values.defaultRevision=default
   kubectl label namespace amrutam-telemedicine istio-injection=enabled
   ```

3. **Cert-Manager** (for TLS certificates):
   ```bash
   kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.13.0/cert-manager.yaml
   ```

### Deployment Steps

1. **Quick Deployment**:
   ```bash
   # Make deployment script executable (Linux/Mac)
   chmod +x deploy.sh
   
   # Run deployment
   ./deploy.sh
   ```

2. **Manual Deployment**:
   ```bash
   # Create namespace and RBAC
   kubectl apply -f namespace.yaml
   kubectl apply -f rbac.yaml
   
   # Apply configuration
   kubectl apply -f configmap.yaml
   kubectl apply -f secrets.yaml
   
   # Deploy databases
   kubectl apply -f postgres.yaml
   kubectl apply -f redis.yaml
   
   # Deploy services
   kubectl apply -f auth-service.yaml
   kubectl apply -f user-service.yaml
   kubectl apply -f booking-service.yaml
   kubectl apply -f consultation-service.yaml
   kubectl apply -f audit-service.yaml
   kubectl apply -f notification-service.yaml
   kubectl apply -f gateway.yaml
   
   # Apply scaling and availability
   kubectl apply -f hpa.yaml
   kubectl apply -f pdb.yaml
   
   # Apply security policies
   kubectl apply -f network-policies.yaml
   
   # Apply Istio configuration (if using Istio)
   kubectl apply -f istio/
   ```

### Configuration

#### Secrets Management

Update `secrets.yaml` with production values:

```bash
# Generate base64 encoded secrets
echo -n "your-production-password" | base64
echo -n "your-jwt-secret" | base64
echo -n "your-encryption-key" | base64
```

#### Environment Configuration

Update `configmap.yaml` with environment-specific values:

- Database connection strings
- External service URLs
- SMTP configuration
- Monitoring endpoints

### Istio Service Mesh

The platform includes comprehensive Istio configuration:

#### Security Features

- **mTLS**: Automatic mutual TLS between services
- **Authorization Policies**: Fine-grained access control
- **Network Policies**: Additional network-level security

#### Traffic Management

- **Gateway**: External traffic ingress
- **Virtual Services**: Request routing and load balancing
- **Destination Rules**: Circuit breakers and connection pooling

#### Observability

- **Metrics**: Prometheus metrics collection
- **Tracing**: Jaeger distributed tracing
- **Logging**: Structured access logs

### Monitoring and Observability

#### Metrics Collection

Services expose Prometheus metrics on port 9464:

- Request rate, latency, and error rate
- Business metrics (bookings, consultations)
- Infrastructure metrics (CPU, memory, connections)

#### Health Checks

All services implement health check endpoints:

- **Liveness Probe**: `/health` - Service is running
- **Readiness Probe**: `/health` - Service is ready to accept traffic

#### Logging

Structured JSON logging with:

- Correlation IDs for request tracing
- User context and security events
- Performance metrics and errors

### Scaling and High Availability

#### Horizontal Pod Autoscaler (HPA)

Services automatically scale based on:

- CPU utilization (70% threshold)
- Memory utilization (80% threshold)
- Custom metrics (requests per second)

#### Pod Disruption Budgets (PDB)

Ensures minimum availability during:

- Node maintenance
- Cluster upgrades
- Pod evictions

#### Resource Limits

Each service has defined:

- **Requests**: Guaranteed resources
- **Limits**: Maximum resource usage
- **Quality of Service**: Guaranteed QoS class

### Security

#### Network Security

- **Network Policies**: Deny-all default with explicit allow rules
- **Service Mesh**: mTLS encryption for all inter-service communication
- **Ingress**: TLS termination with valid certificates

#### Container Security

- **Non-root Users**: All containers run as non-root
- **Read-only Filesystems**: Immutable container filesystems
- **Security Contexts**: Restricted security contexts

#### Secrets Management

- **Kubernetes Secrets**: Encrypted at rest
- **Service Accounts**: Minimal RBAC permissions
- **External Secrets**: Integration with external secret managers

### Troubleshooting

#### Common Issues

1. **Pod Startup Issues**:
   ```bash
   kubectl describe pod <pod-name> -n amrutam-telemedicine
   kubectl logs <pod-name> -n amrutam-telemedicine
   ```

2. **Service Discovery Issues**:
   ```bash
   kubectl get endpoints -n amrutam-telemedicine
   kubectl get services -n amrutam-telemedicine
   ```

3. **Database Connection Issues**:
   ```bash
   kubectl exec -it <pod-name> -n amrutam-telemedicine -- /bin/sh
   # Test database connectivity from within pod
   ```

4. **Istio Issues**:
   ```bash
   istioctl proxy-status
   istioctl proxy-config cluster <pod-name> -n amrutam-telemedicine
   ```

#### Monitoring Commands

```bash
# Check pod status
kubectl get pods -n amrutam-telemedicine -w

# Check service endpoints
kubectl get endpoints -n amrutam-telemedicine

# Check HPA status
kubectl get hpa -n amrutam-telemedicine

# Check network policies
kubectl get networkpolicies -n amrutam-telemedicine

# Check Istio configuration
kubectl get gateway,virtualservice,destinationrule -n amrutam-telemedicine
```

### Production Considerations

#### Performance Tuning

1. **Database Optimization**:
   - Connection pooling configuration
   - Query optimization and indexing
   - Read replicas for scaling

2. **Caching Strategy**:
   - Redis cluster for high availability
   - Cache warming and invalidation
   - CDN for static assets

3. **Resource Allocation**:
   - Node affinity and anti-affinity
   - Resource quotas and limits
   - Storage class optimization

#### Security Hardening

1. **Image Security**:
   - Regular vulnerability scanning
   - Minimal base images
   - Image signing and verification

2. **Runtime Security**:
   - Pod Security Standards
   - Runtime security monitoring
   - Network segmentation

3. **Compliance**:
   - HIPAA compliance measures
   - Audit logging and retention
   - Data encryption at rest and in transit

#### Disaster Recovery

1. **Backup Strategy**:
   - Database backups with point-in-time recovery
   - Configuration backup
   - Persistent volume snapshots

2. **Multi-Region Deployment**:
   - Cross-region replication
   - Failover procedures
   - Data synchronization

3. **Recovery Testing**:
   - Regular disaster recovery drills
   - Automated recovery procedures
   - RTO/RPO compliance validation

## Support

For deployment issues or questions:

1. Check the troubleshooting section above
2. Review service logs and metrics
3. Consult the main project documentation
4. Contact the platform team for assistance