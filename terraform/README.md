# Amrutam Telemedicine Platform - Infrastructure as Code

This directory contains Terraform configurations for deploying the Amrutam Telemedicine Platform infrastructure on AWS.

## Overview

The infrastructure is designed as a production-grade, scalable, and secure platform supporting:

- **EKS Cluster**: Kubernetes orchestration for microservices
- **RDS PostgreSQL**: Primary database with high availability
- **ElastiCache Redis**: Caching and session storage
- **S3 Buckets**: Backup storage and static assets
- **Secrets Manager**: Secure credential management
- **CloudWatch**: Comprehensive monitoring and logging
- **KMS**: Encryption key management
- **IAM**: Fine-grained access control

## Architecture

```
┌─────────────────┐    ┌─────────────────┐
│   Internet      │    │   VPN Gateway   │
│   Gateway       │    │   (Optional)    │
└─────────┬───────┘    └─────────┬───────┘
          │                      │
    ┌─────▼─────┐          ┌─────▼─────┐
    │  Public   │          │  Private  │
    │  Subnets  │          │  Subnets  │
    └─────┬─────┘          └─────┬─────┘
          │                      │
    ┌─────▼─────┐          ┌─────▼─────┐
    │    ALB    │          │    EKS    │
    │           │          │  Cluster  │
    └───────────┘          └─────┬─────┘
                                 │
                           ┌─────▼─────┐
                           │ Database  │
                           │  Subnets  │
                           └─────┬─────┘
                                 │
                    ┌────────────┼────────────┐
                    │            │            │
              ┌─────▼─────┐ ┌───▼───┐ ┌─────▼─────┐
              │    RDS    │ │ Redis │ │    S3     │
              │PostgreSQL │ │ Cache │ │ Buckets   │
              └───────────┘ └───────┘ └───────────┘
```

## Directory Structure

```
terraform/
├── main.tf                 # Main Terraform configuration
├── variables.tf            # Input variables
├── outputs.tf              # Output values
├── modules/                # Reusable Terraform modules
│   ├── vpc/               # VPC and networking
│   ├── eks/               # EKS cluster
│   ├── rds/               # PostgreSQL database
│   ├── redis/             # ElastiCache Redis
│   ├── s3/                # S3 buckets
│   ├── kms/               # KMS encryption keys
│   ├── secrets/           # Secrets Manager
│   ├── monitoring/        # CloudWatch monitoring
│   ├── security/          # Security groups
│   └── iam/               # IAM roles and policies
├── environments/          # Environment-specific configurations
│   ├── dev/
│   │   ├── terraform.tfvars
│   │   └── backend.hcl
│   └── prod/
│       ├── terraform.tfvars
│       └── backend.hcl
└── scripts/               # Deployment and utility scripts
    ├── deploy.sh
    ├── setup-backend.sh
    └── validate-deployment.sh
```

## Prerequisites

### Required Tools

