import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { authenticateToken } from './middleware';

export function createAuthRoutes(authService: AuthService): Router {
  const router = Router();
  const authController = new AuthController(authService);

  // Rate limiting for authentication endpoints
  const authRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // Limit each IP to 5 requests per windowMs
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many authentication attempts, please try again later',
        correlationId: 'rate-limit'
      }
    },
    standardHeaders: true,
    legacyHeaders: false,
  });

  // More restrictive rate limiting for login attempts
  const loginRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 3, // Limit each IP to 3 login attempts per windowMs
    message: {
      success: false,
      error: {
        code: 'LOGIN_RATE_LIMIT_EXCEEDED',
        message: 'Too many login attempts, please try again later',
        correlationId: 'login-rate-limit'
      }
    },
    standardHeaders: true,
    legacyHeaders: false,
  });

  // MFA rate limiting
  const mfaRateLimit = rateLimit({
    windowMs: 5 * 60 * 1000, // 5 minutes
    max: 10, // Limit each IP to 10 MFA attempts per windowMs
    message: {
      success: false,
      error: {
        code: 'MFA_RATE_LIMIT_EXCEEDED',
        message: 'Too many MFA attempts, please try again later',
        correlationId: 'mfa-rate-limit'
      }
    },
    standardHeaders: true,
    legacyHeaders: false,
  });

  // Public routes (no authentication required)
  router.post('/register', authRateLimit, authController.register);
  router.post('/login', loginRateLimit, authController.login);
  router.post('/mfa/verify', mfaRateLimit, authController.verifyMfa);
  router.post('/refresh', authRateLimit, authController.refreshToken);

  // Protected routes (authentication required)
  router.get('/validate', authController.validateToken);
  router.post('/logout', authController.logout);

  return router;
}