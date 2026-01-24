# Security Module Outputs

output "eks_cluster_sg_id" {
  description = "ID of the EKS cluster security group"
  value       = aws_security_group.eks_cluster.id
}

output "eks_node_sg_id" {
  description = "ID of the EKS node security group"
  value       = aws_security_group.eks_node.id
}

output "rds_sg_id" {
  description = "ID of the RDS security group"
  value       = aws_security_group.rds.id
}

output "redis_sg_id" {
  description = "ID of the Redis security group"
  value       = aws_security_group.redis.id
}

output "alb_sg_id" {
  description = "ID of the ALB security group"
  value       = aws_security_group.alb.id
}

output "bastion_sg_id" {
  description = "ID of the bastion security group"
  value       = var.enable_bastion_access ? aws_security_group.bastion[0].id : null
}

output "vpc_endpoints_sg_id" {
  description = "ID of the VPC endpoints security group"
  value       = aws_security_group.vpc_endpoints.id
}

output "security_group_ids" {
  description = "Map of all security group IDs"
  value = {
    eks_cluster   = aws_security_group.eks_cluster.id
    eks_node      = aws_security_group.eks_node.id
    rds           = aws_security_group.rds.id
    redis         = aws_security_group.redis.id
    alb           = aws_security_group.alb.id
    bastion       = var.enable_bastion_access ? aws_security_group.bastion[0].id : null
    vpc_endpoints = aws_security_group.vpc_endpoints.id
  }
}