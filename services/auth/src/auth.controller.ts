import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { AuthRequest, RegisterRequest, RefreshTokenRequest, MfaVerifyRequest } from './types';
import { ApiResponse } from '@amrutam/types';

export class AuthController {
  private authService: AuthService;

  constructor(authService: AuthService) {
    this.authService = authService;
  }

  /**
   * User registration endpoint
   * POST /auth/register
   * Validates: Requirements 1.1
   */
  register = async (req: Request, res: Response) => {
    try {
      const registerRequest: RegisterRequest = req.body;
      const result = await this.authService.register(registerRequest);

      const response: ApiResponse = {
        success: true,
        data: result
      };

      res.status(201).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'REGISTRATION_FAILED',
          message: error instanceof Error ? error.message : 'Registration failed',
          correlationId: req.headers['x-correlation-id'] as string || 'unknown'
        }
      };

      // Log failed registration attempt
      console.error('Registration failed:', {
        email: req.body.email,
        error: error instanceof Error ? error.message : 'Unknown error',
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(400).json(response);
    }
  };

  /**
   * User login endpoint
   * POST /auth/login
   * Validates: Requirements 1.2, 1.4
   */
  login = async (req: Request, res: Response) => {
    try {
      const loginRequest: AuthRequest = req.body;
      const result = await this.authService.login(loginRequest);

      const response: ApiResponse = {
        success: true,
        data: result
      };

      res.status(200).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'LOGIN_FAILED',
          message: 'Invalid credentials',
          correlationId: req.headers['x-correlation-id'] as string || 'unknown'
        }
      };

      // Log failed login attempt for security monitoring
      console.warn('Login failed:', {
        email: req.body.email,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        timestamp: new Date().toISOString()
      });

      res.status(401).json(response);
    }
  };

  /**
   * MFA verification endpoint
   * POST /auth/mfa/verify
   * Validates: Requirements 1.3
   */
  verifyMfa = async (req: Request, res: Response) => {
    try {
      const mfaRequest: MfaVerifyRequest = req.body;
      const tokens = await this.authService.verifyMfa(mfaRequest);

      const response: ApiResponse = {
        success: true,
        data: tokens
      };

      res.status(200).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'MFA_VERIFICATION_FAILED',
          message: error instanceof Error ? error.message : 'MFA verification failed',
          correlationId: req.headers['x-correlation-id'] as string || 'unknown'
        }
      };

      // Log failed MFA attempt
      console.warn('MFA verification failed:', {
        userId: req.body.userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        timestamp: new Date().toISOString()
      });

      res.status(401).json(response);
    }
  };

  /**
   * Token refresh endpoint
   * POST /auth/refresh
   * Validates: Requirements 1.2
   */
  refreshToken = async (req: Request, res: Response) => {
    try {
      const refreshRequest: RefreshTokenRequest = req.body;
      const tokens = await this.authService.refreshTokens(refreshRequest.refreshToken);

      const response: ApiResponse = {
        success: true,
        data: tokens
      };

      res.status(200).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'TOKEN_REFRESH_FAILED',
          message: 'Invalid refresh token',
          correlationId: req.headers['x-correlation-id'] as string || 'unknown'
        }
      };

      res.status(401).json(response);
    }
  };

  /**
   * Token validation endpoint (for other services)
   * GET /auth/validate
   * Validates: Requirements 1.4
   */
  validateToken = async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader && authHeader.split(' ')[1];

      if (!token) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'MISSING_TOKEN',
            message: 'Access token is required',
            correlationId: req.headers['x-correlation-id'] as string || 'unknown'
          }
        });
      }

      const payload = await this.authService.validateToken(token);

      const response: ApiResponse = {
        success: true,
        data: payload
      };

      res.status(200).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Invalid or expired token',
          correlationId: req.headers['x-correlation-id'] as string || 'unknown'
        }
      };

      res.status(401).json(response);
    }
  };

  /**
   * Logout endpoint (token blacklisting would be implemented here)
   * POST /auth/logout
   */
  logout = async (req: Request, res: Response) => {
    // In a production system, you would implement token blacklisting here
    // For now, we'll just return success as the client should discard the token
    
    const response: ApiResponse = {
      success: true,
      data: { message: 'Logged out successfully' }
    };

    res.status(200).json(response);
  };
}