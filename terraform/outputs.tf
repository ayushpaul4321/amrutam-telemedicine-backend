# Amrutam Telemedicine Platform - Terraform Outputs
# This file defines outputs that can be used by other configurations or CI/CD

# VPC Outputs
output "vpc_id" {
  description = "ID of the VPC"
  value       = module.vpc.vpc_id
}

output "vpc_cidr_block" {
  description = "CIDR block of the VPC"
  value       = module.vpc.vpc_cidr_block
}

output "public_subnet_ids" {
  description = "IDs of the public subnets"
  value       = module.vpc.public_subnet_ids
}

output "private_subnet_ids" {
  description = "IDs of the private subnets"
  value       = module.vpc.private_subnet_ids
}

output "database_subnet_ids" {
  description = "IDs of the database subnets"
  value       = module.vpc.database_subnet_ids
}

# EKS Outputs
output "cluster_name" {
  description = "Name of the EKS cluster"
  value       = module.eks.cluster_name
}

output "cluster_endpoint" {
  description = "Endpoint for EKS control plane"
  value       = module.eks.cluster_endpoint
}

output "cluster_security_group_id" {
  description = "Security group ID attached to the EKS cluster"
  value       = module.eks.cluster_security_group_id
}

output "cluster_iam_role_arn" {
  description = "IAM role ARN associated with EKS cluster"
  value       = module.eks.cluster_iam_role_arn
}

output "cluster_certificate_authority_data" {
  description = "Base64 encoded certificate data required to communicate with the cluster"
  value       = module.eks.cluster_ca_certificate
  sensitive   = true
}

output "cluster_oidc_issuer_url" {
  description = "The URL on the EKS cluster OIDC Issuer"
  value       = module.eks.cluster_oidc_issuer_url
}

output "oidc_provider_arn" {
  description = "The ARN of the OIDC Provider for EKS"
  value       = module.eks.oidc_provider_arn
}

# Node Group Outputs
output "node_groups" {
  description = "EKS node groups information"
  value       = module.eks.node_groups
}

# RDS Outputs
output "rds_endpoint" {
  description = "RDS instance endpoint"
  value       = module.rds.endpoint
}

output "rds_port" {
  description = "RDS instance port"
  value       = module.rds.port
}

output "rds_database_name" {
  description = "RDS database name"
  value       = module.rds.database_name
}

output "rds_instance_id" {
  description = "RDS instance ID"
  value       = module.rds.instance_id
}

output "rds_instance_arn" {
  description = "RDS instance ARN"
  value       = module.rds.instance_arn
}

# Redis Outputs
output "redis_endpoint" {
  description = "Redis cluster endpoint"
  value       = module.redis.endpoint
}

output "redis_port" {
  description = "Redis cluster port"
  value       = module.redis.port
}

output "redis_cluster_id" {
  description = "Redis cluster ID"
  value       = module.redis.cluster_id
}

# S3 Outputs
output "backup_bucket_name" {
  description = "Name of the backup S3 bucket"
  value       = module.s3.backup_bucket_name
}

output "backup_bucket_arn" {
  description = "ARN of the backup S3 bucket"
  value       = module.s3.backup_bucket_arn
}

output "assets_bucket_name" {
  description = "Name of the assets S3 bucket"
  value       = module.s3.assets_bucket_name
}

output "assets_bucket_arn" {
  description = "ARN of the assets S3 bucket"
  value       = module.s3.assets_bucket_arn
}

# KMS Outputs
output "kms_key_arns" {
  description = "ARNs of KMS keys"
  value = {
    rds     = module.kms.rds_key_arn
    s3      = module.kms.s3_key_arn
    secrets = module.kms.secrets_key_arn
    eks     = module.kms.eks_key_arn
  }
}

# Secrets Manager Outputs
output "secrets_arns" {
  description = "ARNs of secrets in AWS Secrets Manager"
  value       = module.secrets.secret_arns
  sensitive   = true
}

# Monitoring Outputs
output "cloudwatch_log_groups" {
  description = "CloudWatch log groups"
  value       = module.monitoring.log_groups
}

output "sns_topic_arns" {
  description = "SNS topic ARNs for alerting"
  value       = module.monitoring.sns_topic_arns
}

# IAM Outputs
output "service_account_roles" {
  description = "IAM roles for Kubernetes service accounts"
  value       = module.iam.service_account_roles
}

# Security Group Outputs
output "security_group_ids" {
  description = "Security group IDs"
  value = {
    eks_cluster = module.security_groups.eks_cluster_sg_id
    eks_node    = module.security_groups.eks_node_sg_id
    rds         = module.security_groups.rds_sg_id
    redis       = module.security_groups.redis_sg_id
    alb         = module.security_groups.alb_sg_id
  }
}

# Load Balancer Outputs (if created)
output "load_balancer_dns_name" {
  description = "DNS name of the load balancer"
  value       = try(module.monitoring.load_balancer_dns_name, null)
}

output "load_balancer_zone_id" {
  description = "Zone ID of the load balancer"
  value       = try(module.monitoring.load_balancer_zone_id, null)
}

# Environment Information
output "environment_info" {
  description = "Environment information"
  value = {
    project_name = var.project_name
    environment  = var.environment
    aws_region   = var.aws_region
    vpc_cidr     = var.vpc_cidr
  }
}

# Kubernetes Configuration
output "kubeconfig" {
  description = "kubectl configuration for accessing the cluster"
  value = {
    cluster_name                     = module.eks.cluster_name
    endpoint                        = module.eks.cluster_endpoint
    certificate_authority_data      = module.eks.cluster_ca_certificate
    region                         = var.aws_region
  }
  sensitive = true
}

# Application Configuration
output "application_config" {
  description = "Configuration values for application deployment"
  value = {
    database = {
      host     = module.rds.endpoint
      port     = module.rds.port
      name     = module.rds.database_name
      username = var.database_username
    }
    redis = {
      endpoint = module.redis.endpoint
      port     = module.redis.port
    }
    secrets = {
      database_secret_arn = module.secrets.secret_arns["database"]
      redis_secret_arn    = module.secrets.secret_arns["redis"]
      app_secrets_arn     = module.secrets.secret_arns["application"]
    }
    storage = {
      backup_bucket = module.s3.backup_bucket_name
      assets_bucket = module.s3.assets_bucket_name
    }
  }
  sensitive = true
}