import { User, JwtPayload } from '@amrutam/types';

export interface AuthRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  role: 'PATIENT' | 'DOCTOR';
  firstName: string;
  lastName: string;
}

export interface AuthResponse {
  user: Omit<User, 'updatedAt'>;
  accessToken: string;
  refreshToken: string;
  mfaRequired?: boolean;
  mfaSecret?: string;
  mfaQrCode?: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface MfaSetupResponse {
  secret: string;
  qrCode: string;
  backupCodes: string[];
}

export interface MfaVerifyRequest {
  token: string;
  userId: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface UserWithPassword extends User {
  passwordHash: string;
  mfaSecret?: string;
  mfaBackupCodes?: string[];
  firstName: string;
  lastName: string;
}

export interface AuthConfig {
  jwtSecret: string;
  jwtRefreshSecret: string;
  accessTokenExpiry: string;
  refreshTokenExpiry: string;
  bcryptRounds: number;
  mfaIssuer: string;
  rateLimitWindowMs: number;
  rateLimitMaxRequests: number;
}

export interface AuthenticatedRequest extends Express.Request {
  user?: JwtPayload;
}