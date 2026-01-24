# S3 Module Variables

variable "name_prefix" {
  description = "Prefix for resource names"
  type        = string
}

variable "create_backup_bucket" {
  description = "Create S3 bucket for backups"
  type        = bool
  default     = true
}

variable "create_assets_bucket" {
  description = "Create S3 bucket for static assets"
  type        = bool
  default     = true
}

variable "backup_bucket_versioning" {
  description = "Enable versioning for backup bucket"
  type        = bool
  default     = true
}

variable "assets_bucket_versioning" {
  description = "Enable versioning for assets bucket"
  type        = bool
  default     = false
}

variable "backup_bucket_lifecycle_enabled" {
  description = "Enable lifecycle management for backup bucket"
  type        = bool
  default     = true
}

variable "assets_bucket_lifecycle_enabled" {
  description = "Enable lifecycle management for assets bucket"
  type        = bool
  default     = true
}

variable "backup_retention_days" {
  description = "Number of days to retain backups"
  type        = number
  default     = 2555 # ~7 years
}

variable "assets_bucket_public_read" {
  description = "Allow public read access to assets bucket"
  type        = bool
  default     = false
}

variable "assets_bucket_cors_enabled" {
  description = "Enable CORS configuration for assets bucket"
  type        = bool
  default     = false
}

variable "assets_bucket_cors_origins" {
  description = "Allowed origins for CORS"
  type        = list(string)
  default     = ["*"]
}

variable "kms_key_arn" {
  description = "KMS key ARN for S3 encryption"
  type        = string
  default     = null
}

variable "enable_access_logging" {
  description = "Enable S3 access logging"
  type        = bool
  default     = true
}

variable "backup_notification_topic_arn" {
  description = "SNS topic ARN for backup bucket notifications"
  type        = string
  default     = null
}

variable "tags" {
  description = "Tags to apply to resources"
  type        = map(string)
  default     = {}
}