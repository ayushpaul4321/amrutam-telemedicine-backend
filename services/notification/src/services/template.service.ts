import { NotificationTemplate } from '../types';

export class TemplateService {
  private templates: Map<string, NotificationTemplate> = new Map();

  constructor() {
    this.initializeDefaultTemplates();
  }

  private initializeDefaultTemplates(): void {
    // Booking confirmation email template
    this.templates.set('booking-confirmation-email', {
      id: 'booking-confirmation-email',
      name: 'Booking Confirmation Email',
      type: 'email',
      subject: 'Consultation Booking Confirmed - {{doctorName}}',
      content: `
        <h2>Booking Confirmation</h2>
        <p>Dear {{patientName}},</p>
        <p>Your consultation has been successfully booked with Dr. {{doctorName}}.</p>
        <p><strong>Details:</strong></p>
        <ul>
          <li>Date & Time: {{scheduledAt}}</li>
          <li>Doctor: Dr. {{doctorName}}</li>
          <li>Specialization: {{specialization}}</li>
          <li>Consultation ID: {{consultationId}}</li>
        </ul>
        <p>Please join the consultation 5 minutes before the scheduled time.</p>
        <p>Best regards,<br>Amrutam Telemedicine Team</p>
      `,
      variables: ['patientName', 'doctorName', 'scheduledAt', 'specialization', 'consultationId']
    });

    // Booking cancellation email template
    this.templates.set('booking-cancellation-email', {
      id: 'booking-cancellation-email',
      name: 'Booking Cancellation Email',
      type: 'email',
      subject: 'Consultation Cancelled - {{doctorName}}',
      content: `
        <h2>Booking Cancellation</h2>
        <p>Dear {{patientName}},</p>
        <p>Your consultation with Dr. {{doctorName}} has been cancelled.</p>
        <p><strong>Details:</strong></p>
        <ul>
          <li>Original Date & Time: {{scheduledAt}}</li>
          <li>Doctor: Dr. {{doctorName}}</li>
          <li>Consultation ID: {{consultationId}}</li>
          <li>Reason: {{reason}}</li>
        </ul>
        <p>If you need to reschedule, please book a new appointment through our platform.</p>
        <p>Best regards,<br>Amrutam Telemedicine Team</p>
      `,
      variables: ['patientName', 'doctorName', 'scheduledAt', 'consultationId', 'reason']
    });

    // Consultation reminder email template
    this.templates.set('consultation-reminder-email', {
      id: 'consultation-reminder-email',
      name: 'Consultation Reminder Email',
      type: 'email',
      subject: 'Consultation Reminder - Starting in 30 minutes',
      content: `
        <h2>Consultation Reminder</h2>
        <p>Dear {{patientName}},</p>
        <p>This is a reminder that your consultation with Dr. {{doctorName}} is starting in 30 minutes.</p>
        <p><strong>Details:</strong></p>
        <ul>
          <li>Date & Time: {{scheduledAt}}</li>
          <li>Doctor: Dr. {{doctorName}}</li>
          <li>Consultation ID: {{consultationId}}</li>
        </ul>
        <p>Please ensure you have a stable internet connection and join the consultation on time.</p>
        <p>Best regards,<br>Amrutam Telemedicine Team</p>
      `,
      variables: ['patientName', 'doctorName', 'scheduledAt', 'consultationId']
    });

    // Prescription ready email template
    this.templates.set('prescription-ready-email', {
      id: 'prescription-ready-email',
      name: 'Prescription Ready Email',
      type: 'email',
      subject: 'Your Prescription is Ready',
      content: `
        <h2>Prescription Ready</h2>
        <p>Dear {{patientName}},</p>
        <p>Your prescription from the consultation with Dr. {{doctorName}} is now ready.</p>
        <p><strong>Prescription Details:</strong></p>
        <ul>
          <li>Consultation ID: {{consultationId}}</li>
          <li>Doctor: Dr. {{doctorName}}</li>
          <li>Date: {{consultationDate}}</li>
        </ul>
        <p>You can download your prescription from your patient portal.</p>
        <p>Best regards,<br>Amrutam Telemedicine Team</p>
      `,
      variables: ['patientName', 'doctorName', 'consultationId', 'consultationDate']
    });

    // SMS templates
    this.templates.set('booking-confirmation-sms', {
      id: 'booking-confirmation-sms',
      name: 'Booking Confirmation SMS',
      type: 'sms',
      content: 'Your consultation with Dr. {{doctorName}} is confirmed for {{scheduledAt}}. Consultation ID: {{consultationId}}. Join 5 mins early. - Amrutam',
      variables: ['doctorName', 'scheduledAt', 'consultationId']
    });

    this.templates.set('consultation-reminder-sms', {
      id: 'consultation-reminder-sms',
      name: 'Consultation Reminder SMS',
      type: 'sms',
      content: 'Reminder: Your consultation with Dr. {{doctorName}} starts in 30 minutes ({{scheduledAt}}). ID: {{consultationId}} - Amrutam',
      variables: ['doctorName', 'scheduledAt', 'consultationId']
    });
  }

  getTemplate(templateId: string): NotificationTemplate | undefined {
    return this.templates.get(templateId);
  }

  renderTemplate(templateId: string, data: Record<string, any>): { subject?: string; content: string } | null {
    const template = this.templates.get(templateId);
    if (!template) {
      return null;
    }

    let content = template.content;
    let subject = template.subject;

    // Replace variables in content
    for (const variable of template.variables) {
      const value = data[variable] || '';
      const regex = new RegExp(`{{${variable}}}`, 'g');
      content = content.replace(regex, value);
      if (subject) {
        subject = subject.replace(regex, value);
      }
    }

    return { subject, content };
  }

  addTemplate(template: NotificationTemplate): void {
    this.templates.set(template.id, template);
  }

  getAllTemplates(): NotificationTemplate[] {
    return Array.from(this.templates.values());
  }
}