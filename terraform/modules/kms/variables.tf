# KMS Module Variables

variable "name_prefix" {
  description = "Prefix for resource names"
  type        = string
}

variable "deletion_window_in_days" {
  description = "Number of days before KMS key deletion"
  type        = number
  default     = 30
  validation {
    condition     = var.deletion_window_in_days >= 7 && var.deletion_window_in_days <= 30
    error_message = "Deletion window must be between 7 and 30 days."
  }
}

variable "enable_key_rotation" {
  description = "Enable automatic key rotation"
  type        = bool
  default     = true
}

variable "create_rds_key" {
  description = "Create KMS key for RDS encryption"
  type        = bool
  default     = true
}

variable "create_s3_key" {
  description = "Create KMS key for S3 encryption"
  type        = bool
  default     = true
}

variable "create_secrets_key" {
  description = "Create KMS key for Secrets Manager encryption"
  type        = bool
  default     = true
}

variable "create_eks_key" {
  description = "Create KMS key for EKS encryption"
  type        = bool
  default     = true
}

variable "create_cloudwatch_key" {
  description = "Create KMS key for CloudWatch Logs encryption"
  type        = bool
  default     = false
}

variable "create_elasticache_key" {
  description = "Create KMS key for ElastiCache encryption"
  type        = bool
  default     = false
}

variable "create_sns_key" {
  description = "Create KMS key for SNS encryption"
  type        = bool
  default     = false
}

variable "tags" {
  description = "Tags to apply to resources"
  type        = map(string)
  default     = {}
}