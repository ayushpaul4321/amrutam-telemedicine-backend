import { Router } from 'express';
import { UserController } from '../controllers/user.controller';
import { UserService } from '../services/user.service';
import { CachedUserService } from '../services/cached-user.service';
import { 
  authenticateToken, 
  requireAdmin, 
  requireAdminOrDoctor,
  optionalAuth 
} from '../middleware/auth.middleware';
import { Pool } from 'pg';

export const createUserRoutes = (pool: Pool, enableCache: boolean = true): Router => {
  const router = Router();
  const userService = enableCache ? new CachedUserService(pool) : new UserService(pool);
  const userController = new UserController(userService);

  // Initialize cache if enabled
  if (enableCache && userService instanceof CachedUserService) {
    userService.initializeCache().catch(console.error);
  }

  // Public routes
  router.post('/', userController.createUser);

  // Protected routes - require authentication
  router.get('/me', authenticateToken, userController.getCurrentUserProfile);
  router.put('/me', authenticateToken, userController.updateCurrentUserProfile);
  router.get('/validate/:userId', optionalAuth, userController.validateUser);

  // Admin routes
  router.get('/stats', authenticateToken, requireAdmin, userController.getUserStats);
  router.get('/search', authenticateToken, requireAdminOrDoctor, userController.searchUsers);
  router.get('/role/:role', authenticateToken, requireAdmin, userController.getUsersByRole);

  // User management routes (admin only)
  router.get('/:userId', authenticateToken, requireAdminOrDoctor, userController.getUserById);
  router.get('/:userId/profile', authenticateToken, requireAdminOrDoctor, userController.getUserProfile);
  router.put('/:userId/profile', authenticateToken, requireAdmin, userController.updateUserProfile);
  router.delete('/:userId', authenticateToken, requireAdmin, userController.deleteUser);

  return router;
};