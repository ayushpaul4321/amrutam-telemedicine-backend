import { Request } from 'express';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: 'PATIENT' | 'DOCTOR' | 'ADMIN';
        mfaEnabled?: boolean;
      };
    }
  }
}

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: 'PATIENT' | 'DOCTOR' | 'ADMIN';
    mfaEnabled?: boolean;
  };
}

export interface ServiceConfig {
  name: string;
  url: string;
  healthPath: string;
  timeout: number;
}

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  maxRequestsPerIp: number;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
}

export interface GatewayConfig {
  port: number;
  jwtSecret: string;
  jwtExpiresIn: string;
  services: Record<string, ServiceConfig>;
  rateLimit: RateLimitConfig;
  cors: {
    origin: string[];
    credentials: boolean;
  };
}

export interface ProxyRoute {
  path: string;
  target: string;
  pathRewrite?: Record<string, string>;
  changeOrigin?: boolean;
  timeout?: number;
  auth?: boolean;
  roles?: string[];
}

export interface ApiError {
  code: string;
  message: string;
  correlationId: string;
  details?: any;
}

export interface HealthCheckResult {
  service: string;
  status: 'healthy' | 'unhealthy';
  responseTime: number;
  error?: string;
}