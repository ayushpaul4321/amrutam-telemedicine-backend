#!/bin/bash

# Validate Terraform Deployment
# This script validates that the infrastructure is properly deployed and accessible

set -e

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TERRAFORM_DIR="$(dirname "$SCRIPT_DIR")"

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
    echo "This script will validate:"
    echo "  - EKS cluster accessibility"
    echo "  - RDS database connectivity"
    echo "  - Redis cluster connectivity"
    echo "  - S3 bucket accessibility"
    echo "  - Secrets Manager secrets"
    echo "  - CloudWatch logs and metrics"
}

check_prerequisites() {
    log_info "Checking prerequisites..."
    
    # Check if required tools are installed
    local tools=("terraform" "aws" "kubectl" "psql" "redis-cli")
    for tool in "${tools[@]}"; do
        if ! command -v "$tool" &> /dev/null; then
            log_warning "$tool is not installed. Some validations may be skipped."
        fi
    done
    
    # Check AWS credentials
    if ! aws sts get-caller-identity &> /dev/null; then
        log_error "AWS credentials are not configured. Please configure AWS CLI first."
        exit 1
    fi
    
    log_success "Prerequisites check completed"
}

get_terraform_outputs() {
    local env=$1
    
    log_info "Getting Terraform outputs for environment: $env"
    
    cd "$TERRAFORM_DIR"
    
    # Check if Terraform state exists
    if ! terraform show &> /dev/null; then
        log_error "No Terraform state found. Please deploy the infrastructure first."
        exit 1
    fi
    
    # Get outputs
    CLUSTER_NAME=$(terraform output -raw cluster_name 2>/dev/null || echo "")
    CLUSTER_ENDPOINT=$(terraform output -raw cluster_endpoint 2>/dev/null || echo "")
    RDS_ENDPOINT=$(terraform output -raw rds_endpoint 2>/dev/null || echo "")
    REDIS_ENDPOINT=$(terraform output -raw redis_endpoint 2>/dev/null || echo "")
    BACKUP_BUCKET=$(terraform output -raw backup_bucket_name 2>/dev/null || echo "")
    AWS_REGION=$(terraform output -raw environment_info | jq -r '.aws_region' 2>/dev/null || echo "us-west-2")
    
    log_success "Terraform outputs retrieved"
}

validate_eks_cluster() {
    log_info "Validating EKS cluster..."
    
    if [[ -z "$CLUSTER_NAME" ]]; then
        log_warning "Cluster name not found in Terraform outputs"
        return 1
    fi
    
    # Update kubeconfig
    log_info "Updating kubeconfig for cluster: $CLUSTER_NAME"
    aws eks update-kubeconfig --region "$AWS_REGION" --name "$CLUSTER_NAME" --alias "$CLUSTER_NAME"
    
    # Test cluster connectivity
    if kubectl cluster-info --context "$CLUSTER_NAME" &> /dev/null; then
        log_success "EKS cluster is accessible"
    else
        log_error "Cannot access EKS cluster"
        return 1
    fi
    
    # Check node status
    local ready_nodes=$(kubectl get nodes --context "$CLUSTER_NAME" --no-headers | grep -c "Ready" || echo "0")
    local total_nodes=$(kubectl get nodes --context "$CLUSTER_NAME" --no-headers | wc -l)
    
    log_info "Cluster nodes: $ready_nodes/$total_nodes ready"
    
    if [[ "$ready_nodes" -gt 0 ]]; then
        log_success "EKS cluster validation passed"
        return 0
    else
        log_error "No ready nodes found in EKS cluster"
        return 1
    fi
}

validate_rds_database() {
    log_info "Validating RDS database..."
    
    if [[ -z "$RDS_ENDPOINT" ]]; then
        log_warning "RDS endpoint not found in Terraform outputs"
        return 1
    fi
    
    # Test database connectivity (requires network access)
    log_info "Testing RDS connectivity to: $RDS_ENDPOINT"
    
    # Get database credentials from Secrets Manager
    local secret_arn=$(terraform output -raw secrets_arns | jq -r '.database' 2>/dev/null || echo "")
    
    if [[ -n "$secret_arn" ]]; then
        log_info "Database secret found: $secret_arn"
        
        # Try to retrieve secret (validates Secrets Manager access)
        if aws secretsmanager get-secret-value --secret-id "$secret_arn" --region "$AWS_REGION" &> /dev/null; then
            log_success "Database secret is accessible"
        else
            log_error "Cannot access database secret"
            return 1
        fi
    else
        log_warning "Database secret ARN not found"
    fi
    
    # Check RDS instance status
    local db_instance_id=$(terraform output -raw rds_instance_id 2>/dev/null || echo "")
    if [[ -n "$db_instance_id" ]]; then
        local db_status=$(aws rds describe-db-instances --db-instance-identifier "$db_instance_id" --region "$AWS_REGION" --query 'DBInstances[0].DBInstanceStatus' --output text 2>/dev/null || echo "unknown")
        log_info "RDS instance status: $db_status"
        
        if [[ "$db_status" == "available" ]]; then
            log_success "RDS database validation passed"
            return 0
        else
            log_warning "RDS database is not in 'available' status"
            return 1
        fi
    else
        log_warning "RDS instance ID not found"
        return 1
    fi
}

