import winston from 'winston';
import { EmailService } from './email.service';
import { TemplateService } from './template.service';
import { EmailNotification, SMSNotification, NotificationLog } from '../types';
import { v4 as uuidv4 } from 'uuid';

export class NotificationService {
  private emailService: EmailService;
  private templateService: TemplateService;
  private logger: winston.Logger;

  constructor(
    emailService: EmailService,
    templateService: TemplateService,
    logger: winston.Logger
  ) {
    this.emailService = emailService;
    this.templateService = templateService;
    this.logger = logger;
  }

  async sendBookingConfirmation(data: {
    patientEmail: string;
    patientName: string;
    doctorName: string;
    specialization: string;
    scheduledAt: string;
    consultationId: string;
    correlationId: string;
  }): Promise<void> {
    try {
      const rendered = this.templateService.renderTemplate('booking-confirmation-email', data);
      if (!rendered) {
        throw new Error('Booking confirmation template not found');
      }

      await this.emailService.sendEmail({
        to: data.patientEmail,
        subject: rendered.subject!,
        html: rendered.content
      });

      this.logger.info('Booking confirmation email sent', {
        patientEmail: data.patientEmail,
        consultationId: data.consultationId,
        correlationId: data.correlationId
      });
    } catch (error) {
      this.logger.error('Failed to send booking confirmation email', {
        error,
        patientEmail: data.patientEmail,
        consultationId: data.consultationId,
        correlationId: data.correlationId
      });
      throw error;
    }
  }

  async sendBookingCancellation(data: {
    patientEmail: string;
    patientName: string;
    doctorName: string;
    scheduledAt: string;
    consultationId: string;
    reason: string;
    correlationId: string;
  }): Promise<void> {
    try {
      const rendered = this.templateService.renderTemplate('booking-cancellation-email', data);
      if (!rendered) {
        throw new Error('Booking cancellation template not found');
      }

      await this.emailService.sendEmail({
        to: data.patientEmail,
        subject: rendered.subject!,
        html: rendered.content
      });

      this.logger.info('Booking cancellation email sent', {
        patientEmail: data.patientEmail,
        consultationId: data.consultationId,
        correlationId: data.correlationId
      });
    } catch (error) {
      this.logger.error('Failed to send booking cancellation email', {
        error,
        patientEmail: data.patientEmail,
        consultationId: data.consultationId,
        correlationId: data.correlationId
      });
      throw error;
    }
  }

  async sendConsultationReminder(data: {
    patientEmail: string;
    patientName: string;
    doctorName: string;
    scheduledAt: string;
    consultationId: string;
    correlationId: string;
  }): Promise<void> {
    try {
      const rendered = this.templateService.renderTemplate('consultation-reminder-email', data);
      if (!rendered) {
        throw new Error('Consultation reminder template not found');
      }

      await this.emailService.sendEmail({
        to: data.patientEmail,
        subject: rendered.subject!,
        html: rendered.content
      });

      this.logger.info('Consultation reminder email sent', {
        patientEmail: data.patientEmail,
        consultationId: data.consultationId,
        correlationId: data.correlationId
      });
    } catch (error) {
      this.logger.error('Failed to send consultation reminder email', {
        error,
        patientEmail: data.patientEmail,
        consultationId: data.consultationId,
        correlationId: data.correlationId
      });
      throw error;
    }
  }

  async sendPrescriptionReady(data: {
    patientEmail: string;
    patientName: string;
    doctorName: string;
    consultationId: string;
    consultationDate: string;
    correlationId: string;
  }): Promise<void> {
    try {
      const rendered = this.templateService.renderTemplate('prescription-ready-email', data);
      if (!rendered) {
        throw new Error('Prescription ready template not found');
      }

      await this.emailService.sendEmail({
        to: data.patientEmail,
        subject: rendered.subject!,
        html: rendered.content
      });

      this.logger.info('Prescription ready email sent', {
        patientEmail: data.patientEmail,
        consultationId: data.consultationId,
        correlationId: data.correlationId
      });
    } catch (error) {
      this.logger.error('Failed to send prescription ready email', {
        error,
        patientEmail: data.patientEmail,
        consultationId: data.consultationId,
        correlationId: data.correlationId
      });
      throw error;
    }
  }

  async sendCustomEmail(notification: EmailNotification): Promise<void> {
    try {
      await this.emailService.sendEmail(notification);
      this.logger.info('Custom email sent', {
        to: notification.to,
        subject: notification.subject
      });
    } catch (error) {
      this.logger.error('Failed to send custom email', {
        error,
        to: notification.to,
        subject: notification.subject
      });
      throw error;
    }
  }

  // SMS methods would be implemented here if SMS service is configured
  async sendSMS(notification: SMSNotification): Promise<void> {
    // Placeholder for SMS implementation
    this.logger.info('SMS sending not implemented yet', {
      to: notification.to,
      message: notification.message
    });
  }
}