export interface EmailNotification {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  template?: string;
  templateData?: Record<string, any>;
}

export interface SMSNotification {
  to: string;
  message: string;
}

export interface PushNotification {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, any>;
}

export interface NotificationTemplate {
  id: string;
  name: string;
  type: 'email' | 'sms' | 'push';
  subject?: string;
  content: string;
  variables: string[];
}

export interface NotificationPreferences {
  userId: string;
  email: boolean;
  sms: boolean;
  push: boolean;
  bookingConfirmation: boolean;
  bookingReminder: boolean;
  bookingCancellation: boolean;
  consultationStarted: boolean;
  consultationCompleted: boolean;
  prescriptionReady: boolean;
}

export interface NotificationLog {
  id: string;
  type: 'email' | 'sms' | 'push';
  recipient: string;
  subject?: string;
  content: string;
  status: 'pending' | 'sent' | 'failed' | 'delivered';
  eventId?: string;
  correlationId: string;
  error?: string;
  sentAt?: Date;
  deliveredAt?: Date;
  createdAt: Date;
}