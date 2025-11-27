/**
 * Test SMTP Email Configuration
 * Run: npx tsx scripts/test-email.ts
 */

import { config } from 'dotenv'
import { resolve } from 'path'

// Load environment variables
config({ path: resolve(__dirname, '../.env.local') })

import nodemailer from 'nodemailer'

async function testSMTP() {
  console.log('🧪 Testing SMTP Configuration...\n')

  // Check environment variables
  const requiredVars = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'EMAIL_FROM']
  const missing = requiredVars.filter(v => !process.env[v])
  
  if (missing.length > 0) {
    console.error('❌ Missing environment variables:', missing.join(', '))
    console.log('\n💡 Add these to your .env.local file:')
    console.log('SMTP_HOST=smtp.gmail.com')
    console.log('SMTP_PORT=587')
    console.log('SMTP_USER=your-email@gmail.com')
    console.log('SMTP_PASS=your-app-password')
    console.log('EMAIL_FROM="Your App <noreply@yourdomain.com>"')
    process.exit(1)
  }

  console.log('✅ Environment variables found')
  console.log(`📧 From: ${process.env.EMAIL_FROM}`)
  console.log(`🌐 Host: ${process.env.SMTP_HOST}:${process.env.SMTP_PORT}`)
  console.log(`👤 User: ${process.env.SMTP_USER}\n`)

  // Create transporter
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: parseInt(process.env.SMTP_PORT || '587') === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  })

  try {
    // Step 1: Verify connection
    console.log('🔌 Testing SMTP connection...')
    await transporter.verify()
    console.log('✅ SMTP connection successful!\n')

    // Step 2: Get recipient email
    const readline = require('readline')
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    })

    const recipientEmail = await new Promise<string>((resolve) => {
      rl.question('📬 Enter recipient email (or press Enter to skip): ', (answer: string) => {
        rl.close()
        resolve(answer.trim() || '')
      })
    })

    if (!recipientEmail) {
      console.log('⏭️  Skipping test email send')
      console.log('✅ SMTP configuration is valid!')
      return
    }

    // Step 3: Send test email
    console.log(`\n📤 Sending test email to ${recipientEmail}...`)
    
    const otp = Math.floor(100000 + Math.random() * 900000).toString()
    
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: recipientEmail,
      subject: 'Test Email - POS SaaS SMTP Configuration',
      text: `
        This is a test email from your POS SaaS application.
        
        Your test OTP code is: ${otp}
        
        If you received this email, your SMTP configuration is working correctly!
      `,
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .success { background: #d4edda; border: 2px solid #c3e6cb; border-radius: 8px; padding: 15px; margin: 20px 0; }
              .otp-box { background: #f4f4f4; border: 2px solid #ddd; border-radius: 8px; padding: 20px; text-align: center; margin: 20px 0; }
              .otp-code { font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #2563eb; margin: 10px 0; }
            </style>
          </head>
          <body>
            <div class="container">
              <h1>✅ SMTP Test Successful!</h1>
              
              <div class="success">
                <p><strong>Congratulations!</strong> Your SMTP configuration is working correctly.</p>
              </div>
              
              <p>This is a test email from your <strong>POS SaaS</strong> application.</p>
              
              <div class="otp-box">
                <p style="margin: 0; font-size: 14px; color: #666;">Test OTP Code</p>
                <div class="otp-code">${otp}</div>
              </div>
              
              <p>Configuration Details:</p>
              <ul>
                <li>Host: ${process.env.SMTP_HOST}</li>
                <li>Port: ${process.env.SMTP_PORT}</li>
                <li>From: ${process.env.EMAIL_FROM}</li>
              </ul>
              
              <p>You can now use this configuration to send OTP emails during user signup.</p>
              
              <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;">
              <p style="font-size: 12px; color: #666;">
                © ${new Date().getFullYear()} POS SaaS. Test email sent at ${new Date().toLocaleString()}.
              </p>
            </div>
          </body>
        </html>
      `,
    })

    console.log('✅ Test email sent successfully!')
    console.log(`📨 Message ID: ${info.messageId}`)
    console.log(`\n🎉 SMTP configuration is working! Check ${recipientEmail} inbox (and spam folder).`)
    
  } catch (error: any) {
    console.error('\n❌ SMTP Error:', error.message)
    
    // Provide helpful error messages
    if (error.message.includes('Invalid login')) {
      console.log('\n💡 Troubleshooting tips:')
      console.log('  - For Gmail: Use an App Password, not your regular password')
      console.log('    Generate one at: https://myaccount.google.com/apppasswords')
      console.log('  - Check that username and password are correct')
      console.log('  - Ensure your email account is active')
    } else if (error.message.includes('ETIMEDOUT') || error.message.includes('ECONNREFUSED')) {
      console.log('\n💡 Troubleshooting tips:')
      console.log('  - Check SMTP_HOST and SMTP_PORT are correct')
      console.log('  - Try port 587 if 465 doesn\'t work (or vice versa)')
      console.log('  - Check if firewall is blocking SMTP ports')
      console.log('  - Verify internet connection')
    }
    
    process.exit(1)
  }
}

testSMTP()
