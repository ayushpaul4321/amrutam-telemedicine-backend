# Production Environment Backend Configuration
bucket         = "amrutam-telemedicine-terraform-state-prod"
key            = "prod/terraform.tfstate"
region         = "us-west-2"
encrypt        = true
dynamodb_table = "amrutam-telemedicine-terraform-locks-prod"