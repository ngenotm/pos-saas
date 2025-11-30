# Midtrans Payment Integration Setup

This document explains how to set up Midtrans payment gateway for subscription payments.

## Prerequisites

1. Register for a Midtrans account at [https://dashboard.midtrans.com/](https://dashboard.midtrans.com/)
2. Get your API credentials from the Midtrans dashboard

## Environment Variables

Add the following environment variables to your `.env` or `.env.local` file:

```env
# Midtrans Configuration
# Get these from: https://dashboard.midtrans.com/settings/config_info

# Server Key (for backend API calls)
MIDTRANS_SERVER_KEY=your_server_key_here

# Client Key (for frontend Snap integration)
MIDTRANS_CLIENT_KEY=your_client_key_here
NEXT_PUBLIC_MIDTRANS_CLIENT_KEY=your_client_key_here

# Environment (true for production, false for sandbox)
MIDTRANS_IS_PRODUCTION=false

# Snap URL (optional, defaults to sandbox)
# For production: https://app.midtrans.com/snap/snap.js
# For sandbox: https://app.sandbox.midtrans.com/snap/snap.js
NEXT_PUBLIC_MIDTRANS_SNAP_URL=https://app.sandbox.midtrans.com/snap/snap.js

# Your application URL (for payment callbacks)
NEXTAUTH_URL=http://localhost:3000
```

## Getting Midtrans Credentials

### Sandbox Environment (for testing):
1. Login to [Midtrans Dashboard](https://dashboard.sandbox.midtrans.com/)
2. Go to Settings → Access Keys
3. Copy the **Server Key** and **Client Key**
4. Use test cards for payments: [https://docs.midtrans.com/docs/testing-payment-on-sandbox](https://docs.midtrans.com/docs/testing-payment-on-sandbox)

### Production Environment:
1. Complete merchant registration and verification
2. Login to [Midtrans Production Dashboard](https://dashboard.midtrans.com/)
3. Go to Settings → Access Keys
4. Copy the **Server Key** and **Client Key**
5. Set `MIDTRANS_IS_PRODUCTION=true`
6. Update `NEXT_PUBLIC_MIDTRANS_SNAP_URL` to production URL

## Webhook Configuration

Configure Midtrans webhook to receive payment notifications:

1. Go to Settings → Configuration in Midtrans Dashboard
2. Set **Payment Notification URL** to:
   ```
   https://your-domain.com/api/subscription/payment/notification
   ```
3. Enable the following notification types:
   - Payment Success
   - Payment Pending
   - Payment Failed

## Testing Payments

### Sandbox Test Cards:

**Success Payment:**
- Card Number: `4811 1111 1111 1114`
- CVV: `123`
- Exp: Any future date
- 3DS: `112233`

**Failure Payment:**
- Card Number: `4911 1111 1111 1113`

**For other payment methods**, see: [Midtrans Testing Guide](https://docs.midtrans.com/docs/testing-payment-on-sandbox)

## Payment Flow

1. User selects a subscription plan
2. Frontend calls `/api/subscription/payment/create` to generate Snap token
3. Midtrans Snap popup opens with payment options
4. User completes payment
5. Midtrans sends notification to `/api/subscription/payment/notification`
6. Backend updates subscription status
7. User is redirected back to subscription page

## Currency Conversion

The system uses Indonesian Rupiah (IDR) for Midtrans payments. Update the pricing in the subscription page:

```typescript
const plans = [
  {
    name: "STARTER",
    price: { monthly: 99000, yearly: 990000 }, // in IDR
    // ...
  },
  // ...
]
```

## Troubleshooting

### Payment popup doesn't open:
- Check browser console for errors
- Verify `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` is set
- Ensure Snap script is loaded (check Network tab)

### Webhook not receiving notifications:
- Verify webhook URL is accessible publicly
- Check Midtrans notification logs in dashboard
- Ensure signature verification is working

### Payment status not updating:
- Check server logs for webhook processing errors
- Verify database has `payments` table
- Check Prisma client is regenerated

## Security Notes

- **Never expose Server Key** in frontend code
- Always verify webhook signatures
- Use HTTPS in production
- Keep API credentials secure
- Rotate keys periodically

## Support

- Midtrans Documentation: [https://docs.midtrans.com/](https://docs.midtrans.com/)
- Midtrans Support: [https://midtrans.com/contact-us](https://midtrans.com/contact-us)
- Integration examples: [https://github.com/Midtrans](https://github.com/Midtrans)

## Example .env File

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/pos_saas_main"

# NextAuth
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your_nextauth_secret_here

# Midtrans (Sandbox)
MIDTRANS_SERVER_KEY=SB-Mid-server-xxxxxxxxxxxxx
MIDTRANS_CLIENT_KEY=SB-Mid-client-xxxxxxxxxxxxx
NEXT_PUBLIC_MIDTRANS_CLIENT_KEY=SB-Mid-client-xxxxxxxxxxxxx
MIDTRANS_IS_PRODUCTION=false
NEXT_PUBLIC_MIDTRANS_SNAP_URL=https://app.sandbox.midtrans.com/snap/snap.js

# Email (optional for notifications)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
```
