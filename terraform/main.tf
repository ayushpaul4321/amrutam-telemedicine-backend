# Amrutam Telemedicine Platform - Main Terraform Configuration
# This file defines the main infrastructure components for the platform

terraform {
  required_version = ">= 1.5"
  
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.23"
    }
    helm = {
      source  = "hashicorp/helm"
      version = "~> 2.11"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.5"
    }
  }

  backend "s3" {
    # Backend configuration will be provided via backend config file
    # terraform init -backend-config=environments/prod/backend.hcl
  }
}

# Configure AWS Provider
provider "aws" {
  region = var.aws_region
  
  default_tags {
    tags = {
      Project     = var.project_name
      Environment = var.environment
      ManagedBy   = "terraform"
      Owner       = var.owner
    }
  }
}

# Data sources for existing resources
data "aws_availability_zones" "available" {
  state = "available"
}

data "aws_caller_identity" "current" {}

# Local values for common configurations
locals {
  name_prefix = "${var.project_name}-${var.environment}"
  
  common_tags = {
    Project     = var.project_name
    Environment = var.environment
    ManagedBy   = "terraform"
    Owner       = var.owner
  }

  # Availability zones (use first 3 available)
  azs = slice(data.aws_availability_zones.available.names, 0, 3)
}

# VPC Module
module "vpc" {
  source = "./modules/vpc"
  
  name_prefix = local.name_prefix
  cidr_block  = var.vpc_cidr
  azs         = local.azs
  
  # Subnet configurations
  public_subnet_cidrs  = var.public_subnet_cidrs
  private_subnet_cidrs = var.private_subnet_cidrs
  database_subnet_cidrs = var.database_subnet_cidrs
  
  enable_nat_gateway = var.enable_nat_gateway
  enable_vpn_gateway = var.enable_vpn_gateway
  enable_dns_hostnames = true
  enable_dns_support = true
  
  tags = local.common_tags
}

# Security Groups Module
module "security_groups" {
  source = "./modules/security"
  
  name_prefix = local.name_prefix
  vpc_id      = module.vpc.vpc_id
  vpc_cidr    = var.vpc_cidr
  
  tags = local.common_tags
}

# EKS Cluster Module
module "eks" {
  source = "./modules/eks"
  
  name_prefix = local.name_prefix
  
  # Cluster configuration
  cluster_version = var.eks_cluster_version
  vpc_id         = module.vpc.vpc_id
  subnet_ids     = module.vpc.private_subnet_ids
  
  # Node group configuration
  node_groups = var.eks_node_groups
  
  # Security groups
  cluster_security_group_id = module.security_groups.eks_cluster_sg_id
  node_security_group_id    = module.security_groups.eks_node_sg_id
  
  # OIDC provider for service accounts
  enable_irsa = true
  
  tags = local.common_tags
}

# RDS Module for PostgreSQL
module "rds" {
  source = "./modules/rds"
  
  name_prefix = local.name_prefix
  
  # Database configuration
  engine_version = var.rds_engine_version
  instance_class = var.rds_instance_class
  allocated_storage = var.rds_allocated_storage
  max_allocated_storage = var.rds_max_allocated_storage
  
  # Network configuration
  vpc_id = module.vpc.vpc_id
  subnet_ids = module.vpc.database_subnet_ids
  security_group_ids = [module.security_groups.rds_sg_id]
  
  # Database settings
  database_name = var.database_name
  master_username = var.database_username
  
  # Backup and maintenance
  backup_retention_period = var.rds_backup_retention_period
  backup_window = var.rds_backup_window
  maintenance_window = var.rds_maintenance_window
  
  # High availability
  multi_az = var.rds_multi_az
  
  # Encryption
  storage_encrypted = true
  kms_key_id = module.kms.rds_key_arn
  
  # Performance insights
  performance_insights_enabled = var.rds_performance_insights_enabled
  
  tags = local.common_tags
}

# ElastiCache Redis Module
module "redis" {
  source = "./modules/redis"
  
  name_prefix = local.name_prefix
  
