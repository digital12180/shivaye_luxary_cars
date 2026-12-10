// app/services/email.services.js
import nodemailer from 'nodemailer';
import twilio from 'twilio';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import axios from 'axios';



// =============================================
// 🎯 ENVIRONMENT VARIABLES CONFIGURATION
// =============================================
const getEnv = (key, defaultValue = '') => {
  const value = process.env[key];
  if (value && value.trim() !== '') return value;
  if (defaultValue) {
    console.log(`⚠️ ${key} not found, using default value`);
    return defaultValue;
  }
  return '';
};

const config = {
  email: {
    user: getEnv('EMAIL', 'digitalnightowl2025@gmail.com'),
    pass: getEnv('EMAIL_PASSWORD', ''),
    from: getEnv('EMAIL_FROM', 'Shivaye Luxury Cars'),
    adminEmail: getEnv('ADMIN_EMAIL', 'digitalnightowl2025@gmail.com'),
  },

  twilio: {
    accountSid: getEnv('TWILIO_ACCOUNT_SID', ''),
    authToken: getEnv('TWILIO_AUTH_TOKEN', ''),
    phoneNumber: getEnv('TWILIO_PHONE_NUMBER', ''),
    verifyServiceSid: getEnv('TWILIO_VERIFY_SERVICE_SID', ''),
    useVerify: getEnv('TWILIO_USE_VERIFY', 'false') === 'true',
  },

  password: {
    saltRounds: parseInt(getEnv('BCRYPT_SALT_ROUNDS', '10')),
    encryptionKey: getEnv('ENCRYPTION_KEY', 'shivaye-luxury-cars-secret-key-2025'),
  },

  otp: {
    expiryMinutes: parseInt(getEnv('OTP_EXPIRY_MINUTES', '10')),
    length: 6,
  },

  server: {
    nodeEnv: getEnv('NODE_ENV', 'development'),
    debug: getEnv('NODE_ENV', 'development') === 'development',
    frontendUrl: getEnv('FRONTEND_URL', 'http://localhost:3000'),
  }
};

// WhatsApp Template SIDs (from your working file)
const WA_TEMPLATES = {
  booking_confirmation: 'HX0d073d1438eecc8d18b41453fe36ae45', // 5 Variables
  enquiry: 'HXc3f4a1cd66c13c6742e48852ab64f111',              // 2 Variables
  reservation: 'HXfe193497fc7824c059f6c1f61e0c048f',          // 7 Variables
  login_otp: 'HXe61ba23d558019a6cff062aa27d31552'             // 1 Variable (OTP)
};

// Debug
console.log('\n📧=== SHIVAYE LUXURY CARS - EMAIL SERVICE ===');
console.log(`📧 User: ${config.email.user ? '✅ ' + config.email.user : '❌ MISSING'}`);
console.log(`🔑 Pass: ${config.email.pass ? '✅ Loaded' : '❌ MISSING'}`);
console.log(`📤 From: ${config.email.from}`);
console.log(`📱 Twilio: ${config.twilio.accountSid ? '✅ Configured' : '⚠️ Not configured'}`);

// =============================================
// 📧 EMAIL SERVICE
// =============================================
class EmailService {
  constructor() {
    this.transporter = null;
    this.initialized = false;
    this.retryCount = 0;
    this.maxRetries = 3;

    setTimeout(() => this.initialize(), 500);
  }

