# Secrets Module - Main Configuration
# Creates AWS Secrets Manager secrets for application configuration

# Database secrets
resource "aws_secretsmanager_secret" "database" {
  name                    = "${var.name_prefix}/database"
  description             = "Database connection secrets for ${var.name_prefix}"
  kms_key_id             = var.kms_key_arn
  recovery_window_in_days = var.recovery_window_in_days

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-database-secret"
    Type = "secrets-manager-secret"
    Category = "database"
  })
}

resource "aws_secretsmanager_secret_version" "database" {
  secret_id = aws_secretsmanager_secret.database.id
  secret_string = jsonencode({
    username = var.database_username
    password = var.database_password
    host     = var.database_host
    port     = 5432
    dbname   = var.database_name
    engine   = "postgres"
    connection_string = "postgresql://${var.database_username}:${var.database_password}@${var.database_host}:5432/${var.database_name}"
  })

  lifecycle {
    ignore_changes = [secret_string]
  }
}

# Redis secrets
resource "aws_secretsmanager_secret" "redis" {
  name                    = "${var.name_prefix}/redis"
  description             = "Redis connection secrets for ${var.name_prefix}"
  kms_key_id             = var.kms_key_arn
  recovery_window_in_days = var.recovery_window_in_days

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis-secret"
    Type = "secrets-manager-secret"
    Category = "cache"
  })
}

resource "aws_secretsmanager_secret_version" "redis" {
  secret_id = aws_secretsmanager_secret.redis.id
  secret_string = jsonencode({
    auth_token = var.redis_auth_token
    endpoint   = var.redis_endpoint
    port       = 6379
    connection_string = "redis://:${var.redis_auth_token}@${var.redis_endpoint}:6379"
  })

  lifecycle {
    ignore_changes = [secret_string]
  }
}

# Application secrets
resource "aws_secretsmanager_secret" "application" {
  name                    = "${var.name_prefix}/application"
  description             = "Application secrets for ${var.name_prefix}"
  kms_key_id             = var.kms_key_arn
  recovery_window_in_days = var.recovery_window_in_days

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-application-secret"
    Type = "secrets-manager-secret"
    Category = "application"
  })
}

resource "aws_secretsmanager_secret_version" "application" {
  secret_id = aws_secretsmanager_secret.application.id
  secret_string = jsonencode({
    jwt_secret             = var.jwt_secret
    jwt_refresh_secret     = var.jwt_refresh_secret
    encryption_key         = var.encryption_key
    phi_encryption_key     = var.phi_encryption_key
    audit_encryption_key   = var.audit_encryption_key
  })

  lifecycle {
    ignore_changes = [secret_string]
  }
}

# SMTP secrets (optional)
resource "aws_secretsmanager_secret" "smtp" {
  count = var.create_smtp_secret ? 1 : 0

  name                    = "${var.name_prefix}/smtp"
  description             = "SMTP configuration secrets for ${var.name_prefix}"
  kms_key_id             = var.kms_key_arn
  recovery_window_in_days = var.recovery_window_in_days

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-smtp-secret"
    Type = "secrets-manager-secret"
    Category = "smtp"
  })
}

resource "aws_secretsmanager_secret_version" "smtp" {
  count = var.create_smtp_secret ? 1 : 0

  secret_id = aws_secretsmanager_secret.smtp[0].id
  secret_string = jsonencode({
    host     = var.smtp_host
    port     = var.smtp_port
    username = var.smtp_username
    password = var.smtp_password
    from_email = var.smtp_from_email
    from_name  = var.smtp_from_name
  })

  lifecycle {
    ignore_changes = [secret_string]
  }
}

# External API secrets (optional)
resource "aws_secretsmanager_secret" "external_apis" {
  count = var.create_external_api_secret ? 1 : 0

  name                    = "${var.name_prefix}/external-apis"
  description             = "External API secrets for ${var.name_prefix}"
  kms_key_id             = var.kms_key_arn
  recovery_window_in_days = var.recovery_window_in_days

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-external-apis-secret"
    Type = "secrets-manager-secret"
    Category = "external-apis"
  })
}

