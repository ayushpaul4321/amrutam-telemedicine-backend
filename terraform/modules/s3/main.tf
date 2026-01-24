# S3 Module - Main Configuration
# Creates S3 buckets for backups and static assets

# S3 Bucket for backups
resource "aws_s3_bucket" "backup" {
  count = var.create_backup_bucket ? 1 : 0

  bucket = "${var.name_prefix}-backup-${random_id.bucket_suffix.hex}"

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-backup-bucket"
    Type = "s3-bucket"
    Purpose = "backup"
  })
}

# S3 Bucket for static assets
resource "aws_s3_bucket" "assets" {
  count = var.create_assets_bucket ? 1 : 0

  bucket = "${var.name_prefix}-assets-${random_id.bucket_suffix.hex}"

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-assets-bucket"
    Type = "s3-bucket"
    Purpose = "assets"
  })
}

# Random ID for bucket suffix to ensure uniqueness
resource "random_id" "bucket_suffix" {
  byte_length = 4
}

# S3 Bucket versioning for backup bucket
resource "aws_s3_bucket_versioning" "backup" {
  count = var.create_backup_bucket && var.backup_bucket_versioning ? 1 : 0

  bucket = aws_s3_bucket.backup[0].id
  versioning_configuration {
    status = "Enabled"
  }
}

# S3 Bucket versioning for assets bucket
resource "aws_s3_bucket_versioning" "assets" {
  count = var.create_assets_bucket && var.assets_bucket_versioning ? 1 : 0

  bucket = aws_s3_bucket.assets[0].id
  versioning_configuration {
    status = "Enabled"
  }
}

# S3 Bucket encryption for backup bucket
resource "aws_s3_bucket_server_side_encryption_configuration" "backup" {
  count = var.create_backup_bucket ? 1 : 0

  bucket = aws_s3_bucket.backup[0].id

  rule {
    apply_server_side_encryption_by_default {
      kms_master_key_id = var.kms_key_arn
      sse_algorithm     = var.kms_key_arn != null ? "aws:kms" : "AES256"
    }
    bucket_key_enabled = var.kms_key_arn != null
  }
}

# S3 Bucket encryption for assets bucket
resource "aws_s3_bucket_server_side_encryption_configuration" "assets" {
  count = var.create_assets_bucket ? 1 : 0

  bucket = aws_s3_bucket.assets[0].id

  rule {
    apply_server_side_encryption_by_default {
      kms_master_key_id = var.kms_key_arn
      sse_algorithm     = var.kms_key_arn != null ? "aws:kms" : "AES256"
    }
    bucket_key_enabled = var.kms_key_arn != null
  }
}

