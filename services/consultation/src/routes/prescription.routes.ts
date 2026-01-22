import { Router } from 'express';
import { PrescriptionController } from '../controllers/prescription.controller';

export function createPrescriptionRoutes(prescriptionController: PrescriptionController): Router {
  const router = Router();

  // Prescription CRUD operations
  router.post('/prescriptions', prescriptionController.createPrescription);
  router.get('/prescriptions/:id', prescriptionController.getPrescription);
  router.put('/prescriptions/:id', prescriptionController.updatePrescription);
  router.delete('/prescriptions/:id', prescriptionController.deletePrescription);

  // Prescription queries
  router.get('/prescriptions', prescriptionController.findPrescriptions);
  router.get('/consultations/:id/prescriptions', prescriptionController.getPrescriptionsByConsultation);
  router.get('/patients/:userId/prescriptions', prescriptionController.getPrescriptionsByPatient);
  router.get('/doctors/:userId/prescriptions', prescriptionController.getPrescriptionsByDoctor);

  return router;
}