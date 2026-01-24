# Monitoring Module - Main Configuration
# Creates CloudWatch log groups, SNS topics, and monitoring infrastructure

# CloudWatch Log Groups for different services
resource "aws_cloudwatch_log_group" "eks_cluster" {
  name              = "/aws/eks/${var.cluster_name}/cluster"
  retention_in_days = var.log_retention_days
  kms_key_id        = var.kms_key_arn

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-eks-cluster-logs"
    Type = "cloudwatch-log-group"
    Service = "eks"
  })
}

resource "aws_cloudwatch_log_group" "application_logs" {
  for_each = toset(var.application_services)

  name              = "/aws/ecs/${var.name_prefix}/${each.key}"
  retention_in_days = var.log_retention_days
  kms_key_id        = var.kms_key_arn

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-${each.key}-logs"
    Type = "cloudwatch-log-group"
    Service = each.key
  })
}

resource "aws_cloudwatch_log_group" "lambda_logs" {
  count = var.create_lambda_log_groups ? length(var.lambda_functions) : 0

  name              = "/aws/lambda/${var.name_prefix}-${var.lambda_functions[count.index]}"
  retention_in_days = var.log_retention_days
  kms_key_id        = var.kms_key_arn

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-${var.lambda_functions[count.index]}-logs"
    Type = "cloudwatch-log-group"
    Service = "lambda"
  })
}

# SNS Topics for alerting
resource "aws_sns_topic" "alerts" {
  count = var.create_sns_topics ? 1 : 0

  name              = "${var.name_prefix}-alerts"
  kms_master_key_id = var.kms_key_arn

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-alerts-topic"
    Type = "sns-topic"
    Purpose = "alerts"
  })
}

resource "aws_sns_topic" "critical_alerts" {
  count = var.create_sns_topics ? 1 : 0

  name              = "${var.name_prefix}-critical-alerts"
  kms_master_key_id = var.kms_key_arn

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-critical-alerts-topic"
    Type = "sns-topic"
    Purpose = "critical-alerts"
  })
}

# SNS Topic Subscriptions
resource "aws_sns_topic_subscription" "email_alerts" {
  count = var.create_sns_topics && var.alert_email != "" ? 1 : 0

  topic_arn = aws_sns_topic.alerts[0].arn
  protocol  = "email"
  endpoint  = var.alert_email
}

resource "aws_sns_topic_subscription" "email_critical_alerts" {
  count = var.create_sns_topics && var.alert_email != "" ? 1 : 0

  topic_arn = aws_sns_topic.critical_alerts[0].arn
  protocol  = "email"
  endpoint  = var.alert_email
}

# CloudWatch Dashboard
resource "aws_cloudwatch_dashboard" "main" {
  dashboard_name = "${var.name_prefix}-overview"

  dashboard_body = jsonencode({
    widgets = [
      {
        type   = "metric"
        x      = 0
        y      = 0
        width  = 12
        height = 6

        properties = {
          metrics = [
            ["AWS/EKS", "cluster_failed_request_count", "ClusterName", var.cluster_name],
            [".", "cluster_request_total", ".", "."]
          ]
          view    = "timeSeries"
          stacked = false
          region  = data.aws_region.current.name
          title   = "EKS Cluster Metrics"
          period  = 300
        }
      },
      {
        type   = "metric"
        x      = 0
        y      = 6
        width  = 12
        height = 6

        properties = {
          metrics = [
            ["AWS/RDS", "CPUUtilization", "DBInstanceIdentifier", "${var.name_prefix}-db"],
            [".", "DatabaseConnections", ".", "."],
            [".", "FreeStorageSpace", ".", "."]
          ]
          view    = "timeSeries"
          stacked = false
          region  = data.aws_region.current.name
          title   = "RDS Metrics"
          period  = 300
        }
      },
      {
        type   = "metric"
        x      = 0
        y      = 12
        width  = 12
        height = 6

        properties = {
          metrics = [
            ["AWS/ElastiCache", "CPUUtilization", "CacheClusterId", "${var.name_prefix}-redis-001"],
            [".", "CurrConnections", ".", "."],
            [".", "DatabaseMemoryUsagePercentage", ".", "."]
          ]
          view    = "timeSeries"
          stacked = false
          region  = data.aws_region.current.name
          title   = "Redis Metrics"
          period  = 300
        }
      }
    ]
  })

  tags = var.tags
}

# CloudWatch Alarms for EKS
resource "aws_cloudwatch_metric_alarm" "eks_cluster_failed_requests" {
  alarm_name          = "${var.name_prefix}-eks-cluster-failed-requests"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "cluster_failed_request_count"
  namespace           = "AWS/EKS"
  period              = "300"
  statistic           = "Sum"
  threshold           = "10"
  alarm_description   = "This metric monitors EKS cluster failed requests"
  alarm_actions       = var.create_sns_topics ? [aws_sns_topic.alerts[0].arn] : []

  dimensions = {
    ClusterName = var.cluster_name
  }

  tags = var.tags
}

# CloudWatch Alarms for Application Load Balancer
resource "aws_cloudwatch_metric_alarm" "alb_target_response_time" {
  count = var.create_alb_alarms ? 1 : 0

  alarm_name          = "${var.name_prefix}-alb-target-response-time"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "TargetResponseTime"
  namespace           = "AWS/ApplicationELB"
  period              = "300"
  statistic           = "Average"
  threshold           = "1"
  alarm_description   = "This metric monitors ALB target response time"
  alarm_actions       = var.create_sns_topics ? [aws_sns_topic.alerts[0].arn] : []

  dimensions = {
    LoadBalancer = var.load_balancer_arn_suffix
  }

  tags = var.tags
}

