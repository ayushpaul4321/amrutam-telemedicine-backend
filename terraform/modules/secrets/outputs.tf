# Secrets Module Outputs

output "database_secret_arn" {
  description = "ARN of the database secret"
  value       = aws_secretsmanager_secret.database.arn
}

output "database_secret_name" {
  description = "Name of the database secret"
  value       = aws_secretsmanager_secret.database.name
}

output "redis_secret_arn" {
  description = "ARN of the Redis secret"
  value       = aws_secretsmanager_secret.redis.arn
}

output "redis_secret_name" {
  description = "Name of the Redis secret"
  value       = aws_secretsmanager_secret.redis.name
}

output "application_secret_arn" {
  description = "ARN of the application secret"
  value       = aws_secretsmanager_secret.application.arn
}

output "application_secret_name" {
  description = "Name of the application secret"
  value       = aws_secretsmanager_secret.application.name
}

output "smtp_secret_arn" {
  description = "ARN of the SMTP secret"
  value       = var.create_smtp_secret ? aws_secretsmanager_secret.smtp[0].arn : null
}

output "smtp_secret_name" {
  description = "Name of the SMTP secret"
  value       = var.create_smtp_secret ? aws_secretsmanager_secret.smtp[0].name : null
}

output "external_apis_secret_arn" {
  description = "ARN of the external APIs secret"
  value       = var.create_external_api_secret ? aws_secretsmanager_secret.external_apis[0].arn : null
}

output "external_apis_secret_name" {
  description = "Name of the external APIs secret"
  value       = var.create_external_api_secret ? aws_secretsmanager_secret.external_apis[0].name : null
}

output "tls_certificates_secret_arn" {
  description = "ARN of the TLS certificates secret"
  value       = var.create_tls_secret ? aws_secretsmanager_secret.tls_certificates[0].arn : null
}

output "tls_certificates_secret_name" {
  description = "Name of the TLS certificates secret"
  value       = var.create_tls_secret ? aws_secretsmanager_secret.tls_certificates[0].name : null
}

output "secret_arns" {
  description = "Map of all secret ARNs"
  value = {
    database      = aws_secretsmanager_secret.database.arn
    redis         = aws_secretsmanager_secret.redis.arn
    application   = aws_secretsmanager_secret.application.arn
    smtp          = var.create_smtp_secret ? aws_secretsmanager_secret.smtp[0].arn : null
    external_apis = var.create_external_api_secret ? aws_secretsmanager_secret.external_apis[0].arn : null
    tls_certificates = var.create_tls_secret ? aws_secretsmanager_secret.tls_certificates[0].arn : null
  }
}

output "secret_names" {
  description = "Map of all secret names"
  value = {
    database      = aws_secretsmanager_secret.database.name
    redis         = aws_secretsmanager_secret.redis.name
    application   = aws_secretsmanager_secret.application.name
    smtp          = var.create_smtp_secret ? aws_secretsmanager_secret.smtp[0].name : null
    external_apis = var.create_external_api_secret ? aws_secretsmanager_secret.external_apis[0].name : null
    tls_certificates = var.create_tls_secret ? aws_secretsmanager_secret.tls_certificates[0].name : null
  }
}

output "cloudwatch_log_group_name" {
  description = "Name of the CloudWatch log group for secrets access"
  value       = var.enable_access_logging ? aws_cloudwatch_log_group.secrets_access[0].name : null
}

output "cloudwatch_log_group_arn" {
  description = "ARN of the CloudWatch log group for secrets access"
  value       = var.enable_access_logging ? aws_cloudwatch_log_group.secrets_access[0].arn : null
}