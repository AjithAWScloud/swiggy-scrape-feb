import nodemailer from 'nodemailer';

class EmailService {
  private transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  async sendOTP(email: string, otp: string, username: string) {
    try {
      await this.transporter.sendMail({
        from: process.env.SMTP_FROM || 'Restaurant Pricing Manager <noreply@restaurantpricing.com>',
        to: email,
        subject: 'Verify Your Email - Restaurant Pricing Manager',
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
              .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
              .otp-box { background: white; border: 2px dashed #667eea; padding: 20px; text-align: center; margin: 20px 0; border-radius: 8px; }
              .otp-code { font-size: 32px; font-weight: bold; color: #667eea; letter-spacing: 5px; }
              .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>🍽️ Restaurant Pricing Manager</h1>
                <p>Email Verification</p>
              </div>
              <div class="content">
                <h2>Hello ${username}!</h2>
                <p>Thank you for registering with Restaurant Pricing Manager. To complete your registration, please verify your email address.</p>
                
                <div class="otp-box">
                  <p style="margin: 0; color: #666;">Your verification code is:</p>
                  <div class="otp-code">${otp}</div>
                </div>
                
                <p><strong>Important:</strong></p>
                <ul>
                  <li>This code will expire in <strong>10 minutes</strong></li>
                  <li>Do not share this code with anyone</li>
                  <li>If you didn't request this, please ignore this email</li>
                </ul>
                
                <p>Once verified, you'll be able to:</p>
                <ul>
                  <li>Add your restaurant locations</li>
                  <li>Automatically scrape competitor pricing</li>
                  <li>Get optimal price recommendations</li>
                  <li>Analyze market trends</li>
                </ul>
                
                <div class="footer">
                  <p>This is an automated email. Please do not reply.</p>
                  <p>&copy; 2026 Restaurant Pricing Manager. All rights reserved.</p>
                </div>
              </div>
            </div>
          </body>
          </html>
        `,
        text: `
Hello ${username}!

Thank you for registering with Restaurant Pricing Manager.

Your verification code is: ${otp}

This code will expire in 10 minutes.

If you didn't request this, please ignore this email.

---
Restaurant Pricing Manager
        `,
      });

      console.log(`✅ OTP email sent to ${email}`);
      return true;
    } catch (error) {
      console.error('❌ Error sending email:', error);
      throw new Error('Failed to send verification email');
    }
  }

  async sendWelcomeEmail(email: string, username: string, restaurantName: string) {
    try {
      await this.transporter.sendMail({
        from: process.env.SMTP_FROM || 'Restaurant Pricing Manager <noreply@restaurantpricing.com>',
        to: email,
        subject: 'Welcome to Restaurant Pricing Manager!',
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
              .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
              .button { display: inline-block; background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
              .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>🎉 Welcome to Restaurant Pricing Manager!</h1>
              </div>
              <div class="content">
                <h2>Hello ${username}!</h2>
                <p>Congratulations! Your email has been verified and your account for <strong>${restaurantName}</strong> is now active.</p>
                
                <h3>🚀 Getting Started:</h3>
                <ol>
                  <li><strong>Add Your Location</strong> - Enter your restaurant's location to start analyzing competitors</li>
                  <li><strong>Automatic Scraping</strong> - We'll automatically scrape competitor data from Google Maps and Swiggy</li>
                  <li><strong>View Competitors</strong> - Browse all competitor restaurants and their menu prices</li>
                  <li><strong>Analyze Pricing</strong> - Get optimal price recommendations for your dishes</li>
                </ol>
                
                <h3>✨ Key Features:</h3>
                <ul>
                  <li>Real-time competitor pricing data</li>
                  <li>Fuzzy search across all competitor menus</li>
                  <li>Optimal price recommendations</li>
                  <li>Market trend analysis</li>
                  <li>Multiple location support</li>
                </ul>
                
                <p>Ready to optimize your menu pricing?</p>
                
                <div class="footer">
                  <p>Need help? Contact our support team anytime.</p>
                  <p>&copy; 2026 Restaurant Pricing Manager. All rights reserved.</p>
                </div>
              </div>
            </div>
          </body>
          </html>
        `,
      });

      console.log(`✅ Welcome email sent to ${email}`);
      return true;
    } catch (error) {
      console.error('❌ Error sending welcome email:', error);
      return false;
    }
  }
}

export const emailService = new EmailService();
