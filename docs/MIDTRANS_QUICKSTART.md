# Quick Start: Testing Midtrans Payment

Follow these steps to quickly test the Midtrans payment integration locally.

## Step 1: Get Midtrans Sandbox Credentials

1. Visit [Midtrans Sandbox Dashboard](https://dashboard.sandbox.midtrans.com/)
2. Register or login with your account
3. Go to **Settings → Access Keys**
4. Copy your **Server Key** and **Client Key**

## Step 2: Configure Environment Variables

Create or update your `.env.local` file:

```env
# Midtrans Sandbox
MIDTRANS_SERVER_KEY=SB-Mid-server-YOUR_SERVER_KEY_HERE
MIDTRANS_CLIENT_KEY=SB-Mid-client-YOUR_CLIENT_KEY_HERE
NEXT_PUBLIC_MIDTRANS_CLIENT_KEY=SB-Mid-client-YOUR_CLIENT_KEY_HERE
MIDTRANS_IS_PRODUCTION=false
NEXT_PUBLIC_MIDTRANS_SNAP_URL=https://app.sandbox.midtrans.com/snap/snap.js

# Your local URL
NEXTAUTH_URL=http://localhost:3000
```

## Step 3: Run Database Migration

```bash
npx prisma generate
npx prisma migrate dev
```

This creates the `payments` table in your database.

## Step 4: Start the Development Server

```bash
npm run dev
```

Visit: `http://localhost:3000`

## Step 5: Test Payment Flow

1. **Login** to your account
2. Go to **Subscription** page
3. Select a plan (e.g., PROFESSIONAL)
4. Click **Upgrade** or **Activate**
5. Review payment details
6. Click **Pay with Midtrans**

## Step 6: Complete Test Payment

The Midtrans Snap popup will open. Use these test credentials:

### Test Credit Card:
- **Card Number**: `4811 1111 1111 1114`
- **Expiry**: Any future date (e.g., `12/25`)
- **CVV**: `123`
- **3DS OTP**: `112233`

### Test Bank Transfer:
1. Select BCA Virtual Account
2. Copy the VA number shown
3. Go to [Midtrans Simulator](https://simulator.sandbox.midtrans.com/)
4. Enter the VA number and confirm payment

### Test E-Wallet (GoPay):
1. Select GoPay
2. Use the test phone number provided
3. Approve payment in the simulator

## Step 7: Verify Payment

After successful payment:
1. You'll be redirected back to subscription page
2. Check your subscription status - should show **ACTIVE**
3. Check the database `payments` table for the payment record

### Check Payment in Database:

```sql
-- Check payment record
SELECT * FROM payments ORDER BY "createdAt" DESC LIMIT 1;

-- Check subscription status
SELECT id, name, status, plan FROM tenants WHERE status = 'ACTIVE';

-- Check subscription record
SELECT * FROM subscriptions ORDER BY "createdAt" DESC LIMIT 1;
```

## Step 8: Test Webhook (Optional)

To test webhooks locally, you need to expose your local server:

1. **Install ngrok** (if not installed):
   ```bash
   npm install -g ngrok
   ```

2. **Start ngrok**:
   ```bash
   ngrok http 3000
   ```

3. **Copy the HTTPS URL** (e.g., `https://abc123.ngrok.io`)

4. **Configure Midtrans webhook**:
   - Go to [Midtrans Dashboard → Settings → Configuration](https://dashboard.sandbox.midtrans.com/settings/config_info)
   - Set **Payment Notification URL**:
     ```
     https://abc123.ngrok.io/api/subscription/payment/notification
     ```
   - Save settings

5. **Make a test payment** and check your server logs

## Troubleshooting

### Snap Popup Not Opening
- Check browser console for JavaScript errors
- Verify `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` is set correctly
- Check Network tab for Snap script loading

### Payment Status Not Updating
- Check server logs for webhook errors
- Verify database migration ran successfully
- Run `npx prisma generate` again

### TypeScript Errors
```bash
npx prisma generate
# Restart your IDE/editor
```

### Can't See Payments Table
```bash
npx prisma migrate reset  # Warning: This will reset your database!
npx prisma migrate dev
```

## Testing Different Scenarios

### Test Success Payment:
Use card: `4811 1111 1111 1114`

### Test Failed Payment:
Use card: `4911 1111 1111 1113`

### Test Pending Payment:
1. Select Bank Transfer
2. Don't complete the payment
3. Status will remain PENDING

### Test Expired Payment:
1. Create payment
2. Wait for expiration (24 hours in sandbox)
3. Webhook will notify with EXPIRED status

## Next Steps

Once testing is complete:

1. **Test all payment methods** (cards, bank transfer, e-wallets)
2. **Test different subscription plans** (STARTER, PROFESSIONAL, ENTERPRISE)
3. **Test upgrades** from one plan to another
4. **Test billing cycles** (monthly vs yearly)
5. **Review payment records** in database

## Production Deployment

When ready for production:

1. Get production Midtrans credentials
2. Update environment variables
3. Set `MIDTRANS_IS_PRODUCTION=true`
4. Configure production webhook URL (must be HTTPS)
5. Test with real payments (small amounts first)

## Support

- Check `docs/MIDTRANS_SETUP.md` for detailed setup
- Check `docs/MIDTRANS_IMPLEMENTATION.md` for technical details
- Visit [Midtrans Docs](https://docs.midtrans.com/) for API reference

Happy Testing! 🚀
