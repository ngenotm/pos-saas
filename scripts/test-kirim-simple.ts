/**
 * Simple Kirim.email Test
 * Run: npx tsx scripts/test-kirim-simple.ts
 */

import { config as dotenvConfig } from 'dotenv'
import * as fs from 'fs'
import * as path from 'path'

// Load environment variables
const envPath = path.resolve(process.cwd(), '.env')
if (fs.existsSync(envPath)) {
  dotenvConfig({ path: envPath })
  console.log('✅ Loaded .env file\n')
} else {
  console.warn('⚠️  .env file not found, using hardcoded values\n')
}

async function sendTestEmail() {
  // Configuration - from .env or fallback to hardcoded
  const config = {
    domain: process.env.KIRIM_DOMAIN || 'weha-id.com',
    apiKey: process.env.KIRIM_API_KEY || 'key_c448df0a',
    apiSecret: process.env.KIRIM_API_SECRET || 'aeb3ea7ba869',
    from: process.env.EMAIL_FROM || 'POS SaaS',
    to: process.env.TEST_EMAIL_TO || 'recipient@example.com', // Change this to your email
  }

  console.log('🧪 Testing Kirim.email...\n')
  console.log(`📧 From: ${config.from}@${config.domain}`)
  console.log(`📬 To: ${config.to}`)
  console.log(`🔑 API Key: ${config.apiKey.substring(0, 10)}...\n`)

  // Generate test OTP
  const testOTP = Math.floor(100000 + Math.random() * 900000).toString()

  // Prepare email data
  const data = new URLSearchParams({
    from: `${config.from}@${config.domain}`,
    to: config.to,
    subject: '🧪 Test Email - Kirim.email Configuration',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; background: #ffffff; }
            .header { background: #2563eb; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
            .content { padding: 30px 20px; }
            .success { background: #d4edda; border: 2px solid #c3e6cb; border-radius: 8px; padding: 15px; margin: 20px 0; }
            .otp-box { background: #f4f4f4; border: 2px solid #ddd; border-radius: 8px; padding: 30px; text-align: center; margin: 20px 0; }
            .otp-code { font-size: 36px; font-weight: bold; letter-spacing: 10px; color: #2563eb; margin: 15px 0; font-family: monospace; }
            .info-box { background: #f8f9fa; border-left: 4px solid #2563eb; padding: 15px; margin: 20px 0; }
            .footer { background: #f8f9fa; padding: 20px; text-align: center; font-size: 12px; color: #666; border-radius: 0 0 8px 8px; }
            ul { list-style: none; padding: 0; }
            li { padding: 5px 0; }
            li:before { content: "✓ "; color: #2563eb; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1 style="margin: 0;">✅ Kirim.email Test</h1>
              <p style="margin: 5px 0;">Configuration Successful</p>
            </div>
            
            <div class="content">
              <div class="success">
                <strong>🎉 Congratulations!</strong> Your Kirim.email configuration is working perfectly.
              </div>
              
              <p>This is a test email from your <strong>POS SaaS</strong> application using Kirim.email transactional API.</p>
              
              <div class="otp-box">
                <p style="margin: 0; font-size: 14px; color: #666; text-transform: uppercase; letter-spacing: 2px;">Test OTP Code</p>
                <div class="otp-code">${testOTP}</div>
                <p style="margin: 0; font-size: 12px; color: #999;">This is a sample verification code</p>
              </div>
              
              <div class="info-box">
                <h3 style="margin-top: 0;">Configuration Details:</h3>
                <ul>
                  <li><strong>Domain:</strong> ${config.domain}</li>
                  <li><strong>From:</strong> ${config.from}@${config.domain}</li>
                  <li><strong>Provider:</strong> Kirim.email</li>
                  <li><strong>API Version:</strong> v4</li>
                  <li><strong>Sent at:</strong> ${new Date().toLocaleString('id-ID')}</li>
                </ul>
              </div>
              
              <h3>✨ What This Means:</h3>
              <ul style="padding-left: 20px;">
                <li>Your API credentials are valid</li>
                <li>Domain verification is successful</li>
                <li>Email sending is working correctly</li>
                <li>OTP emails will be delivered to users</li>
              </ul>
              
              <p style="margin-top: 30px; padding: 15px; background: #fff3cd; border: 1px solid #ffeeba; border-radius: 5px;">
                <strong>📝 Next Steps:</strong><br>
                You can now use Kirim.email to send OTP verification emails during user signup in your POS SaaS application.
              </p>
            </div>
            
            <div class="footer">
              <p style="margin: 5px 0;">© ${new Date().getFullYear()} POS SaaS - Powered by Kirim.email</p>
              <p style="margin: 5px 0;">Test email sent at ${new Date().toLocaleTimeString('id-ID')}</p>
            </div>
          </div>
        </body>
      </html>
    `,
    text: `
✅ Kirim.email Test - Configuration Successful

This is a test email from your POS SaaS application using Kirim.email.

Test OTP Code: ${testOTP}

Configuration Details:
- Domain: ${config.domain}
- From: ${config.from}@${config.domain}
- Provider: Kirim.email
- Sent at: ${new Date().toLocaleString('id-ID')}

What This Means:
✓ Your API credentials are valid
✓ Domain verification is successful
✓ Email sending is working correctly
✓ OTP emails will be delivered to users

If you received this email, your Kirim.email configuration is working perfectly!

© ${new Date().getFullYear()} POS SaaS - Powered by Kirim.email
    `,
  })

  try {
    console.log('📤 Sending email...\n')

    const response = await fetch('https://smtp-app.kirim.email/api/v4/transactional/message', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'domain': config.domain,
        'Authorization': 'Basic ' + Buffer.from(`${config.apiKey}:${config.apiSecret}`).toString('base64'),
      },
      body: data.toString(),
    })

    const result = await response.json()

    if (response.ok) {
      console.log('✅ Email sent successfully!\n')
      console.log('📨 Response:')
      console.log(JSON.stringify(result, null, 2))
      console.log(`\n🎉 Success! Check ${config.to} inbox (and spam folder).\n`)
      console.log('📝 Test OTP in email:', testOTP)
      console.log('\n✨ Next steps:')
      console.log('  1. Check your email inbox')
      console.log('  2. Add credentials to .env.local')
      console.log('  3. Test signup flow: http://localhost:3000/signup')
    } else {
      console.error('❌ Failed to send email\n')
      console.error(`Status: ${response.status} ${response.statusText}`)
      console.error('Error:', JSON.stringify(result, null, 2))
      
      console.log('\n💡 Common issues:')
      console.log('  ✗ Domain not verified in Kirim.email dashboard')
      console.log('  ✗ Invalid API key or secret')
      console.log('  ✗ API credentials expired or revoked')
      console.log('  ✗ Domain mismatch')
      
      console.log('\n🔧 Troubleshooting:')
      console.log('  1. Log in to Kirim.email dashboard')
      console.log('  2. Verify your domain with DNS records')
      console.log('  3. Check API credentials are active')
      console.log('  4. Ensure domain matches exactly')
    }
  } catch (error: any) {
    console.error('❌ Request failed:', error.message)
    console.log('\n💡 Check:')
    console.log('  ✗ Internet connection')
    console.log('  ✗ Kirim.email API accessibility')
    console.log('  ✗ Firewall/proxy settings')
  }
}

// Run the test
console.log('═══════════════════════════════════════')
console.log('  Kirim.email Configuration Test')
console.log('═══════════════════════════════════════\n')

sendTestEmail()