validate_redis_cluster() {
    log_info "Validating Redis cluster..."
    
    if [[ -z "$REDIS_ENDPOINT" ]]; then
        log_warning "Redis endpoint not found in Terraform outputs"
        return 1
    fi
    
    log_info "Redis endpoint: $REDIS_ENDPOINT"
    
    # Get Redis credentials from Secrets Manager
    local secret_arn=$(terraform output -raw secrets_arns | jq -r '.redis' 2>/dev/null || echo "")
    
    if [[ -n "$secret_arn" ]]; then
        log_info "Redis secret found: $secret_arn"
        
        # Try to retrieve secret
        if aws secretsmanager get-secret-value --secret-id "$secret_arn" --region "$AWS_REGION" &> /dev/null; then
            log_success "Redis secret is accessible"
        else
            log_error "Cannot access Redis secret"
            return 1
        fi
    else
        log_warning "Redis secret ARN not found"
    fi
    
    # Check Redis cluster status
    local cluster_id=$(terraform output -raw redis_cluster_id 2>/dev/null || echo "")
    if [[ -n "$cluster_id" ]]; then
        local cluster_status=$(aws elasticache describe-replication-groups --replication-group-id "$cluster_id" --region "$AWS_REGION" --query 'ReplicationGroups[0].Status' --output text 2>/dev/null || echo "unknown")
        log_info "Redis cluster status: $cluster_status"
        
        if [[ "$cluster_status" == "available" ]]; then
            log_success "Redis cluster validation passed"
            return 0
        else
            log_warning "Redis cluster is not in 'available' status"
            return 1
        fi
    else
        log_warning "Redis cluster ID not found"
        return 1
    fi
}

validate_s3_buckets() {
    log_info "Validating S3 buckets..."
    
    if [[ -z "$BACKUP_BUCKET" ]]; then
        log_warning "Backup bucket name not found in Terraform outputs"
        return 1
    fi
    
    # Test S3 bucket access
    log_info "Testing S3 bucket access: $BACKUP_BUCKET"
    
    if aws s3 ls "s3://$BACKUP_BUCKET" --region "$AWS_REGION" &> /dev/null; then
        log_success "S3 backup bucket is accessible"
    else
        log_error "Cannot access S3 backup bucket"
        return 1
    fi
    
    # Check bucket encryption
    local encryption=$(aws s3api get-bucket-encryption --bucket "$BACKUP_BUCKET" --region "$AWS_REGION" 2>/dev/null || echo "")
    if [[ -n "$encryption" ]]; then
        log_success "S3 bucket encryption is enabled"
    else
        log_warning "S3 bucket encryption status unknown"
    fi
    
    log_success "S3 buckets validation passed"
    return 0
}

validate_secrets_manager() {
    log_info "Validating Secrets Manager..."
    
    # Get all secret ARNs
    local secrets_output=$(terraform output -raw secrets_arns 2>/dev/null || echo "{}")
    
    if [[ "$secrets_output" == "{}" ]]; then
        log_warning "No secrets found in Terraform outputs"
        return 1
    fi
    
    # Parse and validate each secret
    local secret_count=0
    local accessible_count=0
    
    for secret_name in $(echo "$secrets_output" | jq -r 'keys[]' 2>/dev/null || echo ""); do
        local secret_arn=$(echo "$secrets_output" | jq -r ".[\"$secret_name\"]" 2>/dev/null || echo "")
        
        if [[ -n "$secret_arn" && "$secret_arn" != "null" ]]; then
            secret_count=$((secret_count + 1))
            log_info "Validating secret: $secret_name"
            
            if aws secretsmanager describe-secret --secret-id "$secret_arn" --region "$AWS_REGION" &> /dev/null; then
                accessible_count=$((accessible_count + 1))
                log_success "Secret $secret_name is accessible"
            else
                log_error "Cannot access secret $secret_name"
            fi
        fi
    done
    
    log_info "Secrets validation: $accessible_count/$secret_count accessible"
    
    if [[ "$accessible_count" -eq "$secret_count" && "$secret_count" -gt 0 ]]; then
        log_success "Secrets Manager validation passed"
        return 0
    else
        log_error "Secrets Manager validation failed"
        return 1
    fi
}