  initialize() {
    try {
      const emailUser = process.env.EMAIL || config.email.user;
      const emailPass = process.env.EMAIL_PASSWORD || config.email.pass;

      console.log('📧 Email Service - Initializing...');
      console.log(`   User: ${emailUser ? '✅ ' + emailUser : '❌ MISSING'}`);
      console.log(`   Pass: ${emailPass ? '✅ Loaded' : '❌ MISSING'}`);

      if (!emailUser || !emailPass) {
        throw new Error(`Email credentials missing: ${!emailUser ? 'user' : 'pass'} is empty`);
      }

      config.email.user = emailUser;
      config.email.pass = emailPass;

      this.transporter = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user: emailUser, pass: emailPass },
      });

      console.log('✅ Email service initialized successfully');
      this.initialized = true;
      this.verifyConnection();
    } catch (error) {
      console.error('❌ Email service initialization failed:', error.message);
      if (this.retryCount < this.maxRetries) {
        this.retryCount++;
        console.log(`🔄 Retrying initialization (${this.retryCount}/${this.maxRetries})...`);
        setTimeout(() => this.initialize(), 1000);
      } else {
        console.log('⚠️ Email service will work in fallback mode');
      }
    }
  }

  async verifyConnection() {
    if (!this.transporter) return false;
    try {
      await this.transporter.verify();
      console.log('✅ Email server connection verified');
      return true;
    } catch (error) {
      console.error('❌ Email connection failed:', error.message);
      return false;
    }
  }

  // Generic sender with fallback
  async _send(to, subject, html, text = '') {
    try {
      if (!this.transporter || !this.initialized) {
        console.log(`⚠️ Transporter not ready - would have sent to ${to}: ${subject}`);
        return false;
      }

      const mailOptions = {
        from: `"${config.email.from}" <${config.email.user}>`,
        to,
        subject,
        html,
        text: text || subject,
      };

      const info = await this.transporter.sendMail(mailOptions);
      console.log(`✅ Email sent to ${to} | ID: ${info.messageId}`);
      return true;
    } catch (error) {
      console.error(`❌ Email failed to ${to}:`, error.message);
      return false;
    }
  }

  // ========== OTP ==========
  async sendOtpEmail(email, otp, name = 'User') {
    if (!this.transporter || !this.initialized) {
      this.printOtpToConsole(email, otp, name);
      return true;
    }
    console.log(`📧 Sending OTP to: ${email}`);
    const ok = await this._send(
      email,
      '🔐 Your OTP Verification Code - Shivaye Luxury Cars',
      this.getOtpHtml(otp, name),
      `Hi ${name},\n\nYour Shivaye Luxury Cars OTP is: ${otp}\n\nValid for ${config.otp.expiryMinutes} minutes.`
    );
    this.printOtpToConsole(email, otp, name);
    return ok || true;
  }

  printOtpToConsole(email, otp, name) {
    console.log('\n📧📧📧 OTP FOR MANUAL VERIFICATION 📧📧📧');
    console.log('==========================================');
    console.log(`👤 Name: ${name}`);
    console.log(`📧 Email: ${email}`);
    console.log(`🔐 OTP: ${otp}`);
    console.log(`⏰ Valid: ${config.otp.expiryMinutes} minutes`);
    console.log('==========================================\n');
  }

  // ========== LEAD CREATE (mirrors WhatsApp enquiry template) ==========
  async sendLeadCreateEmail(email, customerName, carName) {
    console.log(`📧 [LEAD] Sending to ${email}: ${customerName} → ${carName}`);
    return this._send(
      email,
      `🚗 Your Enquiry Received - ${carName} | Shivaye Luxury Cars`,
      this.getLeadCreateHtml(customerName, carName),
      `Hi ${customerName},\n\nThank you for your interest in ${carName}. Our team will contact you shortly.\n\nShivaye Luxury Cars`
    );
  }

  // ========== CAR SOLD (mirrors WhatsApp reservation template) ==========
  async sendCarSoldEmail(email, customerName, carName, soldDate) {
    console.log(`📧 [SOLD] Sending to ${email}: ${customerName} → ${carName}`);
    return this._send(
      email,
      `✅ Congratulations on Your Purchase - ${carName} | Shivaye Luxury Cars`,
      this.getCarSoldHtml(customerName, carName, soldDate),
      `Hi ${customerName},\n\nCongratulations on purchasing ${carName} on ${soldDate}!\n\nShivaye Luxury Cars`
    );
  }

  // ========== RESERVATION CONFIRM (mirrors WhatsApp reservation template) ==========
  async sendReservationConfirmEmail(email, data) {
    console.log(`📧 [RESERVATION] Sending to ${email}: ${data.name} → ${data.car}`);
    return this._send(
      email,
      `📋 Reservation Confirmed - ${data.car} | Shivaye Luxury Cars`,
      this.getReservationHtml(data),
      `Hi ${data.name},\n\nYour reservation for ${data.car} is confirmed.\nReservation ID: ${data.resId}\nDate: ${data.date} ${data.time}\nValid until: ${data.validDate} ${data.validTime}`
    );
  }

  // ========== BOOKING CONFIRMATION (mirrors WhatsApp booking template) ==========
  async sendBookingConfirmationEmail(email, data) {
    console.log(`📧 [BOOKING] Sending to ${email}: ${data.name} → ${data.car}`);
    return this._send(
      email,
      `✅ Booking Confirmed - ${data.car} | Shivaye Luxury Cars`,
      this.getBookingHtml(data),
      `Hi ${data.name},\n\nYour booking is confirmed!\nBooking ID: ${data.bookingId}\nCar: ${data.car}\nDate: ${data.date} ${data.time}`
    );
  }

  // ========== WELCOME ==========
  async sendWelcomeEmail(email, name) {
    return this._send(
      email,
      '🎉 Welcome to Shivaye Luxury Cars! Account Activated',
      this.getWelcomeHtml(name)
    );
  }

  // ========== PASSWORD RESET ==========
  async sendPasswordResetEmail(email, resetLink, name) {
    return this._send(
      email,
      '🔐 Reset Your Shivaye Luxury Cars Password',
      this.getPasswordResetHtml(name, resetLink)
    );
  }

  // ========== ORDER CONFIRMATION (generic legacy) ==========
  async sendOrderConfirmation(email, name, orderNumber, orderDetails) {
    return this._send(
      email,
      `✅ Order #${orderNumber} Confirmed - Shivaye Luxury Cars`,
      this.getOrderConfirmationHtml(name, orderNumber, orderDetails)
    );
  }

  // ========== TEST ==========
  async sendTestEmail(toEmail = null) {
    const testEmail = toEmail || config.email.user;
    return this._send(
      testEmail,
      '✅ Shivaye Luxury Cars - Email Service Test',
      this.getTestEmailHtml()
    );
  }

  // ========== ADMIN ALERT ==========
  async sendAdminAlert(type, data) {
    try {
      const webhookUrl = process.env.ADMIN_ALERT_WEBHOOK;
      if (webhookUrl) {
        await axios.post(webhookUrl, {
          type, data, timestamp: new Date().toISOString()
        }).catch(e => console.error('Webhook failed:', e.message));
      }
      if (config.email.adminEmail) {
        await this._send(
          config.email.adminEmail,
          `[URGENT] ${type} | Shivaye Luxury Cars`,
          `<pre>${JSON.stringify(data, null, 2)}</pre>`,
          JSON.stringify(data, null, 2)
        );
      }
    } catch (error) {
      console.error("Failed to send admin alert:", error.message);
    }
  }

  async sendOrderFailureEmail(userId, invoiceNumber, reason) {
    console.log(`Failed order ${invoiceNumber} for user ${userId}: ${reason}`);
  }

  async sendShipmentCreatedNotification(order) {
    console.log(`Shipment created for order ${order._id}, waybill: ${order.waybill}`);
  }

  async initiateRefund(order) {
    console.log(`Initiate refund for order ${order._id}`);
  }

  // ============================================
  // 🎨 HTML TEMPLATES — SHIVAYE LUXURY CARS
  // ============================================

  _baseTemplate(title, headerColor, bodyContent, preheader = '') {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${title}</title>
      </head>
      <body style="margin:0;padding:0;font-family:'Segoe UI',Arial,sans-serif;background:#f4f6f8;">
        <div style="display:none;max-height:0;overflow:hidden;">${preheader}</div>
        <div style="max-width:600px;margin:0 auto;padding:20px;">
          <div style="background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,0.08);">
            <!-- Header -->
            <div style="background:linear-gradient(135deg, ${headerColor} 0%, #0f0f0f 100%);padding:36px 30px;text-align:center;">
              <div style="font-size:38px;margin-bottom:6px;">🚗</div>
              <h1 style="color:#fff;margin:0;font-size:24px;letter-spacing:1px;">SHIVAYE LUXURY CARS</h1>
              <p style="color:#d4af37;margin:6px 0 0;font-size:13px;letter-spacing:3px;">PREMIUM · EXCLUSIVE · TRUSTED</p>
            </div>
            <!-- Body -->
            <div style="padding:36px 32px;color:#2c2c2c;line-height:1.65;font-size:15px;">
              ${bodyContent}
            </div>
            <!-- Footer -->
            <div style="background:#111;padding:26px;text-align:center;color:#999;font-size:12px;">
              <p style="margin:0 0 8px;color:#d4af37;font-weight:bold;letter-spacing:1px;">SHIVAYE LUXURY CARS</p>
              <p style="margin:0 0 8px;">Drive the Extraordinary</p>
              <p style="margin:0;">© ${new Date().getFullYear()} Shivaye Luxury Cars. All rights reserved.</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  getOtpHtml(otp, name) {
    return this._baseTemplate(
      'Your OTP',
      '#4a148c',
      `
        <h2 style="margin:0 0 12px;color:#4a148c;">Hello ${name},</h2>
        <p style="margin:0 0 20px;">Your OTP for verification is:</p>
        <div style="background:#f8f4ff;border:2px dashed #4a148c;border-radius:10px;padding:28px 10px;text-align:center;margin:20px 0;">
          <div style="font-size:46px;font-weight:bold;color:#4a148c;letter-spacing:14px;font-family:monospace;">${otp}</div>
        </div>
        <p style="margin:0 0 8px;"><strong>⏰ Valid for ${config.otp.expiryMinutes} minutes</strong></p>
        <p style="color:#c62828;margin:0;">🔒 Never share this OTP with anyone.</p>
      `,
      `Your OTP: ${otp}`
    );
  }

  getLeadCreateHtml(customerName, carName) {
    return this._baseTemplate(
      'Enquiry Received',
      '#0d47a1',
      `
        <h2 style="margin:0 0 12px;color:#0d47a1;">Hello ${customerName},</h2>
        <p style="margin:0 0 18px;">Thank you for your interest in the <strong>${carName}</strong>.</p>
        <div style="background:#f0f6ff;border-left:4px solid #0d47a1;padding:18px 22px;border-radius:8px;margin:22px 0;">
          <p style="margin:0 0 6px;font-size:13px;color:#666;text-transform:uppercase;letter-spacing:1px;">Vehicle of Interest</p>
          <p style="margin:0;font-size:19px;font-weight:bold;color:#0d47a1;">${carName}</p>
        </div>
        <p style="margin:18px 0;">Our luxury car specialist will reach out to you shortly to discuss availability, pricing, and test-drive options.</p>
        <p style="margin:22px 0 0;color:#555;">Warm regards,<br><strong style="color:#0d47a1;">The Shivaye Luxury Cars Team</strong></p>
      `,
      `Your enquiry for ${carName} has been received.`
    );
  }

  getCarSoldHtml(customerName, carName, soldDate) {
    return this._baseTemplate(
      'Purchase Confirmed',
      '#1b5e20',
      `
        <div style="text-align:center;margin-bottom:14px;">
          <div style="display:inline-block;background:#1b5e20;color:#fff;padding:8px 22px;border-radius:20px;font-size:13px;letter-spacing:2px;">PURCHASE CONFIRMED</div>
        </div>
        <h2 style="margin:14px 0 12px;color:#1b5e20;text-align:center;">Congratulations, ${customerName}! 🎉</h2>
        <p style="margin:0 0 18px;text-align:center;">You are now the proud owner of a luxury vehicle.</p>
        <div style="background:#f1f8e9;border-radius:10px;padding:22px;margin:22px 0;">
          <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <tr><td style="padding:8px 0;color:#666;">Vehicle</td><td style="padding:8px 0;text-align:right;font-weight:bold;color:#1b5e20;">${carName}</td></tr>
            <tr><td style="padding:8px 0;color:#666;">Purchase Date</td><td style="padding:8px 0;text-align:right;font-weight:bold;">${soldDate}</td></tr>
            <tr><td style="padding:8px 0;color:#666;">Status</td><td style="padding:8px 0;text-align:right;font-weight:bold;color:#1b5e20;">SOLD ✅</td></tr>
          </table>
        </div>
        <p style="margin:18px 0;">Our team will contact you regarding documentation and delivery details.</p>
        <p style="margin:22px 0 0;color:#555;">Warm regards,<br><strong style="color:#1b5e20;">The Shivaye Luxury Cars Team</strong></p>
      `,
      `Congratulations on your purchase of ${carName}!`
    );
  }

  getReservationHtml(data) {
    return this._baseTemplate(
      'Reservation Confirmed',
      '#b8860b',
      `
        <div style="text-align:center;margin-bottom:14px;">
          <div style="display:inline-block;background:#b8860b;color:#fff;padding:8px 22px;border-radius:20px;font-size:13px;letter-spacing:2px;">RESERVATION CONFIRMED</div>
        </div>
        <h2 style="margin:14px 0 12px;color:#b8860b;text-align:center;">Hello ${data.name},</h2>
        <p style="margin:0 0 18px;text-align:center;">Your reservation has been successfully confirmed.</p>
        <div style="background:#fdf8e8;border-radius:10px;padding:22px;margin:22px 0;">
          <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <tr><td style="padding:8px 0;color:#666;">Reservation ID</td><td style="padding:8px 0;text-align:right;font-weight:bold;color:#b8860b;">${data.resId}</td></tr>
            <tr><td style="padding:8px 0;color:#666;">Vehicle</td><td style="padding:8px 0;text-align:right;font-weight:bold;">${data.car}</td></tr>
            <tr><td style="padding:8px 0;color:#666;">Date</td><td style="padding:8px 0;text-align:right;">${data.date}</td></tr>
            <tr><td style="padding:8px 0;color:#666;">Time</td><td style="padding:8px 0;text-align:right;">${data.time}</td></tr>
            <tr><td style="padding:8px 0;color:#666;border-top:1px solid #eee;">Valid Until</td><td style="padding:8px 0;text-align:right;border-top:1px solid #eee;">${data.validDate} ${data.validTime}</td></tr>
          </table>
        </div>
        <p style="margin:18px 0;">Please visit us at your reserved time. Contact us to reschedule if needed.</p>
        <p style="margin:22px 0 0;color:#555;">Warm regards,<br><strong style="color:#b8860b;">The Shivaye Luxury Cars Team</strong></p>
      `,
      `Reservation ${data.resId} confirmed for ${data.car}`
    );
  }

  getBookingHtml(data) {
    return this._baseTemplate(
      'Booking Confirmed',
      '#1565c0',
      `
        <div style="text-align:center;margin-bottom:14px;">
          <div style="display:inline-block;background:#1565c0;color:#fff;padding:8px 22px;border-radius:20px;font-size:13px;letter-spacing:2px;">BOOKING CONFIRMED</div>
        </div>
        <h2 style="margin:14px 0 12px;color:#1565c0;text-align:center;">Hello ${data.name},</h2>
        <p style="margin:0 0 18px;text-align:center;">Your appointment with Shivaye Luxury Cars is confirmed.</p>
        <div style="background:#eaf3ff;border-radius:10px;padding:22px;margin:22px 0;">
          <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <tr><td style="padding:8px 0;color:#666;">Booking ID</td><td style="padding:8px 0;text-align:right;font-weight:bold;color:#1565c0;">${data.bookingId}</td></tr>
            <tr><td style="padding:8px 0;color:#666;">Vehicle</td><td style="padding:8px 0;text-align:right;font-weight:bold;">${data.car}</td></tr>
            <tr><td style="padding:8px 0;color:#666;">Date</td><td style="padding:8px 0;text-align:right;">${data.date}</td></tr>
            <tr><td style="padding:8px 0;color:#666;">Time</td><td style="padding:8px 0;text-align:right;">${data.time}</td></tr>
          </table>
        </div>
        <p style="margin:18px 0;">Please arrive 10 minutes early for a smooth experience.</p>
        <p style="margin:22px 0 0;color:#555;">Warm regards,<br><strong style="color:#1565c0;">The Shivaye Luxury Cars Team</strong></p>
      `,
      `Booking ${data.bookingId} confirmed for ${data.car}`
    );
  }

  getWelcomeHtml(name) {
    return this._baseTemplate(
      'Welcome',
      '#0f0f0f',
      `
        <h2 style="margin:0 0 12px;color:#b8860b;">Welcome, ${name}! 🎉</h2>
        <p style="margin:0 0 16px;">Your Shivaye Luxury Cars account is now active.</p>
        <p style="margin:0 0 18px;">Explore our exclusive collection of premium luxury vehicles and start your extraordinary journey today.</p>
        <div style="text-align:center;margin:28px 0;">
          <a href="${config.server.frontendUrl}"
             style="display:inline-block;padding:14px 38px;background:#b8860b;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;letter-spacing:1px;">
            EXPLORE COLLECTION
          </a>
        </div>
        <p style="margin:22px 0 0;color:#555;">Warm regards,<br><strong style="color:#b8860b;">The Shivaye Luxury Cars Team</strong></p>
      `,
      `Welcome to Shivaye Luxury Cars, ${name}!`
    );
  }

  getPasswordResetHtml(name, resetLink) {
    return this._baseTemplate(
      'Password Reset',
      '#c62828',
      `
        <h2 style="margin:0 0 12px;color:#c62828;">Hello ${name},</h2>
        <p style="margin:0 0 20px;">We received a request to reset your Shivaye Luxury Cars account password.</p>
        <div style="text-align:center;margin:28px 0;">
          <a href="${resetLink}"
             style="display:inline-block;padding:14px 38px;background:#c62828;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;letter-spacing:1px;">
            RESET PASSWORD
          </a>
        </div>
        <p style="margin:0 0 8px;"><strong>⏰ This link expires in ${config.otp.expiryMinutes} minutes.</strong></p>
        <p style="margin:18px 0 0;color:#777;font-size:13px;">If you did not request this, please ignore this email or contact our support team.</p>
      `,
      'Reset your Shivaye Luxury Cars password'
    );
  }

  getOrderConfirmationHtml(name, orderNumber, orderDetails) {
    return this._baseTemplate(
      'Order Confirmed',
      '#0d47a1',
      `
        <h2 style="margin:0 0 12px;color:#0d47a1;">Hello ${name},</h2>
        <p style="margin:0 0 16px;">Thank you for your order!</p>
        <div style="background:#f0f6ff;padding:20px;border-radius:8px;margin:20px 0;">
          <p style="margin:0 0 6px;"><strong>Order #:</strong> ${orderNumber}</p>
          <p style="margin:0;"><strong>Total:</strong> ₹${orderDetails.totalPrice || 0}</p>
        </div>
        <p style="margin:22px 0 0;color:#555;">Warm regards,<br><strong style="color:#0d47a1;">The Shivaye Luxury Cars Team</strong></p>
      `,
      `Order ${orderNumber} confirmed`
    );
  }

  getTestEmailHtml() {
    return this._baseTemplate(
      'Email Service Test',
      '#2e7d32',
      `
        <h2 style="margin:0 0 12px;color:#2e7d32;">✅ Email Service Working!</h2>
        <p style="margin:0 0 16px;">Your Shivaye Luxury Cars email configuration is working correctly.</p>
        <p style="font-size:40px;text-align:center;margin:22px 0;">🎉</p>
      `,
      'Email service test successful'
    );
  }
}

