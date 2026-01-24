# Secrets Module Variables

variable "name_prefix" {
  description = "Prefix for resource names"
  type        = string
}

variable "kms_key_arn" {
  description = "KMS key ARN for secrets encryption"
  type        = string
}

variable "recovery_window_in_days" {
  description = "Number of days to retain deleted secrets"
  type        = number
  default     = 30
  validation {
    condition     = var.recovery_window_in_days >= 7 && var.recovery_window_in_days <= 30
    error_message = "Recovery window must be between 7 and 30 days."
  }
}

# Database secrets
variable "database_username" {
  description = "Database master username"
  type        = string
}

variable "database_password" {
  description = "Database master password"
  type        = string
  sensitive   = true
}

variable "database_host" {
  description = "Database host endpoint"
  type        = string
}

variable "database_name" {
  description = "Database name"
  type        = string
}

# Redis secrets
variable "redis_auth_token" {
  description = "Redis authentication token"
  type        = string
  sensitive   = true
}

variable "redis_endpoint" {
  description = "Redis endpoint"
  type        = string
}

# Application secrets
variable "jwt_secret" {
  description = "JWT signing secret"
  type        = string
  sensitive   = true
}

variable "jwt_refresh_secret" {
  description = "JWT refresh token secret"
  type        = string
  sensitive   = true
}

variable "encryption_key" {
  description = "General encryption key"
  type        = string
  sensitive   = true
}

variable "phi_encryption_key" {
  description = "PHI encryption key"
  type        = string
  sensitive   = true
}

variable "audit_encryption_key" {
  description = "Audit log encryption key"
  type        = string
  sensitive   = true
}

# SMTP secrets (optional)
variable "create_smtp_secret" {
  description = "Create SMTP configuration secret"
  type        = bool
  default     = false
}

variable "smtp_host" {
  description = "SMTP server host"
  type        = string
  default     = ""
}

variable "smtp_port" {
  description = "SMTP server port"
  type        = number
  default     = 587
}

variable "smtp_username" {
  description = "SMTP username"
  type        = string
  default     = ""
  sensitive   = true
}

variable "smtp_password" {
  description = "SMTP password"
  type        = string
  default     = ""
  sensitive   = true
}

variable "smtp_from_email" {
  description = "SMTP from email address"
  type        = string
  default     = ""
}

variable "smtp_from_name" {
  description = "SMTP from name"
  type        = string
  default     = ""
}

# External API secrets (optional)
variable "create_external_api_secret" {
  description = "Create external API secrets"
  type        = bool
  default     = false
}

variable "external_api_secrets" {
  description = "Map of external API secrets"
  type        = map(string)
  default     = {}
  sensitive   = true
}

# TLS secrets (optional)
variable "create_tls_secret" {
  description = "Create TLS certificates secret"
  type        = bool
  default     = false
}

variable "tls_server_cert" {
  description = "TLS server certificate"
  type        = string
  default     = ""
  sensitive   = true
}

variable "tls_server_key" {
  description = "TLS server private key"
  type        = string
  default     = ""
  sensitive   = true
}

variable "tls_ca_cert" {
  description = "TLS CA certificate"
  type        = string
  default     = ""
  sensitive   = true
}

# Secret rotation settings
variable "enable_database_rotation" {
  description = "Enable automatic database password rotation"
  type        = bool
  default     = false
}

variable "database_rotation_lambda_arn" {
  description = "Lambda ARN for database password rotation"
  type        = string
  default     = null
}

variable "database_rotation_days" {
  description = "Days between database password rotations"
  type        = number
  default     = 30
}

variable "enable_redis_rotation" {
  description = "Enable automatic Redis auth token rotation"
  type        = bool
  default     = false
}

variable "redis_rotation_lambda_arn" {
  description = "Lambda ARN for Redis auth token rotation"
  type        = string
  default     = null
}

variable "redis_rotation_days" {
  description = "Days between Redis auth token rotations"
  type        = number
  default     = 30
}

variable "enable_application_rotation" {
  description = "Enable automatic application secrets rotation"
  type        = bool
  default     = false
}

variable "application_rotation_lambda_arn" {
  description = "Lambda ARN for application secrets rotation"
  type        = string
  default     = null
}

variable "application_rotation_days" {
  description = "Days between application secrets rotations"
  type        = number
  default     = 90
}

# Monitoring and logging
variable "enable_access_logging" {
  description = "Enable secret access logging"
  type        = bool
  default     = true
}

variable "log_retention_days" {
  description = "CloudWatch log retention period in days"
  type        = number
  default     = 30
}

variable "alarm_actions" {
  description = "List of ARNs to notify when alarm triggers"
  type        = list(string)
  default     = []
}

variable "tags" {
  description = "Tags to apply to resources"
  type        = map(string)
  default     = {}
}