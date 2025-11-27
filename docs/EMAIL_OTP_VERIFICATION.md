# Email OTP Verification System

## Overview
Added email OTP (One-Time Password) verification to the signup process to prevent fake registrations and verify email ownership.

## Features
- ✅ 6-digit OTP code generation
- ✅ Professional email template with branding
- ✅ 10-minute OTP expiration
- ✅ OTP resend functionality (after 1 minute cooldown)
- ✅ Countdown timer display
- ✅ Email verification confirmation
- ✅ Three-step signup flow

## Signup Flow

### Step 1: Business Information
- Business name
- Plan selection (STARTER, PROFESSIONAL, ENTERPRISE)

### Step 2: User Information
- Full name
- Email address
- Password
- Password confirmation

### Step 3: Email Verification
- 6-digit OTP input
- Email address display
- Countdown timer (10 minutes)
- Resend OTP button (enabled after 1 minute)
- Change email option

## Technical Implementation

### Files Created/Modified

#### 1. `lib/email.ts`
Email service abstraction layer for sending OTP emails.

**Functions:**
- `generateOTP()` - Generates a random 6-digit code
- `sendOTPEmail(email, otp, name)` - Sends OTP with professional HTML template
- `sendEmail(options)` - Base email sending function

**Supported Email Providers:**
- Resend (recommended)
- SendGrid
- AWS SES
- Mailgun

**Current Mode:**
- Development: Logs OTP to console
- Production: Configure with environment variables

#### 2. `lib/otp-store.ts`
Shared in-memory OTP storage.

**Structure:**
```typescript
{
  email: {
    otp: "123456",
    expiresAt: timestamp,
    userData: {
      email, password, name, tenantName, plan
    }
  }
}
```

**Features:**
- Automatic cleanup of expired OTPs (every 5 minutes)
- Temporary storage of signup data
- Type-safe interface

**Production Note:**
For production, replace with Redis or database storage for persistence across server restarts.

#### 3. `app/api/auth/send-otp/route.ts`
POST endpoint to send OTP to user's email.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "name": "John Doe",
  "tenantName": "My Business",
  "plan": "STARTER"
}
```

**Validation:**
1. Checks all required fields are present
2. Validates email uniqueness in database
3. Validates tenant slug uniqueness

**Process:**
1. Generate 6-digit OTP
2. Store OTP with 10-minute expiration
3. Store user signup data temporarily
4. Send OTP email
5. Log OTP to console (development)

**Response:**
```json
{
  "success": true,
  "message": "OTP sent to your email",
  "email": "user@example.com"
}
```

#### 4. `app/api/auth/verify-otp/route.ts`
POST endpoint to verify OTP and create account.

**Request Body:**
```json
{
  "email": "user@example.com",
  "otp": "123456"
}
```

**Validation:**
1. Checks OTP exists for email
2. Validates OTP hasn't expired
3. Verifies OTP matches

**Process on Success:**
1. Hash password
2. Create tenant database
3. Run migrations
4. Create user (with emailVerified timestamp)
5. Create tenant
6. Create tenant membership (OWNER role)
7. Create subscription (14-day trial)
8. Increment database server usage
9. Clear OTP from store

**Response:**
```json
{
  "success": true,
  "user": {
    "id": "user-id",
    "email": "user@example.com",
    "name": "John Doe"
  },
  "tenant": {
    "id": "tenant-id",
    "name": "My Business",
    "slug": "my-business",
    "plan": "STARTER",
    "trialEndsAt": "2024-..."
  }
}
```

**Error Handling:**
- Cleans up tenant database if account creation fails
- Returns appropriate error messages
- Removes expired OTPs automatically

#### 5. `components/tenant-signup-form.tsx`
Updated to include OTP verification step.

**New State:**
- `step` - Extended to include Step 3 (OTP)
- `otp` - OTP input value
- `otpSent` - Flag for OTP sent status
- `remainingTime` - Countdown timer (600 seconds)
- `canResend` - Flag to enable resend button

**New Functions:**
- `handleSendOTP()` - Sends OTP to user's email
- `handleVerifyOTP()` - Verifies OTP and creates account
- `handleResendOTP()` - Resends OTP code
- `formatTime(seconds)` - Formats countdown timer

**UI Features:**
- Mail icon visual indicator
- 6-digit OTP input component
- Real-time countdown timer
- Resend button with 1-minute cooldown
- Change email option
- Auto-login after verification
- Professional error messages

## Email Template

The OTP email includes:
- **Subject:** "Your Verification Code for [App Name]"
- **Content:**
  - Large, styled OTP display (letter-spacing: 8px)
  - 10-minute expiration notice
  - Professional container (max-width: 600px)
  - Responsive design
  - Footer with company branding

## Configuration

### Environment Variables (Production)

```env
# Email Service
EMAIL_PROVIDER=resend  # or sendgrid, ses, mailgun
EMAIL_FROM=noreply@yourdomain.com

