# SMTP Email Configuration Guide

## Overview
Configure email sending for OTP verification using SMTP (Gmail, Outlook, or custom SMTP server).

## Step 1: Install Nodemailer

Run this command:

```powershell
npm install nodemailer
npm install --save-dev @types/nodemailer
```

## Step 2: Configure Environment Variables

Add these to your `.env.local` file:

### Option A: Gmail SMTP

```env
# Email Provider
EMAIL_PROVIDER=smtp
EMAIL_FROM="Your App Name <noreply@yourdomain.com>"

# Gmail SMTP Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

**Important**: For Gmail, you need to use an **App Password**, not your regular password:
1. Go to: https://myaccount.google.com/apppasswords
2. Select "Mail" and your device
3. Generate password
4. Copy the 16-character password
5. Use it as `SMTP_PASS`

### Option B: Outlook/Hotmail SMTP

```env
# Email Provider
EMAIL_PROVIDER=smtp
EMAIL_FROM="Your App Name <noreply@yourdomain.com>"

# Outlook SMTP Configuration
SMTP_HOST=smtp-mail.outlook.com
SMTP_PORT=587
SMTP_USER=your-email@outlook.com
SMTP_PASS=your-password
```

### Option C: Custom SMTP Server

```env
# Email Provider
EMAIL_PROVIDER=smtp
EMAIL_FROM="Your App Name <noreply@yourdomain.com>"

# Custom SMTP Configuration
SMTP_HOST=smtp.yourserver.com
SMTP_PORT=587
SMTP_USER=your-username
SMTP_PASS=your-password
```

**Port Options:**
- `587` - TLS/STARTTLS (recommended)
- `465` - SSL
- `25` - Unencrypted (not recommended)

### Option D: Development Mode (Console Only)

```env
# Email Provider - logs to console only
EMAIL_PROVIDER=console
EMAIL_FROM="Your App Name <noreply@yourdomain.com>"
```

## Step 3: Test Email Sending

### Test SMTP Connection

Create a test file: `scripts/test-email.ts`

```typescript
import nodemailer from 'nodemailer'

async function testEmail() {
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
    // Verify connection
    await transporter.verify()
    console.log('✅ SMTP connection successful!')

    // Send test email
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: 'recipient@example.com',
      subject: 'Test Email',
      text: 'If you receive this, SMTP is working!',
      html: '<p>If you receive this, <strong>SMTP is working!</strong></p>',
    })

    console.log('✅ Test email sent:', info.messageId)
  } catch (error) {
    console.error('❌ SMTP error:', error)
  }
}

testEmail()
```

Run test:
```powershell
npx tsx scripts/test-email.ts
```

## Step 4: Test OTP Sending

1. Start your dev server: `npm run dev`
2. Go to signup: `http://localhost:3000/signup`
3. Fill in the form and submit
4. Check your email inbox (and spam folder!)
5. You should receive an email with a 6-digit OTP code

## Common SMTP Ports

| Port | Encryption | Description |
|------|------------|-------------|
| 25   | None       | Standard SMTP (often blocked by ISPs) |
| 587  | STARTTLS   | Modern standard, recommended |
| 465  | SSL/TLS    | Legacy SSL port |
| 2525 | STARTTLS   | Alternative port (used by some providers) |

## Popular Email Providers

### Gmail
- Host: `smtp.gmail.com`
- Port: `587` (TLS) or `465` (SSL)
- Requires: App Password (2FA must be enabled)
- Limits: 500 emails/day for free accounts

### Outlook/Hotmail
- Host: `smtp-mail.outlook.com` or `smtp.office365.com`
- Port: `587`
- Auth: Regular password
- Limits: 300 emails/day for free accounts

### Yahoo Mail
- Host: `smtp.mail.yahoo.com`
- Port: `587` or `465`
- Requires: App Password
- Limits: 500 emails/day

### SendGrid (SMTP)
- Host: `smtp.sendgrid.net`
- Port: `587` or `465`
- User: `apikey`
- Pass: Your SendGrid API key
- Limits: 100 emails/day on free tier

### Mailgun (SMTP)
- Host: `smtp.mailgun.org`
- Port: `587` or `465`
- Auth: Your Mailgun SMTP credentials
- Limits: 5,000 emails/month on free tier

## Troubleshooting

### Error: "Invalid login"
- Check username and password are correct
- For Gmail: Use App Password, not regular password
- For Outlook: Ensure account is active

### Error: "Connection timeout"
- Check SMTP host and port
- Ensure firewall isn't blocking SMTP ports
- Try port 587 if 465 doesn't work

### Error: "Self-signed certificate"
```typescript
// Add to transporter config
{
  tls: {
    rejectUnauthorized: false
  }
}
```

### Email goes to spam
- Add SPF record to your domain
- Add DKIM signature
- Use a verified sender domain
- Use a reputable SMTP provider

### Rate limiting
- Gmail: 500/day for free accounts
- Consider using dedicated email service (SendGrid, Mailgun)
- Implement retry logic with exponential backoff

## Security Best Practices

1. **Never commit credentials to git**
   - Always use `.env.local` (already in `.gitignore`)
   - Use environment variables in production

2. **Use App Passwords**
   - Enable 2FA on your email account
   - Generate app-specific passwords

3. **Rotate credentials regularly**
   - Change SMTP passwords periodically
   - Revoke unused app passwords

4. **Use TLS/SSL**
   - Always use port 587 (TLS) or 465 (SSL)
   - Never use unencrypted port 25

5. **Monitor usage**
   - Watch for unusual activity
   - Set up alerts for rate limit warnings

## Production Recommendations

For production, consider using dedicated email services instead of SMTP:

### Resend (Recommended)
```env
EMAIL_PROVIDER=resend
RESEND_API_KEY=re_xxxxxxxxxxxx
EMAIL_FROM="Your App <noreply@yourdomain.com>"
```

Benefits:
- 3,000 free emails/month
- Better deliverability
- Analytics dashboard
- Easy setup

### SendGrid
```env
EMAIL_PROVIDER=sendgrid
SENDGRID_API_KEY=SG.xxxxxxxxxxxx
EMAIL_FROM="Your App <noreply@yourdomain.com>"
```

### AWS SES
```env
EMAIL_PROVIDER=ses
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=xxxxxxxxxxxx
AWS_SECRET_ACCESS_KEY=xxxxxxxxxxxx
EMAIL_FROM="Your App <noreply@yourdomain.com>"
```

## Example: Complete .env.local

```env
# Database
DATABASE_URL="postgresql://saas:pelang1@localhost:5432/saas_main"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secret-key-here"

# Email (Gmail Example)
EMAIL_PROVIDER=smtp
EMAIL_FROM="POS SaaS <noreply@yourdomain.com>"
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-16-char-app-password
```

## Testing Checklist

- [ ] Install nodemailer: `npm install nodemailer @types/nodemailer`
- [ ] Add SMTP credentials to `.env.local`
- [ ] Run test script: `npx tsx scripts/test-email.ts`
- [ ] Check inbox for test email
- [ ] Test OTP signup flow
- [ ] Verify OTP email received
- [ ] Check spam folder if not in inbox
- [ ] Test OTP verification works

## Next Steps

After setting up SMTP:
1. Test the complete signup flow
2. Configure SPF/DKIM for your domain (production)
3. Monitor email delivery rates
4. Set up bounce handling
5. Consider upgrading to dedicated email service for production
