# Redis Module - Main Configuration
# Creates ElastiCache Redis cluster with high availability and security

# ElastiCache Subnet Group
resource "aws_elasticache_subnet_group" "main" {
  name       = "${var.name_prefix}-cache-subnet-group"
  subnet_ids = var.subnet_ids

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-cache-subnet-group"
    Type = "elasticache-subnet-group"
  })
}

# ElastiCache Parameter Group
resource "aws_elasticache_parameter_group" "main" {
  family = var.parameter_group_family
  name   = "${var.name_prefix}-cache-parameter-group"

  # Redis configuration parameters
  dynamic "parameter" {
    for_each = var.parameters
    content {
      name  = parameter.value.name
      value = parameter.value.value
    }
  }

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-cache-parameter-group"
    Type = "elasticache-parameter-group"
  })

  lifecycle {
    create_before_destroy = true
  }
}

# ElastiCache Replication Group (Redis Cluster)
resource "aws_elasticache_replication_group" "main" {
  replication_group_id         = "${var.name_prefix}-redis"
  description                  = "Redis cluster for ${var.name_prefix}"
  
  # Node configuration
  node_type                    = var.node_type
  port                         = var.port
  parameter_group_name         = aws_elasticache_parameter_group.main.name
  
  # Cluster configuration
  num_cache_clusters           = var.num_cache_nodes
  automatic_failover_enabled   = var.num_cache_nodes > 1
  multi_az_enabled            = var.multi_az_enabled
  
  # Network configuration
  subnet_group_name           = aws_elasticache_subnet_group.main.name
  security_group_ids          = var.security_group_ids
  
  # Engine configuration
  engine                      = "redis"
  engine_version              = var.engine_version
  
  # Backup configuration
  snapshot_retention_limit    = var.snapshot_retention_limit
  snapshot_window            = var.snapshot_window
  final_snapshot_identifier  = var.final_snapshot_identifier
  
  # Maintenance
  maintenance_window         = var.maintenance_window
  auto_minor_version_upgrade = var.auto_minor_version_upgrade
  
  # Security
  at_rest_encryption_enabled = var.at_rest_encryption_enabled
  transit_encryption_enabled = var.transit_encryption_enabled
  auth_token                 = var.auth_token
  kms_key_id                 = var.kms_key_id
  
  # Logging
  log_delivery_configuration {
    destination      = aws_cloudwatch_log_group.redis_slow_log.name
    destination_type = "cloudwatch-logs"
    log_format       = "text"
    log_type         = "slow-log"
  }
  
  # Notification
  notification_topic_arn = var.notification_topic_arn
  
  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis"
    Type = "elasticache-replication-group"
  })

  depends_on = [
    aws_elasticache_parameter_group.main,
    aws_elasticache_subnet_group.main,
    aws_cloudwatch_log_group.redis_slow_log
  ]

  lifecycle {
    ignore_changes = [auth_token]
  }
}

# CloudWatch Log Group for Redis slow logs
resource "aws_cloudwatch_log_group" "redis_slow_log" {
  name              = "/aws/elasticache/redis/${var.name_prefix}/slow-log"
  retention_in_days = var.log_retention_days

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis-slow-log"
    Type = "cloudwatch-log-group"
  })
}

# Global Datastore (for cross-region replication)
resource "aws_elasticache_global_replication_group" "main" {
  count = var.create_global_replication_group ? 1 : 0

  global_replication_group_id_suffix = var.name_prefix
  primary_replication_group_id       = aws_elasticache_replication_group.main.id
  
  description = "Global replication group for ${var.name_prefix}"

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis-global"
    Type = "elasticache-global-replication-group"
  })
}

# User Group for Redis AUTH
resource "aws_elasticache_user_group" "main" {
  count = var.create_user_group ? 1 : 0

  engine        = "REDIS"
  user_group_id = "${var.name_prefix}-redis-user-group"
  user_ids      = [aws_elasticache_user.main[0].user_id]

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis-user-group"
    Type = "elasticache-user-group"
  })
}