# Resend
RESEND_API_KEY=your_api_key

# SendGrid
SENDGRID_API_KEY=your_api_key

# AWS SES
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret

# Mailgun
MAILGUN_API_KEY=your_api_key
MAILGUN_DOMAIN=yourdomain.com
```

## Testing

### Development Mode
1. Go to `/signup`
2. Fill in business information
3. Fill in user information
4. Check terminal/console for OTP code
5. Enter OTP on verification screen
6. Account should be created and auto-login

### Console Output
```
📧 Sending OTP email to: user@example.com
OTP: 123456 (expires in 10 minutes)
🔧 Creating database: tenant_my_business_1234567890
✅ Tenant database created and migrated: tenant_my_business_1234567890
✅ Account created successfully: user@example.com
```

## Security Features

1. **Time-based OTP:** Expires after 10 minutes
2. **Single-use:** OTP is deleted after verification
3. **Email validation:** Checks email uniqueness before sending OTP
4. **Tenant validation:** Checks tenant slug uniqueness
5. **Password hashing:** Uses bcrypt with salt
6. **Auto cleanup:** Expired OTPs removed automatically
7. **Rate limiting:** Resend cooldown (1 minute)
8. **Email verification flag:** Sets `emailVerified` timestamp on user

## User Experience

### Success Flow
1. Enter business details → Continue
2. Enter user details → Continue (OTP sent)
3. Check email for OTP code
4. Enter 6-digit code → Verify
5. Account created → Auto-login → Dashboard

### Error Handling
- Invalid OTP: "Invalid OTP. Please check and try again."
- Expired OTP: "OTP expired. Please request a new one."
- Email taken: "Email already registered"
- Tenant name taken: "Business name already taken"
- Network errors: "An error occurred. Please try again."

## Future Improvements

1. **Redis Integration:**
   ```typescript
   // Replace lib/otp-store.ts with Redis
   import { Redis } from 'ioredis'
   const redis = new Redis(process.env.REDIS_URL)
   await redis.setex(`otp:${email}`, 600, JSON.stringify(data))
   ```

2. **Rate Limiting:**
   - Limit OTP requests per email (e.g., 3 per hour)
   - Block after too many failed attempts

3. **SMS OTP Option:**
   - Add phone number field
   - Send OTP via Twilio/AWS SNS

4. **Email Verification Link:**
   - Alternative to OTP
   - One-click verification

5. **Resend Analytics:**
   - Track resend frequency
   - Monitor abuse patterns

6. **Internationalization:**
   - Multi-language email templates
   - Localized error messages

## Troubleshooting

### OTP Not Received
1. Check spam/junk folder
2. Verify email address is correct
3. Check server logs for email errors
4. Ensure email provider is configured

### OTP Expired
- Request new OTP using "Resend" button
- Check system time is synchronized

### Cannot Resend OTP
- Wait for 1-minute cooldown period
- Check countdown timer

### Database Creation Failed
- Check database server availability
- Verify credentials in database-servers.ts
- Check disk space on database server

### OTP Store Not Shared
- Ensure both send-otp and verify-otp import from lib/otp-store.ts
- In production, use Redis for cross-server sharing

## Notes

- OTP is case-sensitive (numbers only)
- Timer countdown is client-side (expiration checked server-side)
- OTP store is in-memory (production should use Redis)
- Email templates use inline CSS for compatibility
- Auto-login after verification for better UX
- Email verification timestamp set automatically
