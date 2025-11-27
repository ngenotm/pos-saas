/**
 * Test Kirim.email Configuration
 * Run: npx tsx scripts/test-kirim-email.ts
 */

import { config } from 'dotenv'
import { resolve } from 'path'

// Load environment variables
config({ path: resolve(__dirname, '../.env.local') })

async function testKirimEmail() {
  console.log('🧪 Testing Kirim.email Configuration...\n')

  // Check environment variables
  const domain = process.env.KIRIM_DOMAIN
  const apiKey = process.env.KIRIM_API_KEY
  const apiSecret = process.env.KIRIM_API_SECRET
  const emailFrom = process.env.EMAIL_FROM || 'support'

  if (!domain || !apiKey || !apiSecret) {
    console.error('❌ Missing Kirim.email configuration!')
    console.log('\n💡 Add these to your .env.local file:')
    console.log('EMAIL_PROVIDER=kirim')
    console.log('EMAIL_FROM="POS SaaS"')
    console.log('KIRIM_DOMAIN=your-domain.com')
    console.log('KIRIM_API_KEY=key_xxxxxxxxxxxx')
    console.log('KIRIM_API_SECRET=xxxxxxxxxxxx')
    process.exit(1)
  }

  console.log('✅ Configuration found:')
  console.log(`📧 From: ${emailFrom}@${domain}`)
  console.log(`🌐 Domain: ${domain}`)
  console.log(`🔑 API Key: ${apiKey.substring(0, 10)}...${apiKey.substring(apiKey.length - 4)}`)
  console.log(`🔐 API Secret: ${apiSecret.substring(0, 10)}...${apiSecret.substring(apiSecret.length - 4)}\n`)

  // Get recipient email
  const readline = require('readline')
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  })

  const recipientEmail = await new Promise<string>((resolve) => {
    rl.question('📬 Enter recipient email address: ', (answer: string) => {
      rl.close()
      resolve(answer.trim())
    })
  })

  if (!recipientEmail) {
    console.log('❌ No recipient email provided')
    process.exit(1)
  }

  console.log(`\n📤 Sending test email to ${recipientEmail}...\n`)

  // Generate test OTP
  const testOTP = Math.floor(100000 + Math.random() * 900000).toString()

  // Prepare email data
  const data = new URLSearchParams({
    from: `${emailFrom}@${domain}`,
    to: recipientEmail,
    subject: 'Test Email - POS SaaS Kirim.email Configuration',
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
            <h1>✅ Kirim.email Test Successful!</h1>
            
            <div class="success">
              <p><strong>Congratulations!</strong> Your Kirim.email configuration is working correctly.</p>
            </div>
            
            <p>This is a test email from your <strong>POS SaaS</strong> application.</p>
            
            <div class="otp-box">
              <p style="margin: 0; font-size: 14px; color: #666;">Test OTP Code</p>
              <div class="otp-code">${testOTP}</div>
            </div>
            
            <p>Configuration Details:</p>
            <ul>
              <li>Domain: ${domain}</li>
              <li>From: ${emailFrom}@${domain}</li>
              <li>Provider: Kirim.email</li>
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
    text: `
      Kirim.email Test Successful!
      
      This is a test email from your POS SaaS application.
      
      Test OTP Code: ${testOTP}
      
      Configuration:
      - Domain: ${domain}
      - From: ${emailFrom}@${domain}
      - Provider: Kirim.email
      
      If you received this email, your configuration is working correctly!
    `,
  })

  try {
    // Send request to Kirim.email API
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

    if (response.ok) {
      console.log('✅ Test email sent successfully!\n')
      console.log('📨 Response:', JSON.stringify(result, null, 2))
      console.log(`\n🎉 Kirim.email configuration is working! Check ${recipientEmail} inbox (and spam folder).`)
      console.log('\n📝 Next steps:')
      console.log('  1. Check your email inbox')
      console.log('  2. Test the signup flow: http://localhost:3000/signup')
      console.log('  3. Monitor emails in Kirim.email dashboard')
    } else {
      console.error('❌ Failed to send test email\n')
      console.error('Status:', response.status, response.statusText)
      console.error('Error:', JSON.stringify(result, null, 2))
      
      console.log('\n💡 Troubleshooting tips:')
      console.log('  - Verify your domain is confirmed in Kirim.email dashboard')
      console.log('  - Check API key and secret are correct')
      console.log('  - Ensure API credentials are active')
      console.log('  - Check KIRIM_DOMAIN matches your verified domain')
    }
  } catch (error: any) {
    console.error('❌ Request failed:', error.message)
    console.log('\n💡 Troubleshooting tips:')
    console.log('  - Check your internet connection')
    console.log('  - Verify Kirim.email API is accessible')
    console.log('  - Ensure environment variables are set correctly')
  }
}

testKirimEmail()