# Redis User
resource "aws_elasticache_user" "main" {
  count = var.create_user_group ? 1 : 0

  user_id       = "${var.name_prefix}-redis-user"
  user_name     = var.redis_username
  access_string = "on ~* &* +@all"
  engine        = "REDIS"
  passwords     = [var.auth_token]

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis-user"
    Type = "elasticache-user"
  })
}

# CloudWatch Alarms for Redis monitoring
resource "aws_cloudwatch_metric_alarm" "redis_cpu" {
  alarm_name          = "${var.name_prefix}-redis-cpu-utilization"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ElastiCache"
  period              = "300"
  statistic           = "Average"
  threshold           = "80"
  alarm_description   = "This metric monitors Redis CPU utilization"
  alarm_actions       = var.alarm_actions

  dimensions = {
    CacheClusterId = "${aws_elasticache_replication_group.main.replication_group_id}-001"
  }

  tags = var.tags
}

resource "aws_cloudwatch_metric_alarm" "redis_memory" {
  alarm_name          = "${var.name_prefix}-redis-memory-utilization"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "DatabaseMemoryUsagePercentage"
  namespace           = "AWS/ElastiCache"
  period              = "300"
  statistic           = "Average"
  threshold           = "80"
  alarm_description   = "This metric monitors Redis memory utilization"
  alarm_actions       = var.alarm_actions

  dimensions = {
    CacheClusterId = "${aws_elasticache_replication_group.main.replication_group_id}-001"
  }

  tags = var.tags
}

resource "aws_cloudwatch_metric_alarm" "redis_connections" {
  alarm_name          = "${var.name_prefix}-redis-current-connections"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "CurrConnections"
  namespace           = "AWS/ElastiCache"
  period              = "300"
  statistic           = "Average"
  threshold           = "80"
  alarm_description   = "This metric monitors Redis connection count"
  alarm_actions       = var.alarm_actions

  dimensions = {
    CacheClusterId = "${aws_elasticache_replication_group.main.replication_group_id}-001"
  }

  tags = var.tags
}

resource "aws_cloudwatch_metric_alarm" "redis_evictions" {
  alarm_name          = "${var.name_prefix}-redis-evictions"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "Evictions"
  namespace           = "AWS/ElastiCache"
  period              = "300"
  statistic           = "Sum"
  threshold           = "0"
  alarm_description   = "This metric monitors Redis evictions"
  alarm_actions       = var.alarm_actions

  dimensions = {
    CacheClusterId = "${aws_elasticache_replication_group.main.replication_group_id}-001"
  }

  tags = var.tags
}

# Redis Cluster for sharding (alternative to replication group)
resource "aws_elasticache_replication_group" "cluster_mode" {
  count = var.cluster_mode_enabled ? 1 : 0

  replication_group_id         = "${var.name_prefix}-redis-cluster"
  description                  = "Redis cluster mode for ${var.name_prefix}"
  
  # Cluster mode configuration
  node_type                    = var.node_type
  port                         = var.port
  parameter_group_name         = aws_elasticache_parameter_group.main.name
  
  # Sharding configuration
  num_node_groups              = var.num_node_groups
  replicas_per_node_group      = var.replicas_per_node_group
  
  # Network configuration
  subnet_group_name           = aws_elasticache_subnet_group.main.name
  security_group_ids          = var.security_group_ids
  
  # Engine configuration
  engine                      = "redis"
  engine_version              = var.engine_version
  
  # Backup configuration
  snapshot_retention_limit    = var.snapshot_retention_limit
  snapshot_window            = var.snapshot_window
  
  # Maintenance
  maintenance_window         = var.maintenance_window
  auto_minor_version_upgrade = var.auto_minor_version_upgrade
  
  # Security
  at_rest_encryption_enabled = var.at_rest_encryption_enabled
  transit_encryption_enabled = var.transit_encryption_enabled
  auth_token                 = var.auth_token
  kms_key_id                 = var.kms_key_id
  
  # Notification
  notification_topic_arn = var.notification_topic_arn
  
  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis-cluster"
    Type = "elasticache-replication-group-cluster"
  })

  depends_on = [
    aws_elasticache_parameter_group.main,
    aws_elasticache_subnet_group.main
  ]

  lifecycle {
    ignore_changes = [auth_token]
  }
}