  # Cluster configuration
  node_type = var.redis_node_type
  num_cache_nodes = var.redis_num_cache_nodes
  parameter_group_name = var.redis_parameter_group_name
  
  # Network configuration
  vpc_id = module.vpc.vpc_id
  subnet_ids = module.vpc.private_subnet_ids
  security_group_ids = [module.security_groups.redis_sg_id]
  
  # Encryption
  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
  auth_token = random_password.redis_auth_token.result
  
  # Backup
  snapshot_retention_limit = var.redis_snapshot_retention_limit
  snapshot_window = var.redis_snapshot_window
  
  tags = local.common_tags
}

# KMS Module for encryption keys
module "kms" {
  source = "./modules/kms"
  
  name_prefix = local.name_prefix
  
  # Key configurations
  create_rds_key = true
  create_s3_key = true
  create_secrets_key = true
  create_eks_key = true
  
  tags = local.common_tags
}

# S3 Module for backups and static assets
module "s3" {
  source = "./modules/s3"
  
  name_prefix = local.name_prefix
  
  # Backup bucket configuration
  create_backup_bucket = true
  backup_bucket_versioning = true
  backup_bucket_lifecycle_enabled = true
  
  # Static assets bucket
  create_assets_bucket = true
  assets_bucket_public_read = false
  
  # Encryption
  kms_key_arn = module.kms.s3_key_arn
  
  tags = local.common_tags
}

# Secrets Manager Module
module "secrets" {
  source = "./modules/secrets"
  
  name_prefix = local.name_prefix
  
  # Database secrets
  database_password = random_password.database_password.result
  database_username = var.database_username
  database_host = module.rds.endpoint
  database_name = var.database_name
  
  # Redis secrets
  redis_auth_token = random_password.redis_auth_token.result
  redis_endpoint = module.redis.endpoint
  
  # Application secrets
  jwt_secret = random_password.jwt_secret.result
  jwt_refresh_secret = random_password.jwt_refresh_secret.result
  encryption_key = random_password.encryption_key.result
  phi_encryption_key = random_password.phi_encryption_key.result
  audit_encryption_key = random_password.audit_encryption_key.result
  
  # KMS key for encryption
  kms_key_arn = module.kms.secrets_key_arn
  
  tags = local.common_tags
}

# Monitoring Module
module "monitoring" {
  source = "./modules/monitoring"
  
  name_prefix = local.name_prefix
  
  # EKS cluster information
  cluster_name = module.eks.cluster_name
  cluster_endpoint = module.eks.cluster_endpoint
  cluster_ca_certificate = module.eks.cluster_ca_certificate
  
  # CloudWatch configuration
  log_retention_days = var.cloudwatch_log_retention_days
  
  # SNS topics for alerting
  create_sns_topics = true
  alert_email = var.alert_email
  
  tags = local.common_tags
}

# IAM Module for service accounts and roles
module "iam" {
  source = "./modules/iam"
  
  name_prefix = local.name_prefix
  
  # EKS cluster information
  cluster_name = module.eks.cluster_name
  oidc_provider_arn = module.eks.oidc_provider_arn
  
  # Service account configurations
  create_service_accounts = true
  
  # S3 bucket ARNs for backup access
  backup_bucket_arn = module.s3.backup_bucket_arn
  
  # Secrets Manager ARNs
  secrets_arns = module.secrets.secret_arns
  
  tags = local.common_tags
}

# Random passwords for secrets
resource "random_password" "database_password" {
  length  = 32
  special = true
}

resource "random_password" "redis_auth_token" {
  length  = 64
  special = false
}

resource "random_password" "jwt_secret" {
  length  = 64
  special = false
}

resource "random_password" "jwt_refresh_secret" {
  length  = 64
  special = false
}

resource "random_password" "encryption_key" {
  length  = 64
  special = false
}

resource "random_password" "phi_encryption_key" {
  length  = 32
  special = false
}

resource "random_password" "audit_encryption_key" {
  length  = 32
  special = false
}