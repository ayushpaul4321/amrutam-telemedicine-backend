# S3 Module Outputs

output "backup_bucket_id" {
  description = "ID of the backup S3 bucket"
  value       = var.create_backup_bucket ? aws_s3_bucket.backup[0].id : null
}

output "backup_bucket_name" {
  description = "Name of the backup S3 bucket"
  value       = var.create_backup_bucket ? aws_s3_bucket.backup[0].bucket : null
}

output "backup_bucket_arn" {
  description = "ARN of the backup S3 bucket"
  value       = var.create_backup_bucket ? aws_s3_bucket.backup[0].arn : null
}

output "backup_bucket_domain_name" {
  description = "Domain name of the backup S3 bucket"
  value       = var.create_backup_bucket ? aws_s3_bucket.backup[0].bucket_domain_name : null
}

output "backup_bucket_regional_domain_name" {
  description = "Regional domain name of the backup S3 bucket"
  value       = var.create_backup_bucket ? aws_s3_bucket.backup[0].bucket_regional_domain_name : null
}

output "assets_bucket_id" {
  description = "ID of the assets S3 bucket"
  value       = var.create_assets_bucket ? aws_s3_bucket.assets[0].id : null
}

output "assets_bucket_name" {
  description = "Name of the assets S3 bucket"
  value       = var.create_assets_bucket ? aws_s3_bucket.assets[0].bucket : null
}

output "assets_bucket_arn" {
  description = "ARN of the assets S3 bucket"
  value       = var.create_assets_bucket ? aws_s3_bucket.assets[0].arn : null
}

output "assets_bucket_domain_name" {
  description = "Domain name of the assets S3 bucket"
  value       = var.create_assets_bucket ? aws_s3_bucket.assets[0].bucket_domain_name : null
}

output "assets_bucket_regional_domain_name" {
  description = "Regional domain name of the assets S3 bucket"
  value       = var.create_assets_bucket ? aws_s3_bucket.assets[0].bucket_regional_domain_name : null
}

output "access_logs_bucket_id" {
  description = "ID of the access logs S3 bucket"
  value       = var.enable_access_logging ? aws_s3_bucket.access_logs[0].id : null
}

output "access_logs_bucket_name" {
  description = "Name of the access logs S3 bucket"
  value       = var.enable_access_logging ? aws_s3_bucket.access_logs[0].bucket : null
}

output "access_logs_bucket_arn" {
  description = "ARN of the access logs S3 bucket"
  value       = var.enable_access_logging ? aws_s3_bucket.access_logs[0].arn : null
}

output "bucket_names" {
  description = "Map of all bucket names"
  value = {
    backup      = var.create_backup_bucket ? aws_s3_bucket.backup[0].bucket : null
    assets      = var.create_assets_bucket ? aws_s3_bucket.assets[0].bucket : null
    access_logs = var.enable_access_logging ? aws_s3_bucket.access_logs[0].bucket : null
  }
}

output "bucket_arns" {
  description = "Map of all bucket ARNs"
  value = {
    backup      = var.create_backup_bucket ? aws_s3_bucket.backup[0].arn : null
    assets      = var.create_assets_bucket ? aws_s3_bucket.assets[0].arn : null
    access_logs = var.enable_access_logging ? aws_s3_bucket.access_logs[0].arn : null
  }
}