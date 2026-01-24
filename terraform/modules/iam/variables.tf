# IAM Module Variables

variable "name_prefix" {
  description = "Prefix for resource names"
  type        = string
}

variable "cluster_name" {
  description = "Name of the EKS cluster"
  type        = string
}

variable "oidc_provider_arn" {
  description = "ARN of the OIDC provider for EKS"
  type        = string
}

variable "kubernetes_namespace" {
  description = "Kubernetes namespace for service accounts"
  type        = string
  default     = "default"
}

variable "create_service_accounts" {
  description = "Create IAM roles for Kubernetes service accounts"
  type        = bool
  default     = true
}

variable "secrets_arns" {
  description = "Map of Secrets Manager ARNs"
  type        = map(string)
}

variable "backup_bucket_arn" {
  description = "ARN of the backup S3 bucket"
  type        = string
}

variable "create_load_balancer_controller_role" {
  description = "Create IAM role for AWS Load Balancer Controller"
  type        = bool
  default     = true
}

variable "create_ebs_csi_driver_role" {
  description = "Create IAM role for EBS CSI Driver"
  type        = bool
  default     = true
}

variable "create_cluster_autoscaler_role" {
  description = "Create IAM role for Cluster Autoscaler"
  type        = bool
  default     = true
}

variable "create_external_dns_role" {
  description = "Create IAM role for External DNS"
  type        = bool
  default     = false
}

variable "create_backup_service_role" {
  description = "Create IAM role for backup service"
  type        = bool
  default     = true
}

variable "additional_service_accounts" {
  description = "Additional service accounts to create IAM roles for"
  type = map(object({
    namespace = string
    policies  = list(string)
  }))
  default = {}
}

variable "tags" {
  description = "Tags to apply to resources"
  type        = map(string)
  default     = {}
}