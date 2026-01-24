#!/bin/bash

# Setup Terraform Backend Resources
# This script creates the S3 bucket and DynamoDB table for Terraform state management

set -e

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_NAME="amrutam-telemedicine"
AWS_REGION="us-west-2"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

show_usage() {
    echo "Usage: $0 <environment>"
    echo ""
    echo "Environments:"
    echo "  dev     - Development environment"
    echo "  staging - Staging environment"
    echo "  prod    - Production environment"
    echo ""
    echo "This script will create:"
    echo "  - S3 bucket for Terraform state"
    echo "  - DynamoDB table for state locking"
    echo "  - Proper IAM policies and encryption"
}

check_prerequisites() {
    log_info "Checking prerequisites..."
    
    # Check if AWS CLI is installed
    if ! command -v aws &> /dev/null; then
        log_error "AWS CLI is not installed. Please install AWS CLI first."
        exit 1
    fi
    
    # Check AWS credentials
    if ! aws sts get-caller-identity &> /dev/null; then
        log_error "AWS credentials are not configured. Please configure AWS CLI first."
        exit 1
    fi
    
    # Get AWS account ID
    AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
    log_info "AWS Account ID: $AWS_ACCOUNT_ID"
    
    log_success "Prerequisites check passed"
}

create_s3_bucket() {
    local env=$1
    local bucket_name="${PROJECT_NAME}-terraform-state-${env}"
    
    log_info "Creating S3 bucket: $bucket_name"
    
    # Check if bucket already exists
    if aws s3api head-bucket --bucket "$bucket_name" 2>/dev/null; then
        log_warning "S3 bucket $bucket_name already exists"
        return 0
    fi
    
    # Create bucket
    if [[ "$AWS_REGION" == "us-east-1" ]]; then
        aws s3api create-bucket --bucket "$bucket_name" --region "$AWS_REGION"
    else
        aws s3api create-bucket \
            --bucket "$bucket_name" \
            --region "$AWS_REGION" \
            --create-bucket-configuration LocationConstraint="$AWS_REGION"
    fi
    
    # Enable versioning
    aws s3api put-bucket-versioning \
        --bucket "$bucket_name" \
        --versioning-configuration Status=Enabled
    
    # Enable server-side encryption
    aws s3api put-bucket-encryption \
        --bucket "$bucket_name" \
        --server-side-encryption-configuration '{
            "Rules": [
                {
                    "ApplyServerSideEncryptionByDefault": {
                        "SSEAlgorithm": "AES256"
                    },
                    "BucketKeyEnabled": true
                }
            ]
        }'
    
    # Block public access
    aws s3api put-public-access-block \
        --bucket "$bucket_name" \
        --public-access-block-configuration \
        BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
    
    # Enable lifecycle policy to clean up old versions
    aws s3api put-bucket-lifecycle-configuration \
        --bucket "$bucket_name" \
        --lifecycle-configuration '{
            "Rules": [
                {
                    "ID": "DeleteOldVersions",
                    "Status": "Enabled",
                    "NoncurrentVersionExpiration": {
                        "NoncurrentDays": 90
                    },
                    "AbortIncompleteMultipartUpload": {
                        "DaysAfterInitiation": 7
                    }
                }
            ]
        }'
    
    log_success "S3 bucket $bucket_name created and configured"
}

create_dynamodb_table() {
    local env=$1
    local table_name="${PROJECT_NAME}-terraform-locks-${env}"
    
    log_info "Creating DynamoDB table: $table_name"
    
    # Check if table already exists
    if aws dynamodb describe-table --table-name "$table_name" &>/dev/null; then
        log_warning "DynamoDB table $table_name already exists"
        return 0
    fi
    
    # Create table
    aws dynamodb create-table \
        --table-name "$table_name" \
        --attribute-definitions AttributeName=LockID,AttributeType=S \
        --key-schema AttributeName=LockID,KeyType=HASH \
        --provisioned-throughput ReadCapacityUnits=5,WriteCapacityUnits=5 \
        --region "$AWS_REGION"
    
    # Wait for table to be active
    log_info "Waiting for DynamoDB table to be active..."
    aws dynamodb wait table-exists --table-name "$table_name" --region "$AWS_REGION"
    
    # Enable point-in-time recovery
    aws dynamodb update-continuous-backups \
        --table-name "$table_name" \
        --point-in-time-recovery-specification PointInTimeRecoveryEnabled=true \
        --region "$AWS_REGION"
    
    log_success "DynamoDB table $table_name created and configured"
}

create_backend_resources() {
    local env=$1
    
    log_info "Setting up Terraform backend resources for environment: $env"
    
    create_s3_bucket "$env"
    create_dynamodb_table "$env"
    
    log_success "Backend resources created successfully for environment: $env"
    
    # Display configuration
    echo ""
    log_info "Backend configuration for $env environment:"
    echo "bucket         = \"${PROJECT_NAME}-terraform-state-${env}\""
    echo "key            = \"${env}/terraform.tfstate\""
    echo "region         = \"${AWS_REGION}\""
    echo "encrypt        = true"
    echo "dynamodb_table = \"${PROJECT_NAME}-terraform-locks-${env}\""
}

# Main script
main() {
    local env=$1
    
    # Validate inputs
    if [[ -z "$env" ]]; then
        log_error "Environment is required"
        show_usage
        exit 1
    fi
    
    if [[ ! "$env" =~ ^(dev|staging|prod)$ ]]; then
        log_error "Invalid environment: $env"
        show_usage
        exit 1
    fi
    
    # Check prerequisites
    check_prerequisites
    
    # Create backend resources
    create_backend_resources "$env"
}

# Run main function with all arguments
main "$@"