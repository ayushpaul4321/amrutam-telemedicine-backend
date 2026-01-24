# Redis Module Outputs

output "replication_group_id" {
  description = "ID of the ElastiCache replication group"
  value       = var.cluster_mode_enabled ? aws_elasticache_replication_group.cluster_mode[0].id : aws_elasticache_replication_group.main.id
}

output "replication_group_arn" {
  description = "ARN of the ElastiCache replication group"
  value       = var.cluster_mode_enabled ? aws_elasticache_replication_group.cluster_mode[0].arn : aws_elasticache_replication_group.main.arn
}

output "endpoint" {
  description = "Redis endpoint"
  value       = var.cluster_mode_enabled ? aws_elasticache_replication_group.cluster_mode[0].configuration_endpoint_address : aws_elasticache_replication_group.main.primary_endpoint_address
}

output "port" {
  description = "Redis port"
  value       = var.cluster_mode_enabled ? aws_elasticache_replication_group.cluster_mode[0].port : aws_elasticache_replication_group.main.port
}

output "reader_endpoint_address" {
  description = "Redis reader endpoint address"
  value       = var.cluster_mode_enabled ? null : aws_elasticache_replication_group.main.reader_endpoint_address
}

output "cluster_id" {
  description = "Redis cluster ID"
  value       = var.cluster_mode_enabled ? aws_elasticache_replication_group.cluster_mode[0].replication_group_id : aws_elasticache_replication_group.main.replication_group_id
}

output "member_clusters" {
  description = "List of member cluster IDs"
  value       = var.cluster_mode_enabled ? aws_elasticache_replication_group.cluster_mode[0].member_clusters : aws_elasticache_replication_group.main.member_clusters
}

output "parameter_group_name" {
  description = "Parameter group name"
  value       = aws_elasticache_parameter_group.main.name
}

output "subnet_group_name" {
  description = "Subnet group name"
  value       = aws_elasticache_subnet_group.main.name
}

output "auth_token" {
  description = "Redis AUTH token"
  value       = var.auth_token
  sensitive   = true
}

output "global_replication_group_id" {
  description = "Global replication group ID"
  value       = var.create_global_replication_group ? aws_elasticache_global_replication_group.main[0].global_replication_group_id : null
}

output "user_group_id" {
  description = "User group ID"
  value       = var.create_user_group ? aws_elasticache_user_group.main[0].user_group_id : null
}

output "cloudwatch_log_group_name" {
  description = "CloudWatch log group name for Redis logs"
  value       = aws_cloudwatch_log_group.redis_slow_log.name
}

output "cloudwatch_log_group_arn" {
  description = "CloudWatch log group ARN for Redis logs"
  value       = aws_cloudwatch_log_group.redis_slow_log.arn
}

output "connection_string" {
  description = "Redis connection string"
  value       = var.transit_encryption_enabled ? "rediss://${var.auth_token}@${var.cluster_mode_enabled ? aws_elasticache_replication_group.cluster_mode[0].configuration_endpoint_address : aws_elasticache_replication_group.main.primary_endpoint_address}:${var.cluster_mode_enabled ? aws_elasticache_replication_group.cluster_mode[0].port : aws_elasticache_replication_group.main.port}" : "redis://${var.auth_token}@${var.cluster_mode_enabled ? aws_elasticache_replication_group.cluster_mode[0].configuration_endpoint_address : aws_elasticache_replication_group.main.primary_endpoint_address}:${var.cluster_mode_enabled ? aws_elasticache_replication_group.cluster_mode[0].port : aws_elasticache_replication_group.main.port}"
  sensitive   = true
}