# S3 Bucket public access block for backup bucket
resource "aws_s3_bucket_public_access_block" "backup" {
  count = var.create_backup_bucket ? 1 : 0

  bucket = aws_s3_bucket.backup[0].id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# S3 Bucket public access block for assets bucket
resource "aws_s3_bucket_public_access_block" "assets" {
  count = var.create_assets_bucket ? 1 : 0

  bucket = aws_s3_bucket.assets[0].id

  block_public_acls       = !var.assets_bucket_public_read
  block_public_policy     = !var.assets_bucket_public_read
  ignore_public_acls      = !var.assets_bucket_public_read
  restrict_public_buckets = !var.assets_bucket_public_read
}

# S3 Bucket lifecycle configuration for backup bucket
resource "aws_s3_bucket_lifecycle_configuration" "backup" {
  count = var.create_backup_bucket && var.backup_bucket_lifecycle_enabled ? 1 : 0

  bucket = aws_s3_bucket.backup[0].id

  rule {
    id     = "backup_lifecycle"
    status = "Enabled"

    # Transition to IA after 30 days
    transition {
      days          = 30
      storage_class = "STANDARD_IA"
    }

    # Transition to Glacier after 90 days
    transition {
      days          = 90
      storage_class = "GLACIER"
    }

    # Transition to Deep Archive after 365 days
    transition {
      days          = 365
      storage_class = "DEEP_ARCHIVE"
    }

    # Delete after retention period
    expiration {
      days = var.backup_retention_days
    }

    # Clean up incomplete multipart uploads
    abort_incomplete_multipart_upload {
      days_after_initiation = 7
    }

    # Handle versioned objects
    noncurrent_version_transition {
      noncurrent_days = 30
      storage_class   = "STANDARD_IA"
    }

    noncurrent_version_transition {
      noncurrent_days = 90
      storage_class   = "GLACIER"
    }

    noncurrent_version_expiration {
      noncurrent_days = var.backup_retention_days
    }
  }
}

# S3 Bucket lifecycle configuration for assets bucket
resource "aws_s3_bucket_lifecycle_configuration" "assets" {
  count = var.create_assets_bucket && var.assets_bucket_lifecycle_enabled ? 1 : 0

  bucket = aws_s3_bucket.assets[0].id

  rule {
    id     = "assets_lifecycle"
    status = "Enabled"

    # Clean up incomplete multipart uploads
    abort_incomplete_multipart_upload {
      days_after_initiation = 7
    }

    # Handle versioned objects (if versioning is enabled)
    dynamic "noncurrent_version_expiration" {
      for_each = var.assets_bucket_versioning ? [1] : []
      content {
        noncurrent_days = 90
      }
    }
  }
}

# S3 Bucket notification for backup bucket
resource "aws_s3_bucket_notification" "backup" {
  count = var.create_backup_bucket && var.backup_notification_topic_arn != null ? 1 : 0

  bucket = aws_s3_bucket.backup[0].id

  topic {
    topic_arn = var.backup_notification_topic_arn
    events    = ["s3:ObjectCreated:*", "s3:ObjectRemoved:*"]
  }
}

# S3 Bucket policy for assets bucket (if public read is enabled)
resource "aws_s3_bucket_policy" "assets_public_read" {
  count = var.create_assets_bucket && var.assets_bucket_public_read ? 1 : 0

  bucket = aws_s3_bucket.assets[0].id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "PublicReadGetObject"
        Effect    = "Allow"
        Principal = "*"
        Action    = "s3:GetObject"
        Resource  = "${aws_s3_bucket.assets[0].arn}/*"
      }
    ]
  })

  depends_on = [aws_s3_bucket_public_access_block.assets]
}

# S3 Bucket CORS configuration for assets bucket
resource "aws_s3_bucket_cors_configuration" "assets" {
  count = var.create_assets_bucket && var.assets_bucket_cors_enabled ? 1 : 0

  bucket = aws_s3_bucket.assets[0].id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "HEAD"]
    allowed_origins = var.assets_bucket_cors_origins
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}

# S3 Bucket logging for backup bucket
resource "aws_s3_bucket_logging" "backup" {
  count = var.create_backup_bucket && var.enable_access_logging ? 1 : 0

  bucket = aws_s3_bucket.backup[0].id

  target_bucket = aws_s3_bucket.access_logs[0].id
  target_prefix = "backup-bucket-logs/"
}

# S3 Bucket logging for assets bucket
resource "aws_s3_bucket_logging" "assets" {
  count = var.create_assets_bucket && var.enable_access_logging ? 1 : 0

  bucket = aws_s3_bucket.assets[0].id

  target_bucket = aws_s3_bucket.access_logs[0].id
  target_prefix = "assets-bucket-logs/"
}

# S3 Bucket for access logs
resource "aws_s3_bucket" "access_logs" {
  count = var.enable_access_logging ? 1 : 0

  bucket = "${var.name_prefix}-access-logs-${random_id.bucket_suffix.hex}"

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-access-logs-bucket"
    Type = "s3-bucket"
    Purpose = "access-logs"
  })
}

# S3 Bucket public access block for access logs bucket
resource "aws_s3_bucket_public_access_block" "access_logs" {
  count = var.enable_access_logging ? 1 : 0

  bucket = aws_s3_bucket.access_logs[0].id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# S3 Bucket lifecycle configuration for access logs bucket
resource "aws_s3_bucket_lifecycle_configuration" "access_logs" {
  count = var.enable_access_logging ? 1 : 0

  bucket = aws_s3_bucket.access_logs[0].id

  rule {
    id     = "access_logs_lifecycle"
    status = "Enabled"

    expiration {
      days = 90
    }

    abort_incomplete_multipart_upload {
      days_after_initiation = 7
    }
  }
}