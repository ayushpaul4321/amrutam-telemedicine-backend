import nodemailer, { Transporter } from 'nodemailer';
import winston from 'winston';
import { EmailNotification } from '../types';

export class EmailService {
  private transporter: Transporter;
  private logger: winston.Logger;
  private fromEmail: string;
  private fromName: string;

  constructor(
    smtpConfig: {
      host: string;
      port: number;
      secure: boolean;
      auth: {
        user: string;
        pass: string;
      };
    },
    fromEmail: string,
    fromName: string,
    logger: winston.Logger
  ) {
    this.fromEmail = fromEmail;
    this.fromName = fromName;
    this.logger = logger;

    this.transporter = nodemailer.createTransporter(smtpConfig);
  }

  async sendEmail(notification: EmailNotification): Promise<void> {
    try {
      const mailOptions = {
        from: `${this.fromName} <${this.fromEmail}>`,
        to: notification.to,
        subject: notification.subject,
        text: notification.text,
        html: notification.html
      };

      const result = await this.transporter.sendMail(mailOptions);

      this.logger.info('Email sent successfully', {
        to: notification.to,
        subject: notification.subject,
        messageId: result.messageId
      });
    } catch (error) {
      this.logger.error('Failed to send email', {
        error,
        to: notification.to,
        subject: notification.subject
      });
      throw error;
    }
  }

  async verifyConnection(): Promise<boolean> {
    try {
      await this.transporter.verify();
      this.logger.info('SMTP connection verified');
      return true;
    } catch (error) {
      this.logger.error('SMTP connection failed', { error });
      return false;
    }
  }
}