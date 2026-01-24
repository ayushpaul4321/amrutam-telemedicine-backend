# Monitoring Module Variables

variable "name_prefix" {
  description = "Prefix for resource names"
  type        = string
}

variable "cluster_name" {
  description = "Name of the EKS cluster"
  type        = string
}

variable "cluster_endpoint" {
  description = "EKS cluster endpoint"
  type        = string
}

variable "cluster_ca_certificate" {
  description = "EKS cluster CA certificate"
  type        = string
}

variable "log_retention_days" {
  description = "CloudWatch log retention period in days"
  type        = number
  default     = 30
}

variable "kms_key_arn" {
  description = "KMS key ARN for log encryption"
  type        = string
  default     = null
}

variable "create_sns_topics" {
  description = "Create SNS topics for alerting"
  type        = bool
  default     = true
}

variable "alert_email" {
  description = "Email address for alerts"
  type        = string
  default     = ""
}

variable "application_services" {
  description = "List of application services to create log groups for"
  type        = list(string)
  default     = ["auth", "user", "booking", "consultation", "audit", "notification", "gateway"]
}

variable "create_lambda_log_groups" {
  description = "Create CloudWatch log groups for Lambda functions"
  type        = bool
  default     = false
}

variable "lambda_functions" {
  description = "List of Lambda function names"
  type        = list(string)
  default     = []
}

variable "create_alb_alarms" {
  description = "Create CloudWatch alarms for Application Load Balancer"
  type        = bool
  default     = false
}

variable "load_balancer_arn_suffix" {
  description = "ARN suffix of the Application Load Balancer"
  type        = string
  default     = ""
}

variable "create_composite_alarms" {
  description = "Create composite alarms for system health"
  type        = bool
  default     = true
}

variable "create_event_rules" {
  description = "Create EventBridge rules for automated responses"
  type        = bool
  default     = true
}

variable "custom_metrics_namespace" {
  description = "Namespace for custom application metrics"
  type        = string
  default     = "Application"
}

variable "enable_detailed_monitoring" {
  description = "Enable detailed monitoring for all resources"
  type        = bool
  default     = true
}

variable "dashboard_widgets" {
  description = "Additional dashboard widgets configuration"
  type        = list(any)
  default     = []
}

variable "tags" {
  description = "Tags to apply to resources"
  type        = map(string)
  default     = {}
}