// =============================================
// 📱 OTP + WHATSAPP SERVICE
// =============================================
class OtpService {
  constructor(emailService) {
    this.emailService = emailService;
    this.twilioClient = null;
    this.whatsappFrom = null;
    this.initializeTwilio();
  }

  initializeTwilio() {
    if (config.twilio.accountSid && config.twilio.authToken) {
      try {
        this.twilioClient = twilio(config.twilio.accountSid, config.twilio.authToken);
        this.whatsappFrom = `whatsapp:${config.twilio.phoneNumber}`;
        console.log('✅ Twilio WhatsApp service initialized');
        console.log(`📱 From WhatsApp: ${this.whatsappFrom}`);
      } catch (error) {
        console.error('❌ Twilio initialization failed:', error.message);
      }
    } else {
      console.log('⚠️ Twilio not configured - WhatsApp/SMS disabled');
    }
  }

  generateOtp() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  isValidOtp(otp) { return /^\d{6}$/.test(otp); }
  isOtpExpired(otpExpires) { return new Date() > new Date(otpExpires); }

  // ========== CORE WHATSAPP TEMPLATE SENDER ==========
  async sendWhatsAppTemplate(toNumber, contentSid, variables = {}) {
    if (!this.twilioClient) {
      console.log(`⚠️ WhatsApp not sent (Twilio not configured) → ${toNumber}`);
      return null;
    }
    try {
      const message = await this.twilioClient.messages.create({
        from: this.whatsappFrom,
        to: `whatsapp:${toNumber}`,
        contentSid,
        contentVariables: Object.keys(variables).length > 0
          ? JSON.stringify(variables) : undefined,
      });
      console.log(`✅ WhatsApp notification sent to ${toNumber} | SID: ${message.sid}`);
      return message;
    } catch (error) {
      console.error(`❌ WhatsApp failed to ${toNumber}:`, error.message);
      throw error;
    }
  }

