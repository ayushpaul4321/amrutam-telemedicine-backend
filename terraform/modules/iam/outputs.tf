# IAM Module Outputs

output "service_account_roles" {
  description = "Map of service account IAM role ARNs"
  value = var.create_service_accounts ? {
    auth_service    = aws_iam_role.auth_service[0].arn
    user_service    = aws_iam_role.user_service[0].arn
    booking_service = aws_iam_role.booking_service[0].arn
    audit_service   = aws_iam_role.audit_service[0].arn
  } : {}
}

output "service_account_role_names" {
  description = "Map of service account IAM role names"
  value = var.create_service_accounts ? {
    auth_service    = aws_iam_role.auth_service[0].name
    user_service    = aws_iam_role.user_service[0].name
    booking_service = aws_iam_role.booking_service[0].name
    audit_service   = aws_iam_role.audit_service[0].name
  } : {}
}

output "aws_load_balancer_controller_role_arn" {
  description = "ARN of the AWS Load Balancer Controller IAM role"
  value       = var.create_load_balancer_controller_role ? aws_iam_role.aws_load_balancer_controller[0].arn : null
}

output "ebs_csi_driver_role_arn" {
  description = "ARN of the EBS CSI Driver IAM role"
  value       = var.create_ebs_csi_driver_role ? aws_iam_role.ebs_csi_driver[0].arn : null
}

output "cluster_autoscaler_role_arn" {
  description = "ARN of the Cluster Autoscaler IAM role"
  value       = var.create_cluster_autoscaler_role ? aws_iam_role.cluster_autoscaler[0].arn : null
}

output "external_dns_role_arn" {
  description = "ARN of the External DNS IAM role"
  value       = var.create_external_dns_role ? aws_iam_role.external_dns[0].arn : null
}

output "backup_service_role_arn" {
  description = "ARN of the backup service IAM role"
  value       = var.create_backup_service_role ? aws_iam_role.backup_service[0].arn : null
}

output "all_role_arns" {
  description = "Map of all IAM role ARNs"
  value = merge(
    var.create_service_accounts ? {
      auth_service    = aws_iam_role.auth_service[0].arn
      user_service    = aws_iam_role.user_service[0].arn
      booking_service = aws_iam_role.booking_service[0].arn
      audit_service   = aws_iam_role.audit_service[0].arn
    } : {},
    {
      aws_load_balancer_controller = var.create_load_balancer_controller_role ? aws_iam_role.aws_load_balancer_controller[0].arn : null
      ebs_csi_driver              = var.create_ebs_csi_driver_role ? aws_iam_role.ebs_csi_driver[0].arn : null
      cluster_autoscaler          = var.create_cluster_autoscaler_role ? aws_iam_role.cluster_autoscaler[0].arn : null
      external_dns                = var.create_external_dns_role ? aws_iam_role.external_dns[0].arn : null
      backup_service              = var.create_backup_service_role ? aws_iam_role.backup_service[0].arn : null
    }
  )
}

output "kubernetes_service_account_annotations" {
  description = "Annotations for Kubernetes service accounts"
  value = var.create_service_accounts ? {
    auth_service = {
      "eks.amazonaws.com/role-arn" = aws_iam_role.auth_service[0].arn
    }
    user_service = {
      "eks.amazonaws.com/role-arn" = aws_iam_role.user_service[0].arn
    }
    booking_service = {
      "eks.amazonaws.com/role-arn" = aws_iam_role.booking_service[0].arn
    }
    audit_service = {
      "eks.amazonaws.com/role-arn" = aws_iam_role.audit_service[0].arn
    }
  } : {}
}