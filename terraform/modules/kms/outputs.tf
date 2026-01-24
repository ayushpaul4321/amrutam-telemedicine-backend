# KMS Module Outputs

output "rds_key_id" {
  description = "ID of the RDS KMS key"
  value       = var.create_rds_key ? aws_kms_key.rds[0].key_id : null
}

output "rds_key_arn" {
  description = "ARN of the RDS KMS key"
  value       = var.create_rds_key ? aws_kms_key.rds[0].arn : null
}

output "rds_key_alias" {
  description = "Alias of the RDS KMS key"
  value       = var.create_rds_key ? aws_kms_alias.rds[0].name : null
}

output "s3_key_id" {
  description = "ID of the S3 KMS key"
  value       = var.create_s3_key ? aws_kms_key.s3[0].key_id : null
}

output "s3_key_arn" {
  description = "ARN of the S3 KMS key"
  value       = var.create_s3_key ? aws_kms_key.s3[0].arn : null
}

output "s3_key_alias" {
  description = "Alias of the S3 KMS key"
  value       = var.create_s3_key ? aws_kms_alias.s3[0].name : null
}

output "secrets_key_id" {
  description = "ID of the Secrets Manager KMS key"
  value       = var.create_secrets_key ? aws_kms_key.secrets[0].key_id : null
}

output "secrets_key_arn" {
  description = "ARN of the Secrets Manager KMS key"
  value       = var.create_secrets_key ? aws_kms_key.secrets[0].arn : null
}

output "secrets_key_alias" {
  description = "Alias of the Secrets Manager KMS key"
  value       = var.create_secrets_key ? aws_kms_alias.secrets[0].name : null
}

output "eks_key_id" {
  description = "ID of the EKS KMS key"
  value       = var.create_eks_key ? aws_kms_key.eks[0].key_id : null
}

output "eks_key_arn" {
  description = "ARN of the EKS KMS key"
  value       = var.create_eks_key ? aws_kms_key.eks[0].arn : null
}

output "eks_key_alias" {
  description = "Alias of the EKS KMS key"
  value       = var.create_eks_key ? aws_kms_alias.eks[0].name : null
}

output "cloudwatch_key_id" {
  description = "ID of the CloudWatch Logs KMS key"
  value       = var.create_cloudwatch_key ? aws_kms_key.cloudwatch[0].key_id : null
}

output "cloudwatch_key_arn" {
  description = "ARN of the CloudWatch Logs KMS key"
  value       = var.create_cloudwatch_key ? aws_kms_key.cloudwatch[0].arn : null
}

output "cloudwatch_key_alias" {
  description = "Alias of the CloudWatch Logs KMS key"
  value       = var.create_cloudwatch_key ? aws_kms_alias.cloudwatch[0].name : null
}

output "elasticache_key_id" {
  description = "ID of the ElastiCache KMS key"
  value       = var.create_elasticache_key ? aws_kms_key.elasticache[0].key_id : null
}

output "elasticache_key_arn" {
  description = "ARN of the ElastiCache KMS key"
  value       = var.create_elasticache_key ? aws_kms_key.elasticache[0].arn : null
}

output "elasticache_key_alias" {
  description = "Alias of the ElastiCache KMS key"
  value       = var.create_elasticache_key ? aws_kms_alias.elasticache[0].name : null
}

output "sns_key_id" {
  description = "ID of the SNS KMS key"
  value       = var.create_sns_key ? aws_kms_key.sns[0].key_id : null
}

output "sns_key_arn" {
  description = "ARN of the SNS KMS key"
  value       = var.create_sns_key ? aws_kms_key.sns[0].arn : null
}

output "sns_key_alias" {
  description = "Alias of the SNS KMS key"
  value       = var.create_sns_key ? aws_kms_alias.sns[0].name : null
}

output "key_arns" {
  description = "Map of all KMS key ARNs"
  value = {
    rds         = var.create_rds_key ? aws_kms_key.rds[0].arn : null
    s3          = var.create_s3_key ? aws_kms_key.s3[0].arn : null
    secrets     = var.create_secrets_key ? aws_kms_key.secrets[0].arn : null
    eks         = var.create_eks_key ? aws_kms_key.eks[0].arn : null
    cloudwatch  = var.create_cloudwatch_key ? aws_kms_key.cloudwatch[0].arn : null
    elasticache = var.create_elasticache_key ? aws_kms_key.elasticache[0].arn : null
    sns         = var.create_sns_key ? aws_kms_key.sns[0].arn : null
  }
}

output "key_ids" {
  description = "Map of all KMS key IDs"
  value = {
    rds         = var.create_rds_key ? aws_kms_key.rds[0].key_id : null
    s3          = var.create_s3_key ? aws_kms_key.s3[0].key_id : null
    secrets     = var.create_secrets_key ? aws_kms_key.secrets[0].key_id : null
    eks         = var.create_eks_key ? aws_kms_key.eks[0].key_id : null
    cloudwatch  = var.create_cloudwatch_key ? aws_kms_key.cloudwatch[0].key_id : null
    elasticache = var.create_elasticache_key ? aws_kms_key.elasticache[0].key_id : null
    sns         = var.create_sns_key ? aws_kms_key.sns[0].key_id : null
  }
}