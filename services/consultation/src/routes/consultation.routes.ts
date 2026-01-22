import { Router } from 'express';
import { ConsultationController } from '../controllers/consultation.controller';

export function createConsultationRoutes(consultationController: ConsultationController): Router {
  const router = Router();

  // Consultation CRUD operations
  router.post('/consultations', consultationController.createConsultation);
  router.get('/consultations/:id', consultationController.getConsultation);
  router.put('/consultations/:id', consultationController.updateConsultation);
  router.post('/consultations/complete', consultationController.completeConsultation);
  router.post('/consultations/:id/cancel', consultationController.cancelConsultation);

  // Consultation queries
  router.get('/consultations', consultationController.findConsultations);
  router.get('/patients/:userId/consultations', consultationController.getConsultationsByPatient);
  router.get('/doctors/:userId/consultations', consultationController.getConsultationsByDoctor);

  return router;
}