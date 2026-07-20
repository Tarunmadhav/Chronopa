import nodemailer from 'nodemailer';
import { env } from 'process';

export class EmailService {
  private transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false, // true for 465, false for other ports
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  async sendOTP(email: string, code: string, purpose: string) {
    let subject: string;
    let html: string;

    switch (purpose) {
      case 'signup':
        subject = 'Verify your ChronoPA account';
        html = `
          <h2>Welcome to ChronoPA!</h2>
          <p>Your verification code is: <strong>${code}</strong></p>
          <p>This code will expire in 10 minutes.</p>
        `;
        break;
      case 'login':
        subject = 'Your ChronoPA login code';
        html = `
          <h2>Sign in to ChronoPA</h2>
          <p>Your login code is: <strong>${code}</strong></p>
          <p>This code will expire in 10 minutes.</p>
        `;
        break;
      case '2fa':
        subject = 'Your ChronoPA 2FA code';
        html = `
          <h2>Two-Factor Authentication</h2>
          <p>Your 2FA code is: <strong>${code}</strong></p>
          <p>This code will expire in 10 minutes.</p>
        `;
        break;
      default:
        subject = 'Your ChronoPA code';
        html = `<p>Your code is: <strong>${code}</strong></p>`;
    }

    await this.transporter.sendMail({
      from: process.env.EMAIL_FROM || 'ChronoPA <noreply@yourdomain.com>',
      to: email,
      subject,
      html,
    });
  }
}

export const emailService = new EmailService();