  // ========== WHATSAPP + EMAIL DUAL SEND ==========
  // The KEY idea: every WhatsApp scenario ALSO triggers email.
  async sendWhatsAppAndEmail({ phone, email, name, scenario, payload }) {
    const results = { whatsapp: null, email: null, errors: [] };

    // --- WhatsApp (fire & forget except for errors) ---
    try {
      switch (scenario) {
        case 'lead_create':
          results.whatsapp = await this.sendWhatsAppTemplate(
            phone, WA_TEMPLATES.enquiry,
            { "1": payload.customerName, "2": payload.carName }
          );
          break;
        case 'car_sold':
          results.whatsapp = await this.sendWhatsAppTemplate(
            phone, WA_TEMPLATES.reservation,
            {
              "1": payload.customerName, "2": "SOLD", "3": payload.carName,
              "4": payload.soldDate, "5": "N/A", "6": "N/A", "7": "N/A"
            }
          );
          break;
        case 'reservation_confirm':
          results.whatsapp = await this.sendWhatsAppTemplate(
            phone, WA_TEMPLATES.reservation,
            {
              "1": payload.name, "2": payload.resId, "3": payload.car,
              "4": payload.date, "5": payload.time,
              "6": payload.validDate, "7": payload.validTime
            }
          );
          break;
        case 'booking_confirm':
          results.whatsapp = await this.sendWhatsAppTemplate(
            phone, WA_TEMPLATES.booking_confirmation,
            {
              "1": payload.name, "2": payload.bookingId, "3": payload.car,
              "4": payload.date, "5": payload.time
            }
          );
          break;
        default:
          throw new Error(`Unknown WhatsApp scenario: ${scenario}`);
      }
    } catch (e) {
      results.errors.push(`WhatsApp: ${e.message}`);
    }

    // --- Email (only if email provided) ---
    if (email) {
      try {
        switch (scenario) {
          case 'lead_create':
            results.email = await this.emailService.sendLeadCreateEmail(
              email, payload.customerName, payload.carName
            );
            break;
          case 'car_sold':
            results.email = await this.emailService.sendCarSoldEmail(
              email, payload.customerName, payload.carName, payload.soldDate
            );
            break;
          case 'reservation_confirm':
            results.email = await this.emailService.sendReservationConfirmEmail(email, payload);
            break;
          case 'booking_confirm':
            results.email = await this.emailService.sendBookingConfirmationEmail(email, payload);
            break;
        }
      } catch (e) {
        results.errors.push(`Email: ${e.message}`);
      }
    } else {
      console.log(`ℹ️ No email provided for ${scenario} — WhatsApp only`);
    }

    if (results.errors.length) {
      console.warn(`⚠️ Partial failure in ${scenario}:`, results.errors);
    }
    return results;
  }

