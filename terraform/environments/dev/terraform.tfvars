# Development Environment Configuration

# General Configuration
project_name = "amrutam-telemedicine"
environment  = "dev"
owner        = "platform-team"
aws_region   = "us-west-2"

# VPC Configuration
vpc_cidr                 = "10.0.0.0/16"
public_subnet_cidrs      = ["10.0.1.0/24", "10.0.2.0/24", "10.0.3.0/24"]
private_subnet_cidrs     = ["10.0.11.0/24", "10.0.12.0/24", "10.0.13.0/24"]
database_subnet_cidrs    = ["10.0.21.0/24", "10.0.22.0/24", "10.0.23.0/24"]
enable_nat_gateway       = true
enable_vpn_gateway       = false

# EKS Configuration
eks_cluster_version = "1.28"
eks_node_groups = {
  general = {
    instance_types = ["t3.medium"]
    capacity_type  = "ON_DEMAND"
    min_size      = 1
    max_size      = 5
    desired_size  = 2
    disk_size     = 50
    ami_type      = "AL2_x86_64"
    labels = {
      role = "general"
    }
    taints = []
  }
}

# RDS Configuration
rds_engine_version                = "15.4"
rds_instance_class               = "db.t3.micro"
rds_allocated_storage            = 20
rds_max_allocated_storage        = 100
rds_backup_retention_period      = 7
rds_backup_window               = "03:00-04:00"
rds_maintenance_window          = "sun:04:00-sun:05:00"
rds_multi_az                    = false
rds_performance_insights_enabled = false

# Redis Configuration
redis_node_type                  = "cache.t3.micro"
redis_num_cache_nodes           = 1
redis_parameter_group_name      = "default.redis7"
redis_snapshot_retention_limit  = 3
redis_snapshot_window          = "03:00-05:00"

# Monitoring Configuration
cloudwatch_log_retention_days = 7
alert_email                  = "dev-alerts@amrutam.com"

# Application Configuration
domain_name     = "dev-api.amrutam.com"
certificate_arn = ""

# Backup Configuration
backup_schedule       = "cron(0 6 * * ? *)" # Daily at 6 AM UTC
backup_retention_days = 7

# Security Configuration
allowed_cidr_blocks = ["0.0.0.0/0"] # Restrict this in production
enable_waf         = false
enable_shield      = false

# Cost Optimization
enable_spot_instances      = true
enable_scheduled_scaling   = false

# Feature Flags
enable_multi_region       = false
enable_disaster_recovery  = false
enable_compliance_logging = false