- [Terraform](https://www.terraform.io/downloads.html) >= 1.5.0
- [AWS CLI](https://aws.amazon.com/cli/) >= 2.0
- [kubectl](https://kubernetes.io/docs/tasks/tools/) >= 1.28
- [jq](https://stedolan.github.io/jq/) (for JSON processing)

### AWS Permissions

The deployment requires AWS credentials with the following permissions:

- EC2 (VPC, Security Groups, Load Balancers)
- EKS (Cluster management)
- RDS (Database instances)
- ElastiCache (Redis clusters)
- S3 (Bucket management)
- IAM (Role and policy management)
- KMS (Key management)
- Secrets Manager (Secret management)
- CloudWatch (Logging and monitoring)

## Quick Start

### 1. Setup Backend Resources

First, create the S3 bucket and DynamoDB table for Terraform state:

```bash
# For development environment
./scripts/setup-backend.sh dev

# For production environment
./scripts/setup-backend.sh prod
```

### 2. Deploy Infrastructure

```bash
# Development environment
./scripts/deploy.sh dev plan    # Review changes
./scripts/deploy.sh dev apply   # Deploy infrastructure

# Production environment
./scripts/deploy.sh prod plan   # Review changes
./scripts/deploy.sh prod apply  # Deploy infrastructure
```

### 3. Validate Deployment

```bash
# Validate the deployed infrastructure
./scripts/validate-deployment.sh dev
```

### 4. Access the Cluster

```bash
# Update kubeconfig
aws eks update-kubeconfig --region us-west-2 --name amrutam-telemedicine-dev-cluster

# Verify access
kubectl get nodes
```

## Environment Configuration

### Development Environment

- **Purpose**: Development and testing
- **Resources**: Minimal configuration for cost optimization
- **High Availability**: Single AZ deployment
- **Backup Retention**: 7 days

### Production Environment

- **Purpose**: Production workloads
- **Resources**: High-performance instances
- **High Availability**: Multi-AZ deployment
- **Backup Retention**: 90 days
- **Security**: Enhanced security controls

## Security Features

### Encryption

- **At Rest**: All data encrypted using KMS keys
- **In Transit**: TLS encryption for all communications
- **Secrets**: Stored in AWS Secrets Manager with rotation

### Network Security

- **VPC**: Isolated network environment
- **Security Groups**: Least privilege access
- **Network ACLs**: Additional network-level security
- **Private Subnets**: Database and application isolation

### Access Control

- **IAM Roles**: Service-specific permissions
- **RBAC**: Kubernetes role-based access control
- **MFA**: Multi-factor authentication for sensitive operations

## Monitoring and Observability

### CloudWatch Integration

- **Metrics**: Custom and AWS service metrics
- **Logs**: Centralized log aggregation
- **Alarms**: Automated alerting for critical events
- **Dashboards**: Real-time monitoring views

### Alerting

- **SNS Topics**: Email and SMS notifications
- **Critical Alerts**: Immediate notification for system failures
- **Performance Alerts**: Proactive monitoring for degradation

## Backup and Disaster Recovery

### Automated Backups

- **RDS**: Point-in-time recovery with 30-day retention
- **S3**: Cross-region replication for critical data
- **EKS**: Persistent volume snapshots

### Disaster Recovery

- **RPO**: Recovery Point Objective < 15 minutes
- **RTO**: Recovery Time Objective < 1 hour
- **Multi-AZ**: Automatic failover capabilities

## Cost Optimization

### Resource Optimization

- **Spot Instances**: Cost-effective compute for non-critical workloads
- **Auto Scaling**: Dynamic resource allocation
- **Reserved Instances**: Long-term cost savings for predictable workloads

### Monitoring

- **Cost Alerts**: Budget-based notifications
- **Resource Tagging**: Detailed cost allocation
- **Right-sizing**: Regular resource optimization reviews

## Maintenance

### Updates

- **Terraform**: Regular module and provider updates
- **EKS**: Managed cluster updates
- **RDS**: Automated minor version updates

### Security

- **Vulnerability Scanning**: Regular security assessments
- **Patch Management**: Automated security updates
- **Access Reviews**: Periodic permission audits

## Troubleshooting

### Common Issues

1. **Terraform State Lock**
   ```bash
   # Force unlock if needed (use with caution)
   terraform force-unlock <lock-id>
   ```

2. **EKS Access Issues**
   ```bash
   # Update kubeconfig
   aws eks update-kubeconfig --region us-west-2 --name <cluster-name>
   
   # Check IAM permissions
   aws sts get-caller-identity
   ```

3. **RDS Connection Issues**
   ```bash
   # Check security groups
   aws ec2 describe-security-groups --group-ids <sg-id>
   
   # Test connectivity from EKS nodes
   kubectl run -it --rm debug --image=postgres:15 --restart=Never -- psql -h <rds-endpoint>
   ```

### Logs and Debugging

- **Terraform Logs**: Set `TF_LOG=DEBUG` for detailed output
- **AWS CloudTrail**: API call auditing
- **VPC Flow Logs**: Network traffic analysis

## CI/CD Integration

The infrastructure supports automated deployment through GitHub Actions:

- **Pull Requests**: Automatic plan generation and cost estimation
- **Main Branch**: Automatic deployment to production
- **Develop Branch**: Automatic deployment to development

### Required Secrets

Configure the following secrets in your GitHub repository:

- `AWS_ACCESS_KEY_ID_DEV`
- `AWS_SECRET_ACCESS_KEY_DEV`
- `AWS_ACCESS_KEY_ID_PROD`
- `AWS_SECRET_ACCESS_KEY_PROD`
- `SLACK_WEBHOOK_URL` (optional)
- `INFRACOST_API_KEY` (optional)

## Support

### Documentation

- [AWS EKS Documentation](https://docs.aws.amazon.com/eks/)
- [Terraform AWS Provider](https://registry.terraform.io/providers/hashicorp/aws/latest/docs)
- [Kubernetes Documentation](https://kubernetes.io/docs/)

### Getting Help

1. Check the troubleshooting section above
2. Review AWS CloudWatch logs and metrics
3. Consult the main project documentation
4. Contact the platform team for assistance

## Contributing

### Making Changes

1. Create a feature branch
2. Make your changes
3. Test in development environment
4. Submit a pull request
5. Review and merge after approval

### Best Practices

- Use descriptive commit messages
- Test changes in development first
- Follow Terraform best practices
- Update documentation as needed
- Consider security implications

## License

This infrastructure code is part of the Amrutam Telemedicine Platform and is subject to the project's license terms.