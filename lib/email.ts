/**
 * Email service for sending OTP and other transactional emails
 * Supports:
 * - Kirim.email (Indonesian email service)
 * - SMTP (Gmail, Outlook, custom SMTP servers)
 * - Resend
 * - SendGrid
 * - AWS SES
 */

interface SendEmailParams {
  to: string
  subject: string
  html: string
  text?: string
}

// Get email provider from environment
const EMAIL_PROVIDER = process.env.EMAIL_PROVIDER || 'console' // 'kirim', 'smtp', 'resend', 'sendgrid', 'ses', 'console'

// Send email based on configured provider
export async function sendEmail({ to, subject, html, text }: SendEmailParams) {
  const from = process.env.EMAIL_FROM || 'noreply@yourdomain.com'
  
  try {
    switch (EMAIL_PROVIDER) {
      case 'kirim': {
        // Kirim.email transactional API
        const domain = process.env.KIRIM_DOMAIN
        const apiKey = process.env.KIRIM_API_KEY
        const apiSecret = process.env.KIRIM_API_SECRET
        
        if (!domain || !apiKey || !apiSecret) {
          throw new Error('Kirim.email configuration missing. Please set KIRIM_DOMAIN, KIRIM_API_KEY, and KIRIM_API_SECRET in .env.local')
        }

        const data = new URLSearchParams({
          from: `${from}@${domain}`,
          to,
          subject,
          html,
          text: text || '',
        })

        const response = await fetch('https://smtp-app.kirim.email/api/v4/transactional/message', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'domain': domain,
            'Authorization': 'Basic ' + Buffer.from(`${apiKey}:${apiSecret}`).toString('base64'),
          },
          body: data.toString(),
        })

        const result = await response.json()
        
        if (!response.ok) {
          throw new Error(`Kirim.email error: ${JSON.stringify(result)}`)
        }

        console.log('✅ Email sent via Kirim.email:', result)
        return { success: true, messageId: result.message_id || result.id }
      }

      case 'smtp': {
        // SMTP with nodemailer
        const nodemailer = await import('nodemailer')
        
        const host = process.env.SMTP_HOST
        const port = parseInt(process.env.SMTP_PORT || '587')
        const user = process.env.SMTP_USER
        const pass = process.env.SMTP_PASS
        
        if (!host || !user || !pass) {
          throw new Error('SMTP configuration missing. Please set SMTP_HOST, SMTP_USER, and SMTP_PASS in .env.local')
        }

        const transporter = nodemailer.default.createTransport({
          host,
          port,
          secure: port === 465,
          auth: { user, pass },
        })

        const info = await transporter.sendMail({
          from,
          to,
          subject,
          html,
          text,
        })
        
        console.log('✅ Email sent via SMTP:', info.messageId)
        return { success: true, messageId: info.messageId }
      }

      case 'resend': {
        // Example with Resend
        // const { Resend } = await import('resend')
        // const resend = new Resend(process.env.RESEND_API_KEY)
        // const { data } = await resend.emails.send({
        //   from,
        //   to,
        //   subject,
        //   html,
        //   text
        // })
        // console.log('✅ Email sent via Resend:', data.id)
        // return { success: true, messageId: data.id }
        throw new Error('Resend not configured. Please install: npm install resend')
      }

      case 'sendgrid': {
        // Example with SendGrid
        // const sgMail = await import('@sendgrid/mail')
        // sgMail.default.setApiKey(process.env.SENDGRID_API_KEY!)
        // const [response] = await sgMail.default.send({
        //   from,
        //   to,
        //   subject,
        //   html,
        //   text
        // })
        // console.log('✅ Email sent via SendGrid:', response.statusCode)
        // return { success: true, messageId: response.headers['x-message-id'] }
        throw new Error('SendGrid not configured. Please install: npm install @sendgrid/mail')
      }

      case 'ses': {
        // Example with AWS SES
        // const { SESClient, SendEmailCommand } = await import('@aws-sdk/client-ses')
        // const client = new SESClient({ region: process.env.AWS_REGION })
        // const command = new SendEmailCommand({
        //   Source: from,
        //   Destination: { ToAddresses: [to] },
        //   Message: {
        //     Subject: { Data: subject },
        //     Body: {
        //       Html: { Data: html },
        //       Text: { Data: text }
        //     }
        //   }
        // })
        // const response = await client.send(command)
        // console.log('✅ Email sent via AWS SES:', response.MessageId)
        // return { success: true, messageId: response.MessageId }
        throw new Error('AWS SES not configured. Please install: npm install @aws-sdk/client-ses')
      }

      case 'console':
      default: {
        // Development mode - log to console
        console.log('\n📧 ========== EMAIL ==========')
        console.log('From:', from)
        console.log('To:', to)
        console.log('Subject:', subject)
        console.log('Text:', text)
        console.log('============================\n')
        return { success: true }
      }
    }
  } catch (error) {
    console.error('❌ Email send error:', error)
    throw error
  }
}

export async function sendOTPEmail(email: string, otp: string, name: string) {
  const subject = 'Verify Your Email - POS SaaS'
  
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
          }
          .container {
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
          }
          .otp-box {
            background: #f4f4f4;
            border: 2px solid #ddd;
            border-radius: 8px;
            padding: 20px;
            text-align: center;
            margin: 20px 0;
          }
          .otp-code {
            font-size: 32px;
            font-weight: bold;
            letter-spacing: 8px;
            color: #2563eb;
            margin: 10px 0;
          }
          .footer {
            margin-top: 30px;
            font-size: 12px;
            color: #666;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <h1>Verify Your Email</h1>
          <p>Hi ${name},</p>
          <p>Thank you for signing up! Please use the following code to verify your email address:</p>
          
          <div class="otp-box">
            <p style="margin: 0; font-size: 14px; color: #666;">Your verification code</p>
            <div class="otp-code">${otp}</div>
            <p style="margin: 0; font-size: 12px; color: #999;">This code will expire in 10 minutes</p>
          </div>
          
          <p>If you didn't request this code, please ignore this email.</p>
          
          <div class="footer">
            <p>© ${new Date().getFullYear()} POS SaaS. All rights reserved.</p>
          </div>
        </div>
      </body>
    </html>
  `
  
  const text = `
    Hi ${name},
    
    Thank you for signing up! Please use the following code to verify your email address:
    
    ${otp}
    
    This code will expire in 10 minutes.
    
    If you didn't request this code, please ignore this email.
  `
  
  return sendEmail({
    to: email,
    subject,
    html,
    text
  })
}

// Generate 6-digit OTP
export function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}