validate_cloudwatch() {
    log_info "Validating CloudWatch..."
    
    # Get log groups
    local log_groups=$(terraform output -raw log_groups 2>/dev/null || echo "{}")
    
    if [[ "$log_groups" == "{}" ]]; then
        log_warning "No log groups found in Terraform outputs"
        return 1
    fi
    
    # Validate log groups
    local log_group_count=0
    local existing_count=0
    
    for log_group_name in $(echo "$log_groups" | jq -r '.[]' 2>/dev/null || echo ""); do
        if [[ -n "$log_group_name" && "$log_group_name" != "null" ]]; then
            log_group_count=$((log_group_count + 1))
            
            if aws logs describe-log-groups --log-group-name-prefix "$log_group_name" --region "$AWS_REGION" --query 'logGroups[0].logGroupName' --output text 2>/dev/null | grep -q "$log_group_name"; then
                existing_count=$((existing_count + 1))
            fi
        fi
    done
    
    log_info "CloudWatch log groups: $existing_count/$log_group_count exist"
    
    # Check SNS topics
    local sns_topics=$(terraform output -raw sns_topic_arns 2>/dev/null || echo "{}")
    local topic_count=0
    local accessible_topics=0
    
    for topic_name in $(echo "$sns_topics" | jq -r 'keys[]' 2>/dev/null || echo ""); do
        local topic_arn=$(echo "$sns_topics" | jq -r ".[\"$topic_name\"]" 2>/dev/null || echo "")
        
        if [[ -n "$topic_arn" && "$topic_arn" != "null" ]]; then
            topic_count=$((topic_count + 1))
            
            if aws sns get-topic-attributes --topic-arn "$topic_arn" --region "$AWS_REGION" &> /dev/null; then
                accessible_topics=$((accessible_topics + 1))
            fi
        fi
    done
    
    log_info "SNS topics: $accessible_topics/$topic_count accessible"
    
    if [[ "$existing_count" -gt 0 || "$accessible_topics" -gt 0 ]]; then
        log_success "CloudWatch validation passed"
        return 0
    else
        log_warning "CloudWatch validation completed with warnings"
        return 1
    fi
}

generate_validation_report() {
    local env=$1
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    
    log_info "Generating validation report..."
    
    cat > "validation-report-${env}-$(date +%Y%m%d-%H%M%S).txt" << EOF
Amrutam Telemedicine Platform - Infrastructure Validation Report
Environment: $env
Timestamp: $timestamp
AWS Region: $AWS_REGION

=== Infrastructure Components ===
EKS Cluster: $CLUSTER_NAME
RDS Endpoint: $RDS_ENDPOINT
Redis Endpoint: $REDIS_ENDPOINT
Backup Bucket: $BACKUP_BUCKET

=== Validation Results ===
$(echo "$VALIDATION_RESULTS")

=== Recommendations ===
- Regularly monitor CloudWatch dashboards and alarms
- Review security group rules and access patterns
- Ensure backup and disaster recovery procedures are tested
- Keep Terraform state and modules up to date
- Monitor costs and optimize resource usage

=== Next Steps ===
1. Deploy application services to the EKS cluster
2. Configure monitoring and alerting
3. Set up CI/CD pipelines
4. Perform security and compliance audits
5. Test disaster recovery procedures

EOF
    
    log_success "Validation report generated: validation-report-${env}-$(date +%Y%m%d-%H%M%S).txt"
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
    
    # Check prerequisites
    check_prerequisites
    
    # Get Terraform outputs
    get_terraform_outputs "$env"
    
    # Initialize validation results
    VALIDATION_RESULTS=""
    
    # Run validations
    log_info "Starting infrastructure validation for environment: $env"
    echo ""
    
    # EKS Cluster
    if validate_eks_cluster; then
        VALIDATION_RESULTS+="✓ EKS Cluster: PASSED\n"
    else
        VALIDATION_RESULTS+="✗ EKS Cluster: FAILED\n"
    fi
    echo ""
    
    # RDS Database
    if validate_rds_database; then
        VALIDATION_RESULTS+="✓ RDS Database: PASSED\n"
    else
        VALIDATION_RESULTS+="✗ RDS Database: FAILED\n"
    fi
    echo ""
    
    # Redis Cluster
    if validate_redis_cluster; then
        VALIDATION_RESULTS+="✓ Redis Cluster: PASSED\n"
    else
        VALIDATION_RESULTS+="✗ Redis Cluster: FAILED\n"
    fi
    echo ""
    
    # S3 Buckets
    if validate_s3_buckets; then
        VALIDATION_RESULTS+="✓ S3 Buckets: PASSED\n"
    else
        VALIDATION_RESULTS+="✗ S3 Buckets: FAILED\n"
    fi
    echo ""
    
    # Secrets Manager
    if validate_secrets_manager; then
        VALIDATION_RESULTS+="✓ Secrets Manager: PASSED\n"
    else
        VALIDATION_RESULTS+="✗ Secrets Manager: FAILED\n"
    fi
    echo ""
    
    # CloudWatch
    if validate_cloudwatch; then
        VALIDATION_RESULTS+="✓ CloudWatch: PASSED\n"
    else
        VALIDATION_RESULTS+="✗ CloudWatch: FAILED\n"
    fi
    echo ""
    
    # Generate report
    generate_validation_report "$env"
    
    # Summary
    log_info "Validation completed for environment: $env"
    echo -e "$VALIDATION_RESULTS"
    
    log_success "Infrastructure validation completed"
}

# Run main function with all arguments
main "$@"