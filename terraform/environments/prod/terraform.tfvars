# Production Environment Configuration

# General Configuration
project_name = "amrutam-telemedicine"
environment  = "prod"
owner        = "platform-team"
aws_region   = "us-west-2"

# VPC Configuration
vpc_cidr                 = "10.1.0.0/16"
public_subnet_cidrs      = ["10.1.1.0/24", "10.1.2.0/24", "10.1.3.0/24"]
private_subnet_cidrs     = ["10.1.11.0/24", "10.1.12.0/24", "10.1.13.0/24"]
database_subnet_cidrs    = ["10.1.21.0/24", "10.1.22.0/24", "10.1.23.0/24"]
enable_nat_gateway       = true
enable_vpn_gateway       = false

# EKS Configuration
eks_cluster_version = "1.28"
eks_node_groups = {
  general = {
    instance_types = ["m5.large"]
    capacity_type  = "ON_DEMAND"
    min_size      = 3
    max_size      = 20
    desired_size  = 5
    disk_size     = 100
    ami_type      = "AL2_x86_64"
    labels = {
      role = "general"
    }
    taints = []
  }
  compute = {
    instance_types = ["c5.xlarge"]
    capacity_type  = "SPOT"
    min_size      = 0
    max_size      = 50
    desired_size  = 3
    disk_size     = 100
    ami_type      = "AL2_x86_64"
    labels = {
      role = "compute"
    }
    taints = []
  }
}

# RDS Configuration
rds_engine_version                = "15.4"
rds_instance_class               = "db.r5.xlarge"
rds_allocated_storage            = 500
rds_max_allocated_storage        = 2000
rds_backup_retention_period      = 30
rds_backup_window               = "03:00-04:00"
rds_maintenance_window          = "sun:04:00-sun:05:00"
rds_multi_az                    = true
rds_performance_insights_enabled = true

# Redis Configuration
redis_node_type                  = "cache.r5.large"
redis_num_cache_nodes           = 3
redis_parameter_group_name      = "default.redis7"
redis_snapshot_retention_limit  = 7
redis_snapshot_window          = "03:00-05:00"

# Monitoring Configuration
cloudwatch_log_retention_days = 90
alert_email                  = "prod-alerts@amrutam.com"

# Application Configuration
domain_name     = "api.amrutam.com"
certificate_arn = "arn:aws:acm:us-west-2:123456789012:certificate/12345678-1234-1234-1234-123456789012"

# Backup Configuration
backup_schedule       = "cron(0 2 * * ? *)" # Daily at 2 AM UTC
backup_retention_days = 90

# Security Configuration
allowed_cidr_blocks = ["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"]
enable_waf         = true
enable_shield      = true

# Cost Optimization
enable_spot_instances      = true
enable_scheduled_scaling   = true

# Feature Flags
enable_multi_region       = false
enable_disaster_recovery  = true
enable_compliance_logging = true