  // ========== OTP (dual channel) ==========
  async sendOtp(identifier, otp, name = 'User') {
    const isEmail = identifier.includes('@');
    if (isEmail) {
      return await this.emailService.sendOtpEmail(identifier, otp, name);
    } else {
      return await this.sendSmsOtp(identifier, otp);
    }
  }

  async sendSmsOtp(phone, otp) {
    if (!this.twilioClient) {
      console.log(`⚠️ SMS OTP not sent - Twilio not configured`);
      console.log(`📱 OTP for ${phone}: ${otp}`);
      return false;
    }
    try {
      const to = phone.startsWith('+') ? phone : `+91${phone}`;
      await this.twilioClient.messages.create({
        body: `Your Shivaye Luxury Cars verification code is: ${otp}. Valid for ${config.otp.expiryMinutes} minutes.`,
        from: config.twilio.phoneNumber,
        to,
      });
      console.log(`✅ SMS OTP sent to ${phone}`);
      return true;
    } catch (error) {
      console.error('❌ SMS OTP failed:', error.message);
      console.log(`📱 OTP for ${phone}: ${otp}`);
      return false;
    }
  }

  // ========== OTP via Twilio Verify (WhatsApp) ==========
  async sendWhatsAppOtpVerify(toNumber) {
    if (!this.twilioClient || !config.twilio.verifyServiceSid) {
      console.log('⚠️ WhatsApp Verify OTP not sent — not configured');
      return null;
    }
    try {
      const verification = await this.twilioClient.verify.v2
        .services(config.twilio.verifyServiceSid)
        .verifications.create({
          to: `whatsapp:${toNumber}`,
          channel: 'whatsapp',
        });
      console.log(`✅ WhatsApp OTP sent to ${toNumber}`);
      return verification;
    } catch (error) {
      console.error('❌ WhatsApp OTP failed:', error.message);
      throw error;
    }
  }

