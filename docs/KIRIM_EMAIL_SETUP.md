# Kirim.email Configuration Guide

## Overview
Configure email sending for OTP verification using Kirim.email, an Indonesian transactional email service.

## Step 1: Get Kirim.email Credentials

1. Sign up at: https://kirim.email
2. Verify your domain
3. Get your API credentials:
   - API Key (starts with `key_`)
   - API Secret
   - Your verified domain

## Step 2: Configure Environment Variables

Add these to your `.env.local` file:

```env
# Email Provider
EMAIL_PROVIDER=kirim
EMAIL_FROM="POS SaaS"

# Kirim.email Configuration
KIRIM_DOMAIN=weha-id.com
KIRIM_API_KEY=key_c448************************df0a
KIRIM_API_SECRET=aeb3ea7b************************a869
```

**Configuration Details:**
- `EMAIL_PROVIDER=kirim` - Use Kirim.email service
- `EMAIL_FROM` - Your app name (will be combined with domain)
- `KIRIM_DOMAIN` - Your verified domain on Kirim.email
- `KIRIM_API_KEY` - Your API key from Kirim.email dashboard
- `KIRIM_API_SECRET` - Your API secret from Kirim.email dashboard

## Step 3: Test Email Sending

### Option 1: Test via Signup Flow

1. Start dev server: `npm run dev`
2. Go to: `http://localhost:3000/signup`
3. Fill in the form and submit
4. Check recipient's email inbox
5. OTP should arrive within seconds

### Option 2: Test via Debug Endpoint

Create a test script: `scripts/test-kirim-email.ts`

```typescript
import { config } from 'dotenv'
import { resolve } from 'path'

config({ path: resolve(__dirname, '../.env.local') })

async function testKirimEmail() {
  const domain = process.env.KIRIM_DOMAIN
  const apiKey = process.env.KIRIM_API_KEY
  const apiSecret = process.env.KIRIM_API_SECRET
  
  console.log('🧪 Testing Kirim.email configuration...\n')
  console.log(`Domain: ${domain}`)
  console.log(`API Key: ${apiKey?.substring(0, 10)}...`)
  console.log(`API Secret: ${apiSecret?.substring(0, 10)}...\n`)

  const data = new URLSearchParams({
    from: `noreply@${domain}`,
    to: 'recipient@example.com', // Change to your email
    subject: 'Test Email - POS SaaS',
    html: '<h1>Test Email</h1><p>If you receive this, Kirim.email is working!</p>',
    text: 'Test Email - If you receive this, Kirim.email is working!',
  })

  try {
    const response = await fetch('https://smtp-app.kirim.email/api/v4/transactional/message', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'domain': domain!,
        'Authorization': 'Basic ' + Buffer.from(`${apiKey}:${apiSecret}`).toString('base64'),
      },
      body: data.toString(),
    })

    const result = await response.json()
    
    if (response.ok) {
      console.log('✅ Email sent successfully!')
      console.log('Response:', JSON.stringify(result, null, 2))
    } else {
      console.error('❌ Failed to send email')
      console.error('Error:', JSON.stringify(result, null, 2))
    }
  } catch (error) {
    console.error('❌ Error:', error)
  }
}

testKirimEmail()
```

Run test:
```powershell
npx tsx scripts/test-kirim-email.ts
```

## Configuration Examples

### Complete .env.local Example

```env
# Database
DATABASE_URL="postgresql://saas:pelang1@localhost:5432/saas_main"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secret-key-here"

# Email (Kirim.email)
EMAIL_PROVIDER=kirim
EMAIL_FROM="POS SaaS"
KIRIM_DOMAIN=weha-id.com
KIRIM_API_KEY=key_c448df0a
KIRIM_API_SECRET=aeb3ea7ba869
```

## How It Works

### Email Format
Kirim.email will send emails from: `EMAIL_FROM@KIRIM_DOMAIN`

Example: If `EMAIL_FROM=POS SaaS` and `KIRIM_DOMAIN=weha-id.com`, emails will be from:
```
POS SaaS <POS SaaS@weha-id.com>
```

### API Request Flow
1. User submits signup form
2. `send-otp` endpoint generates OTP
3. `sendOTPEmail()` is called
4. Email service detects `EMAIL_PROVIDER=kirim`
5. Makes POST request to Kirim.email API
6. Kirim.email sends the email
7. User receives OTP email

## Features

✅ **Fast Delivery** - Emails sent within seconds
✅ **No Installation** - No need to install nodemailer
✅ **Indonesian Service** - Great for Indonesian businesses
✅ **Transactional Focus** - Optimized for OTP and notifications
✅ **HTML Support** - Beautiful email templates
✅ **Reliable** - Built for transactional emails

## Pricing

Check current pricing at: https://kirim.email/pricing

Typically includes:
- Free tier for testing
- Pay-as-you-go for production
- Volume discounts available

## Troubleshooting

### Error: "Domain not verified"
- Log in to Kirim.email dashboard
- Verify your domain with DNS records
- Wait for verification (can take up to 24 hours)

### Error: "Invalid credentials"
- Check `KIRIM_API_KEY` is correct
- Check `KIRIM_API_SECRET` is correct
- Ensure no extra spaces in .env.local

### Error: "Unauthorized"
- Verify API key and secret are active
- Check domain matches your Kirim.email account

### Email not received
- Check spam folder
- Verify recipient email is valid
- Check Kirim.email dashboard for delivery status
- Ensure sending limit not exceeded

## Switching Between Providers

You can easily switch between email providers by changing `EMAIL_PROVIDER`:

```env
# Use Kirim.email
EMAIL_PROVIDER=kirim

# Use SMTP (Gmail, Outlook, etc.)
EMAIL_PROVIDER=smtp

# Use console logging (development)
EMAIL_PROVIDER=console
```

## API Endpoints

### Send Message
- **URL**: `https://smtp-app.kirim.email/api/v4/transactional/message`
- **Method**: POST
- **Content-Type**: `application/x-www-form-urlencoded`
- **Headers**:
  - `domain`: Your verified domain
  - `Authorization`: Basic auth with API key and secret

### Request Parameters
- `from` - Sender email address
- `to` - Recipient email address
- `subject` - Email subject
- `html` - HTML content
- `text` - Plain text content (optional)

## Best Practices

1. **Use verified domain** - Always verify your domain in Kirim.email dashboard
2. **Monitor delivery** - Check Kirim.email dashboard regularly
3. **Handle errors** - Implement retry logic for failed sends
4. **Test thoroughly** - Test with different email providers (Gmail, Outlook, Yahoo)
5. **Check spam scores** - Ensure emails don't end up in spam

## Security

- ✅ Credentials stored in `.env.local` (not committed to git)
- ✅ Basic authentication with API key/secret
- ✅ HTTPS for all API requests
- ✅ Domain verification prevents spoofing

## Next Steps

After configuration:
1. ✅ Test email sending with test script
2. ✅ Test complete signup flow
3. ✅ Monitor delivery rates in dashboard
4. ✅ Set up domain authentication (SPF, DKIM)
5. ✅ Configure bounce/complaint handling

## Support

- Website: https://kirim.email
- Documentation: https://kirim.email/docs
- Support: support@kirim.email