resource "aws_secretsmanager_secret_version" "external_apis" {
  count = var.create_external_api_secret ? 1 : 0

  secret_id = aws_secretsmanager_secret.external_apis[0].id
  secret_string = jsonencode(var.external_api_secrets)

  lifecycle {
    ignore_changes = [secret_string]
  }
}

# TLS certificates secret (optional)
resource "aws_secretsmanager_secret" "tls_certificates" {
  count = var.create_tls_secret ? 1 : 0

  name                    = "${var.name_prefix}/tls-certificates"
  description             = "TLS certificates for ${var.name_prefix}"
  kms_key_id             = var.kms_key_arn
  recovery_window_in_days = var.recovery_window_in_days

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-tls-certificates-secret"
    Type = "secrets-manager-secret"
    Category = "tls"
  })
}

resource "aws_secretsmanager_secret_version" "tls_certificates" {
  count = var.create_tls_secret ? 1 : 0

  secret_id = aws_secretsmanager_secret.tls_certificates[0].id
  secret_string = jsonencode({
    server_cert = var.tls_server_cert
    server_key  = var.tls_server_key
    ca_cert     = var.tls_ca_cert
  })

  lifecycle {
    ignore_changes = [secret_string]
  }
}

# Secret rotation for database password (optional)
resource "aws_secretsmanager_secret_rotation" "database" {
  count = var.enable_database_rotation ? 1 : 0

  secret_id           = aws_secretsmanager_secret.database.id
  rotation_lambda_arn = var.database_rotation_lambda_arn

  rotation_rules {
    automatically_after_days = var.database_rotation_days
  }

  depends_on = [aws_secretsmanager_secret_version.database]
}

# Secret rotation for Redis auth token (optional)
resource "aws_secretsmanager_secret_rotation" "redis" {
  count = var.enable_redis_rotation ? 1 : 0

  secret_id           = aws_secretsmanager_secret.redis.id
  rotation_lambda_arn = var.redis_rotation_lambda_arn

  rotation_rules {
    automatically_after_days = var.redis_rotation_days
  }

  depends_on = [aws_secretsmanager_secret_version.redis]
}

# Secret rotation for application secrets (optional)
resource "aws_secretsmanager_secret_rotation" "application" {
  count = var.enable_application_rotation ? 1 : 0

  secret_id           = aws_secretsmanager_secret.application.id
  rotation_lambda_arn = var.application_rotation_lambda_arn

  rotation_rules {
    automatically_after_days = var.application_rotation_days
  }

  depends_on = [aws_secretsmanager_secret_version.application]
}

# CloudWatch Log Group for secret access logging
resource "aws_cloudwatch_log_group" "secrets_access" {
  count = var.enable_access_logging ? 1 : 0

  name              = "/aws/secretsmanager/${var.name_prefix}"
  retention_in_days = var.log_retention_days

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-secrets-access-logs"
    Type = "cloudwatch-log-group"
  })
}

# CloudWatch Metric Filter for secret access monitoring
resource "aws_cloudwatch_log_metric_filter" "secret_access" {
  count = var.enable_access_logging ? 1 : 0

  name           = "${var.name_prefix}-secret-access-count"
  log_group_name = aws_cloudwatch_log_group.secrets_access[0].name
  pattern        = "[timestamp, request_id, event_name=\"GetSecretValue\", ...]"

  metric_transformation {
    name      = "SecretAccessCount"
    namespace = "AWS/SecretsManager/Custom"
    value     = "1"
    default_value = "0"

    dimensions = {
      Environment = var.name_prefix
    }
  }
}

# CloudWatch Alarm for unusual secret access patterns
resource "aws_cloudwatch_metric_alarm" "unusual_secret_access" {
  count = var.enable_access_logging && length(var.alarm_actions) > 0 ? 1 : 0

  alarm_name          = "${var.name_prefix}-unusual-secret-access"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "SecretAccessCount"
  namespace           = "AWS/SecretsManager/Custom"
  period              = "300"
  statistic           = "Sum"
  threshold           = "100"
  alarm_description   = "This metric monitors unusual secret access patterns"
  alarm_actions       = var.alarm_actions

  dimensions = {
    Environment = var.name_prefix
  }

  tags = var.tags
}