  async verifyWhatsAppOtp(toNumber, code) {
    if (!this.twilioClient || !config.twilio.verifyServiceSid) {
      console.log('⚠️ WhatsApp Verify not configured');
      return null;
    }
    try {
      const check = await this.twilioClient.verify.v2
        .services(config.twilio.verifyServiceSid)
        .verificationChecks.create({
          to: `whatsapp:${toNumber}`,
          code,
        });
      console.log(`✅ WhatsApp OTP status: ${check.status}`);
      return check;
    } catch (error) {
      console.error('❌ WhatsApp OTP verify failed:', error.message);
      throw error;
    }
  }

  // ========== STANDALONE WRAPPERS (mirror your pasted file) ==========
  // These let existing code call wa.sendXxxMessage() directly.

  async sendLeadCreateMessage(phone, customerName, carName, email = null) {
    return this.sendWhatsAppAndEmail({
      phone, email, name: customerName,
      scenario: 'lead_create',
      payload: { customerName, carName },
    });
  }

  async sendCarSoldMessage(phone, customerName, carName, soldDate, email = null) {
    return this.sendWhatsAppAndEmail({
      phone, email, name: customerName,
      scenario: 'car_sold',
      payload: { customerName, carName, soldDate },
    });
  }

  async sendReservationConfirmMessage(phone, data, email = null) {
    return this.sendWhatsAppAndEmail({
      phone, email: email || data.email || null, name: data.name,
      scenario: 'reservation_confirm',
      payload: data,
    });
  }

