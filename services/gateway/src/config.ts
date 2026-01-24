import dotenv from 'dotenv';
import { GatewayConfig } from './types';

dotenv.config();

export const config: GatewayConfig = {
  port: parseInt(process.env.PORT || '3000', 10),
  jwtSecret: process.env.JWT_SECRET || 'default-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  
  services: {
    auth: {
      name: 'auth-service',
      url: process.env.AUTH_SERVICE_URL || 'http://localhost:3001',
      healthPath: '/health',
      timeout: 5000,
    },
    user: {
      name: 'user-service',
      url: process.env.USER_SERVICE_URL || 'http://localhost:3002',
      healthPath: '/health',
      timeout: 5000,
    },
    booking: {
      name: 'booking-service',
      url: process.env.BOOKING_SERVICE_URL || 'http://localhost:3003',
      healthPath: '/health',
      timeout: 5000,
    },
    consultation: {
      name: 'consultation-service',
      url: process.env.CONSULTATION_SERVICE_URL || 'http://localhost:3004',
      healthPath: '/health',
      timeout: 5000,
    },
    audit: {
      name: 'audit-service',
      url: process.env.AUDIT_SERVICE_URL || 'http://localhost:3005',
      healthPath: '/health',
      timeout: 5000,
    },
    notification: {
      name: 'notification-service',
      url: process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3006',
      healthPath: '/health',
      timeout: 5000,
    },
  },
  
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 minutes
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
    maxRequestsPerIp: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS_PER_IP || '1000', 10),
    skipSuccessfulRequests: false,
    skipFailedRequests: false,
  },
  
  cors: {
    origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'],
    credentials: true,
  },
};