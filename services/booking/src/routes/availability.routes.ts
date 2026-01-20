import { Router } from 'express';
import { AvailabilityController } from '../controllers/availability.controller';

export function createAvailabilityRoutes(availabilityController: AvailabilityController): Router {
  const router = Router();

  // Create availability slot
  router.post('/slots', availabilityController.createAvailabilitySlot);

  // Bulk create availability slots
  router.post('/slots/bulk', availabilityController.bulkCreateAvailabilitySlots);

  // Get availability slot by ID
  router.get('/slots/:id', availabilityController.getAvailabilitySlot);

  // Find available slots with query parameters
  router.get('/slots', availabilityController.findAvailableSlots);

  // Update availability slot
  router.put('/slots/:id', availabilityController.updateAvailabilitySlot);

  // Block availability slot
  router.post('/slots/:id/block', availabilityController.blockAvailabilitySlot);

  // Unblock availability slot
  router.post('/slots/:id/unblock', availabilityController.unblockAvailabilitySlot);

  // Delete availability slot
  router.delete('/slots/:id', availabilityController.deleteAvailabilitySlot);

  // Get doctor availability for a date range
  router.get('/doctors/:id/availability', availabilityController.getDoctorAvailability);

  // Get booking statistics
  router.get('/stats', availabilityController.getBookingStats);

  return router;
}