  async sendBookingConfirmationMessage(phone, data, email = null) {
    return this.sendWhatsAppAndEmail({
      phone, email: email || data.email || null, name: data.name,
      scenario: 'booking_confirm',
      payload: data,
    });
  }
}

// =============================================
// 🔐 PASSWORD SERVICE (unchanged)
// =============================================
class PasswordService {
  constructor() {
    this.saltRounds = config.password.saltRounds;
    this.encryptionKey = config.password.encryptionKey;
    this.prepareForRegistration = this.prepareForRegistration.bind(this);
    this.validatePassword = this.validatePassword.bind(this);
    this.hashPassword = this.hashPassword.bind(this);
    this.getPasswordMessage = this.getPasswordMessage.bind(this);
  }

  async hashPassword(password) {
    const hash = await bcrypt.hash(password, this.saltRounds);
    return { hash, algorithm: 'bcrypt', cost: this.saltRounds };
  }

  async comparePassword(password, hash) {
    try { return await bcrypt.compare(password, hash); }
    catch { return false; }
  }

  validatePassword(password) {
    let score = 0;
    if (password.length >= 8) score += 1;
    if (password.length >= 12) score += 1;
    if (/[A-Z]/.test(password)) score += 1;
    if (/[a-z]/.test(password)) score += 1;
    if (/[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;
    let strength = 'weak';
    if (score >= 4) strength = 'medium';
    if (score >= 6) strength = 'strong';
    return {
      isValid: password.length >= 8 && score >= 3,
      strength, score,
      message: this.getPasswordMessage(score, strength)
    };
  }

  getPasswordMessage(score, strength) {
    const messages = {
      weak: 'Password too weak. Use at least 8 characters with uppercase, numbers & special characters.',
      medium: 'Password strength is okay, but could be stronger.',
      strong: 'Strong password!'
    };
    return messages[strength] || messages.weak;
  }

  encryptPassword(password) {
    const key = crypto.createHash('sha256').update(this.encryptionKey).digest().slice(0, 32);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    let encrypted = cipher.update(password, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return { encrypted, iv: iv.toString('hex'), authTag: cipher.getAuthTag().toString('hex') };
  }

  decryptPassword(encrypted, iv, authTag) {
    const key = crypto.createHash('sha256').update(this.encryptionKey).digest().slice(0, 32);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'hex'));
    decipher.setAuthTag(Buffer.from(authTag, 'hex'));
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }

  generatePassword(length = 12) {
    const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lower = 'abcdefghijklmnopqrstuvwxyz';
    const nums = '0123456789';
    const syms = '!@#$%^&*()_+-=[]{}|;:,.<>?';
    const all = upper + lower + nums + syms;
    let pwd = '';
    pwd += upper[Math.floor(Math.random() * upper.length)];
    pwd += lower[Math.floor(Math.random() * lower.length)];
    pwd += nums[Math.floor(Math.random() * nums.length)];
    pwd += syms[Math.floor(Math.random() * syms.length)];
    for (let i = 4; i < length; i++) pwd += all[Math.floor(Math.random() * all.length)];
    return pwd.split('').sort(() => Math.random() - 0.5).join('');
  }

  async prepareForRegistration(password, confirmPassword) {
    if (password !== confirmPassword) throw new Error('Passwords do not match');
    const validation = this.validatePassword(password);
    if (!validation.isValid) throw new Error(validation.message);
    const { hash } = await this.hashPassword(password);
    return { hash, validation };
  }

  async verifyLogin(inputPassword, storedHash) {
    if (!storedHash || storedHash.length < 20) return { valid: false, needsRehash: false };
    if (!storedHash.startsWith('$2')) {
      const isMatch = inputPassword === storedHash;
      return { valid: isMatch, needsRehash: isMatch };
    }
    const valid = await bcrypt.compare(inputPassword, storedHash);
    const needsRehash = storedHash.startsWith('$2a$') &&
      parseInt(storedHash.split('$')[2]) < this.saltRounds;
    return { valid, needsRehash };
  }

  analyzeHash(hash) {
    if (!hash || typeof hash !== 'string') return { isValid: false, error: 'Invalid hash' };
    const isBcrypt = /^\$2[aby]\$/.test(hash);
    if (isBcrypt) {
      const parts = hash.split('$');
      return {
        isValid: true,
        algorithm: `bcrypt (${parts[1]})`,
        cost: parseInt(parts[2]),
        salt: parts[3]?.substring(0, 22) || '',
        hashPart: parts[3]?.substring(22) || '',
      };
    }
    return { isValid: false, algorithm: 'unknown/plain', cost: 0 };
  }
}

// =============================================
// 🚀 EXPORT
// =============================================
const emailService = new EmailService();
const otpService = new OtpService(emailService);
const passwordService = new PasswordService();

export default {
  config,
  email: emailService,
  otp: otpService,
  password: passwordService,
  whatsapp: otpService,           // convenience alias: wa.sendLeadCreateMessage(...) etc.
  templates: WA_TEMPLATES,        // exported template SIDs
  utils: {
    generateOtp: () => otpService.generateOtp(),
    isValidOtp: (otp) => otpService.isValidOtp(otp),
    isOtpExpired: (date) => otpService.isOtpExpired(date),
    generatePassword: (length) => passwordService.generatePassword(length),
    sendOrderConfirmation: (email, name, orderNumber, orderDetails) =>
      emailService.sendOrderConfirmation(email, name, orderNumber, orderDetails),
  }
};