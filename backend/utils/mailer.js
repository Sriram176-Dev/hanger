import nodemailer from 'nodemailer';

const createTransporter = () => {
  const host = process.env.EMAIL_HOST || 'smtp.gmail.com';
  const port = parseInt(process.env.EMAIL_PORT || '587', 10);
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  if (!user || !pass) {
    console.warn('⚠️ Nodemailer credentials not fully set. Email sending may fail.');
  }

  return nodemailer.createTransport({
    host: host,
    port: port,
    secure: port === 465, // true for 465, false for 587
    auth: {
      user: user,
      pass: pass
    },
    tls: {
      rejectUnauthorized: false
    }
  });
};

export const sendOtpEmail = async (toEmail, otpCode) => {
  try {
    const transporter = createTransporter();
    
    const mailOptions = {
      from: `"GMR Aero Technic Security" <${process.env.EMAIL_USER || 'noreply@gmraero.in'}>`,
      to: toEmail,
      subject: `🔒 GMR Aero Technic MRO - Login Verification Code: ${otpCode}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden; background-color: #ffffff;">
          <div style="background-color: #002B49; padding: 20px; text-align: center; color: #ffffff;">
            <h1 style="margin: 0; font-size: 24px; font-weight: bold; letter-spacing: 1px;">GMR AERO TECHNIC</h1>
            <p style="margin: 5px 0 0 0; font-size: 14px; opacity: 0.9;">MRO Base Operations & Hangar Management</p>
          </div>
          <div style="padding: 30px; color: #333333;">
            <h2 style="color: #002B49; margin-top: 0;">Authentication Code Request</h2>
            <p style="font-size: 15px; line-height: 1.5; color: #555555;">
              A single-use 6-digit One-Time Password (OTP) has been generated for your login attempt at GMR Aero Technic Controller Portal.
            </p>
            <div style="margin: 25px 0; text-align: center; padding: 20px; background: #F0F4F8; border-radius: 8px; border: 1px dashed #002B49;">
              <span style="font-size: 32px; font-weight: bold; font-family: monospace; letter-spacing: 8px; color: #002B49;">${otpCode}</span>
            </div>
            <p style="font-size: 14px; color: #777777;">
              ⏱️ This security code is valid for <strong>10 minutes</strong>. Do not share this code with anyone.
            </p>
          </div>
          <div style="background-color: #F8F9FA; padding: 15px; text-align: center; font-size: 12px; color: #888888; border-top: 1px solid #eeeeee;">
            © ${new Date().getFullYear()} GMR Aero Technic Limited. Automated Security Notification.
          </div>
        </div>
      `,
      text: `GMR Aero Technic Verification Code: ${otpCode}\nThis code expires in 10 minutes.`
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`✉️ [Nodemailer] Successfully sent OTP [ ${otpCode} ] to ${toEmail}. Message ID: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (err) {
    console.error(`❌ [Nodemailer Error] Failed to send email to ${toEmail}:`, err.message);
    return { success: false, error: err.message };
  }
};

export default { sendOtpEmail };