resource "aws_cloudwatch_metric_alarm" "alb_http_5xx_errors" {
  count = var.create_alb_alarms ? 1 : 0

  alarm_name          = "${var.name_prefix}-alb-http-5xx-errors"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "HTTPCode_Target_5XX_Count"
  namespace           = "AWS/ApplicationELB"
  period              = "300"
  statistic           = "Sum"
  threshold           = "10"
  alarm_description   = "This metric monitors ALB 5XX errors"
  alarm_actions       = var.create_sns_topics ? [aws_sns_topic.critical_alerts[0].arn] : []

  dimensions = {
    LoadBalancer = var.load_balancer_arn_suffix
  }

  tags = var.tags
}

# CloudWatch Composite Alarm for overall system health
resource "aws_cloudwatch_composite_alarm" "system_health" {
  count = var.create_composite_alarms ? 1 : 0

  alarm_name        = "${var.name_prefix}-system-health"
  alarm_description = "Composite alarm for overall system health"

  alarm_rule = join(" OR ", [
    "ALARM(${aws_cloudwatch_metric_alarm.eks_cluster_failed_requests.alarm_name})",
    var.create_alb_alarms ? "ALARM(${aws_cloudwatch_metric_alarm.alb_http_5xx_errors[0].alarm_name})" : ""
  ])

  alarm_actions = var.create_sns_topics ? [aws_sns_topic.critical_alerts[0].arn] : []

  tags = var.tags
}

# CloudWatch Insights Queries
resource "aws_cloudwatch_query_definition" "error_analysis" {
  name = "${var.name_prefix}-error-analysis"

  log_group_names = [
    for log_group in aws_cloudwatch_log_group.application_logs : log_group.name
  ]

  query_string = <<EOF
fields @timestamp, @message, @logStream
| filter @message like /ERROR/
| stats count() by bin(5m)
| sort @timestamp desc
EOF
}

resource "aws_cloudwatch_query_definition" "performance_analysis" {
  name = "${var.name_prefix}-performance-analysis"

  log_group_names = [
    for log_group in aws_cloudwatch_log_group.application_logs : log_group.name
  ]

  query_string = <<EOF
fields @timestamp, @message, @duration
| filter @type = "REPORT"
| stats avg(@duration), max(@duration), min(@duration) by bin(5m)
| sort @timestamp desc
EOF
}

# EventBridge Rule for automated responses
resource "aws_cloudwatch_event_rule" "system_alerts" {
  count = var.create_event_rules ? 1 : 0

  name        = "${var.name_prefix}-system-alerts"
  description = "Capture system alert events"

  event_pattern = jsonencode({
    source      = ["aws.cloudwatch"]
    detail-type = ["CloudWatch Alarm State Change"]
    detail = {
      state = {
        value = ["ALARM"]
      }
    }
  })

  tags = var.tags
}

resource "aws_cloudwatch_event_target" "sns" {
  count = var.create_event_rules && var.create_sns_topics ? 1 : 0

  rule      = aws_cloudwatch_event_rule.system_alerts[0].name
  target_id = "SendToSNS"
  arn       = aws_sns_topic.alerts[0].arn
}

# Data source for current region
data "aws_region" "current" {}

# CloudWatch Log Metric Filters for custom metrics
resource "aws_cloudwatch_log_metric_filter" "error_count" {
  for_each = aws_cloudwatch_log_group.application_logs

  name           = "${var.name_prefix}-${each.key}-error-count"
  log_group_name = each.value.name
  pattern        = "[timestamp, request_id, level=\"ERROR\", ...]"

  metric_transformation {
    name      = "ErrorCount"
    namespace = "Application/${var.name_prefix}"
    value     = "1"
    default_value = "0"

    dimensions = {
      Service = each.key
    }
  }
}

resource "aws_cloudwatch_log_metric_filter" "response_time" {
  for_each = aws_cloudwatch_log_group.application_logs

  name           = "${var.name_prefix}-${each.key}-response-time"
  log_group_name = each.value.name
  pattern        = "[timestamp, request_id, level, message, duration]"

  metric_transformation {
    name      = "ResponseTime"
    namespace = "Application/${var.name_prefix}"
    value     = "$duration"
    default_value = "0"

    dimensions = {
      Service = each.key
    }
  }
}

# CloudWatch Alarms for custom metrics
resource "aws_cloudwatch_metric_alarm" "application_error_rate" {
  for_each = aws_cloudwatch_log_group.application_logs

  alarm_name          = "${var.name_prefix}-${each.key}-error-rate"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "ErrorCount"
  namespace           = "Application/${var.name_prefix}"
  period              = "300"
  statistic           = "Sum"
  threshold           = "5"
  alarm_description   = "This metric monitors ${each.key} error rate"
  alarm_actions       = var.create_sns_topics ? [aws_sns_topic.alerts[0].arn] : []

  dimensions = {
    Service = each.key
  }

  tags = var.tags
}

resource "aws_cloudwatch_metric_alarm" "application_response_time" {
  for_each = aws_cloudwatch_log_group.application_logs

  alarm_name          = "${var.name_prefix}-${each.key}-response-time"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "ResponseTime"
  namespace           = "Application/${var.name_prefix}"
  period              = "300"
  statistic           = "Average"
  threshold           = "2000"
  alarm_description   = "This metric monitors ${each.key} response time"
  alarm_actions       = var.create_sns_topics ? [aws_sns_topic.alerts[0].arn] : []

  dimensions = {
    Service = each.key
  }

  tags = var.tags
}