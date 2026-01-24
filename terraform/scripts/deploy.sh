#!/bin/bash

# Terraform Deployment Script for Amrutam Telemedicine Platform
# Usage: ./deploy.sh <environment> [plan|apply|destroy]

set -e

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TERRAFORM_DIR="$(dirname "$SCRIPT_DIR")"
ENVIRONMENTS_DIR="$TERRAFORM_DIR/environments"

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
    echo "Usage: $0 <environment> [action]"
    echo ""
    echo "Environments:"
    echo "  dev     - Development environment"
    echo "  staging - Staging environment"
    echo "  prod    - Production environment"
    echo ""
    echo "Actions:"
    echo "  plan    - Show what Terraform will do (default)"
    echo "  apply   - Apply the Terraform configuration"
    echo "  destroy - Destroy the infrastructure"
    echo "  init    - Initialize Terraform"
    echo "  validate - Validate Terraform configuration"
    echo "  fmt     - Format Terraform files"
    echo ""
    echo "Examples:"
    echo "  $0 dev plan"
    echo "  $0 prod apply"
    echo "  $0 staging destroy"
}

check_prerequisites() {
    log_info "Checking prerequisites..."
    
    # Check if Terraform is installed
    if ! command -v terraform &> /dev/null; then
        log_error "Terraform is not installed. Please install Terraform first."
        exit 1
    fi
    
    # Check if AWS CLI is installed
    if ! command -v aws &> /dev/null; then
        log_error "AWS CLI is not installed. Please install AWS CLI first."
        exit 1
    fi
    
    # Check if kubectl is installed
    if ! command -v kubectl &> /dev/null; then
        log_warning "kubectl is not installed. You may need it for post-deployment tasks."
    fi
    
    # Check AWS credentials
    if ! aws sts get-caller-identity &> /dev/null; then
        log_error "AWS credentials are not configured. Please configure AWS CLI first."
        exit 1
    fi
    
    log_success "Prerequisites check passed"
}

validate_environment() {
    local env=$1
    
    if [[ ! -d "$ENVIRONMENTS_DIR/$env" ]]; then
        log_error "Environment '$env' not found in $ENVIRONMENTS_DIR"
        log_info "Available environments:"
        ls -1 "$ENVIRONMENTS_DIR" | sed 's/^/  /'
        exit 1
    fi
    
    if [[ ! -f "$ENVIRONMENTS_DIR/$env/terraform.tfvars" ]]; then
        log_error "terraform.tfvars not found for environment '$env'"
        exit 1
    fi
    
    if [[ ! -f "$ENVIRONMENTS_DIR/$env/backend.hcl" ]]; then
        log_error "backend.hcl not found for environment '$env'"
        exit 1
    fi
}

terraform_init() {
    local env=$1
    
    log_info "Initializing Terraform for environment: $env"
    
    cd "$TERRAFORM_DIR"
    
    terraform init \
        -backend-config="$ENVIRONMENTS_DIR/$env/backend.hcl" \
        -upgrade
    
    log_success "Terraform initialized successfully"
}

terraform_validate() {
    log_info "Validating Terraform configuration..."
    
    cd "$TERRAFORM_DIR"
    terraform validate
    
    log_success "Terraform configuration is valid"
}

terraform_fmt() {
    log_info "Formatting Terraform files..."
    
    cd "$TERRAFORM_DIR"
    terraform fmt -recursive
    
    log_success "Terraform files formatted"
}

terraform_plan() {
    local env=$1
    
    log_info "Planning Terraform deployment for environment: $env"
    
    cd "$TERRAFORM_DIR"
    
    terraform plan \
        -var-file="$ENVIRONMENTS_DIR/$env/terraform.tfvars" \
        -out="$env.tfplan"
    
    log_success "Terraform plan completed. Plan saved to $env.tfplan"
}

terraform_apply() {
    local env=$1
    
    log_info "Applying Terraform configuration for environment: $env"
    
    cd "$TERRAFORM_DIR"
    
    # Check if plan file exists
    if [[ -f "$env.tfplan" ]]; then
        log_info "Using existing plan file: $env.tfplan"
        terraform apply "$env.tfplan"
    else
        log_warning "No plan file found. Running apply with auto-approve..."
        terraform apply \
            -var-file="$ENVIRONMENTS_DIR/$env/terraform.tfvars" \
            -auto-approve
    fi
    
    log_success "Terraform apply completed successfully"
    
    # Clean up plan file
    if [[ -f "$env.tfplan" ]]; then
        rm "$env.tfplan"
        log_info "Cleaned up plan file"
    fi
}

terraform_destroy() {
    local env=$1
    
    log_warning "This will destroy all infrastructure for environment: $env"
    read -p "Are you sure you want to continue? (yes/no): " confirm
    
    if [[ $confirm != "yes" ]]; then
        log_info "Destroy cancelled"
        exit 0
    fi
    
    log_info "Destroying Terraform infrastructure for environment: $env"
    
    cd "$TERRAFORM_DIR"
    
    terraform destroy \
        -var-file="$ENVIRONMENTS_DIR/$env/terraform.tfvars" \
        -auto-approve
    
    log_success "Terraform destroy completed"
}

post_deployment_tasks() {
    local env=$1
    
    log_info "Running post-deployment tasks for environment: $env"
    
    # Get cluster name from Terraform output
    cd "$TERRAFORM_DIR"
    CLUSTER_NAME=$(terraform output -raw cluster_name 2>/dev/null || echo "")
    
    if [[ -n "$CLUSTER_NAME" ]]; then
        log_info "Updating kubeconfig for cluster: $CLUSTER_NAME"
        aws eks update-kubeconfig --region $(terraform output -raw aws_region) --name "$CLUSTER_NAME"
        log_success "kubeconfig updated"
        
        # Verify cluster access
        if kubectl cluster-info &> /dev/null; then
            log_success "Cluster access verified"
        else
            log_warning "Could not verify cluster access. Please check your kubeconfig."
        fi
    else
        log_warning "Could not retrieve cluster name from Terraform output"
    fi
    
    # Display important outputs
    log_info "Important outputs:"
    terraform output | grep -E "(cluster_endpoint|rds_endpoint|redis_endpoint)" || true
}

# Main script
main() {
    local env=$1
    local action=${2:-plan}
    
    # Validate inputs
    if [[ -z "$env" ]]; then
        log_error "Environment is required"
        show_usage
        exit 1
    fi
    
    # Check prerequisites
    check_prerequisites
    
    # Validate environment
    validate_environment "$env"
    
    # Execute action
    case $action in
        init)
            terraform_init "$env"
            ;;
        validate)
            terraform_init "$env"
            terraform_validate
            ;;
        fmt)
            terraform_fmt
            ;;
        plan)
            terraform_init "$env"
            terraform_validate
            terraform_plan "$env"
            ;;
        apply)
            terraform_init "$env"
            terraform_validate
            terraform_apply "$env"
            post_deployment_tasks "$env"
            ;;
        destroy)
            terraform_init "$env"
            terraform_destroy "$env"
            ;;
        *)
            log_error "Unknown action: $action"
            show_usage
            exit 1
            ;;
    esac
}

# Run main function with all arguments
main "$@"