import { Router } from 'express';
import { DoctorController } from '../controllers/doctor.controller';
import { DoctorService } from '../services/doctor.service';
import { CachedDoctorService } from '../services/cached-doctor.service';
import { 
  authenticateToken, 
  requireDoctor, 
  requireAdmin, 
  requireAdminOrDoctor,
  optionalAuth 
} from '../middleware/auth.middleware';
import { Pool } from 'pg';

export const createDoctorRoutes = (pool: Pool, enableCache: boolean = true): Router => {
  const router = Router();
  const doctorService = enableCache ? new CachedDoctorService(pool) : new DoctorService(pool);
  const doctorController = new DoctorController(doctorService);

  // Initialize cache if enabled
  if (enableCache && doctorService instanceof CachedDoctorService) {
    doctorService.initializeCache().catch(console.error);
  }

  // Public routes
  router.get('/search', optionalAuth, doctorController.searchDoctors);
  router.get('/specializations', doctorController.getAvailableSpecializations);
  router.get('/specialization/:specialization', optionalAuth, doctorController.getDoctorsBySpecialization);
  router.get('/top-rated', optionalAuth, doctorController.getTopRatedDoctors);
  router.get('/validate/:userId', optionalAuth, doctorController.validateDoctor);

  // Doctor routes - require doctor authentication
  router.get('/me', authenticateToken, requireDoctor, doctorController.getCurrentDoctorProfile);
  router.put('/me', authenticateToken, requireDoctor, doctorController.updateCurrentDoctorProfile);

  // Admin routes
  router.get('/stats', authenticateToken, requireAdmin, doctorController.getDoctorStats);
  router.get('/pending-verification', authenticateToken, requireAdmin, doctorController.getDoctorsRequiringVerification);

  // Doctor profile management
  router.post('/', authenticateToken, requireDoctor, doctorController.createDoctorProfile);
  router.get('/:userId', optionalAuth, doctorController.getDoctorProfile);
  router.put('/:userId', authenticateToken, requireAdminOrDoctor, doctorController.updateDoctorProfile);

  // License verification (admin only)
  router.put('/:userId/verify', authenticateToken, requireAdmin, doctorController.verifyDoctorLicense);

  return router;
};