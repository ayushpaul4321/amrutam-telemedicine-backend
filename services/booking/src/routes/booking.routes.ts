import { Router } from 'express';
import { BookingController } from '../controllers/booking.controller';

export function createBookingRoutes(bookingController: BookingController): Router {
  const router = Router();

  // Create booking
  router.post('/bookings', bookingController.createBooking);

  // Get booking by ID
  router.get('/bookings/:id', bookingController.getBooking);

  // Cancel booking
  router.post('/bookings/cancel', bookingController.cancelBooking);

  // Update booking status
  router.put('/bookings/:id/status', bookingController.updateBookingStatus);

  // Get bookings by patient
  router.get('/patients/:id/bookings', bookingController.getBookingsByPatient);

  // Get bookings by doctor
  router.get('/doctors/:id/bookings', bookingController.getBookingsByDoctor);

  // Get bookings by status
  router.get('/bookings/status/:status', bookingController.getBookingsByStatus);

  // Get upcoming bookings
  router.get('/bookings/upcoming', bookingController.getUpcomingBookings);

  // Administrative endpoints
  router.get('/admin/idempotency/stats', bookingController.getIdempotencyStats);
  router.post('/admin/idempotency/cleanup', bookingController.cleanupExpiredIdempotencyKeys);

  return router;
}