# Quick Email Setup Guide

## Option 1: Kirim.email (Recommended - No Installation)

### 1️⃣ Configure .env.local

```env
EMAIL_PROVIDER=kirim
EMAIL_FROM="POS SaaS"
KIRIM_DOMAIN=weha-id.com
KIRIM_API_KEY=key_c448df0a
KIRIM_API_SECRET=aeb3ea7ba869
```

### 2️⃣ Test Email

```powershell
npx tsx scripts/test-kirim-email.ts
```

Enter your email when prompted.

### 3️⃣ Test OTP Signup

1. Start: `npm run dev`
2. Go to: `http://localhost:3000/signup`
3. Fill form → Check email!

---

## Option 2: SMTP (Gmail/Outlook)

### 1️⃣ Install Nodemailer

```powershell
npm install nodemailer @types/nodemailer
```

### 2️⃣ Configure .env.local

#### Gmail

```env
EMAIL_PROVIDER=smtp
EMAIL_FROM="POS SaaS <your-email@gmail.com>"
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

**Get Gmail App Password:**
- Go to: https://myaccount.google.com/apppasswords
- Generate 16-character password
- Use as `SMTP_PASS`

#### Outlook

```env
EMAIL_PROVIDER=smtp
EMAIL_FROM="POS SaaS <your-email@outlook.com>"
SMTP_HOST=smtp-mail.outlook.com
SMTP_PORT=587
SMTP_USER=your-email@outlook.com
SMTP_PASS=your-password
```

### 3️⃣ Test SMTP

```powershell
npx tsx scripts/test-email.ts
```

---

## ✅ Done!

OTP emails will be sent when users sign up.

**Full Guides:**
- Kirim.email: `docs/KIRIM_EMAIL_SETUP.md`
- SMTP: `docs/SMTP_SETUP.md`
