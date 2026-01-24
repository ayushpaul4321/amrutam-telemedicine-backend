# Monitoring Module Outputs

output "log_groups" {
  description = "Map of CloudWatch log groups"
  value = merge(
    {
      eks_cluster = aws_cloudwatch_log_group.eks_cluster.name
    },
    {
      for k, v in aws_cloudwatch_log_group.application_logs : k => v.name
    },
    var.create_lambda_log_groups ? {
      for i, name in var.lambda_functions : name => aws_cloudwatch_log_group.lambda_logs[i].name
    } : {}
  )
}

output "log_group_arns" {
  description = "Map of CloudWatch log group ARNs"
  value = merge(
    {
      eks_cluster = aws_cloudwatch_log_group.eks_cluster.arn
    },
    {
      for k, v in aws_cloudwatch_log_group.application_logs : k => v.arn
    },
    var.create_lambda_log_groups ? {
      for i, name in var.lambda_functions : name => aws_cloudwatch_log_group.lambda_logs[i].arn
    } : {}
  )
}

output "sns_topic_arns" {
  description = "Map of SNS topic ARNs"
  value = var.create_sns_topics ? {
    alerts          = aws_sns_topic.alerts[0].arn
    critical_alerts = aws_sns_topic.critical_alerts[0].arn
  } : {}
}

output "sns_topic_names" {
  description = "Map of SNS topic names"
  value = var.create_sns_topics ? {
    alerts          = aws_sns_topic.alerts[0].name
    critical_alerts = aws_sns_topic.critical_alerts[0].name
  } : {}
}

output "dashboard_url" {
  description = "URL of the CloudWatch dashboard"
  value       = "https://${data.aws_region.current.name}.console.aws.amazon.com/cloudwatch/home?region=${data.aws_region.current.name}#dashboards:name=${aws_cloudwatch_dashboard.main.dashboard_name}"
}

output "dashboard_name" {
  description = "Name of the CloudWatch dashboard"
  value       = aws_cloudwatch_dashboard.main.dashboard_name
}

output "alarm_names" {
  description = "List of CloudWatch alarm names"
  value = concat(
    [aws_cloudwatch_metric_alarm.eks_cluster_failed_requests.alarm_name],
    var.create_alb_alarms ? [
      aws_cloudwatch_metric_alarm.alb_target_response_time[0].alarm_name,
      aws_cloudwatch_metric_alarm.alb_http_5xx_errors[0].alarm_name
    ] : [],
    [for alarm in aws_cloudwatch_metric_alarm.application_error_rate : alarm.alarm_name],
    [for alarm in aws_cloudwatch_metric_alarm.application_response_time : alarm.alarm_name]
  )
}

output "composite_alarm_names" {
  description = "List of composite alarm names"
  value       = var.create_composite_alarms ? [aws_cloudwatch_composite_alarm.system_health[0].alarm_name] : []
}

output "query_definition_names" {
  description = "List of CloudWatch Insights query definition names"
  value = [
    aws_cloudwatch_query_definition.error_analysis.name,
    aws_cloudwatch_query_definition.performance_analysis.name
  ]
}

output "event_rule_names" {
  description = "List of EventBridge rule names"
  value = var.create_event_rules ? [aws_cloudwatch_event_rule.system_alerts[0].name] : []
}

output "metric_filter_names" {
  description = "Map of CloudWatch log metric filter names"
  value = merge(
    {
      for k, v in aws_cloudwatch_log_metric_filter.error_count : k => v.name
    },
    {
      for k, v in aws_cloudwatch_log_metric_filter.response_time : k => v.name
    }
  )
}

output "monitoring_configuration" {
  description = "Complete monitoring configuration summary"
  value = {
    log_groups_count    = length(aws_cloudwatch_log_group.application_logs) + 1
    alarms_count       = length(aws_cloudwatch_metric_alarm.application_error_rate) + length(aws_cloudwatch_metric_alarm.application_response_time) + 1
    sns_topics_count   = var.create_sns_topics ? 2 : 0
    dashboard_created  = true
    event_rules_count  = var.create_event_rules ? 1 : 0
  }
}