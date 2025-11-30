# API Tokens UI - User Guide

## Overview

The API Tokens management interface allows you to generate and manage authentication tokens for external integrations like POS devices, mobile apps, and other systems that need to access your data.

## Accessing the API Tokens Page

1. Log in to your tenant dashboard
2. Click on **"API Tokens"** in the sidebar navigation (located under POS Devices)
3. You'll see a list of all your existing tokens

## Generating a New Token

### Step 1: Click "Generate Token"

Click the **"Generate Token"** button in the top-right corner of the page.

### Step 2: Fill in Token Details

You'll need to provide:

#### Token Name (Required)
- A descriptive name to identify where this token is used
- Examples:
  - "POS Terminal 1"
  - "Mobile App - Store Downtown"
  - "Inventory Sync Service"

#### Permissions Scope
Choose what this token can access:

- **sync:read** (Recommended for most cases)
  - Read master data: categories, products, customers, inventory
  - Best for: POS devices, mobile apps that need to download data

- **sync:write**
  - Write sync data back to the system
  - Best for: Systems that need to update master data

- **orders:read**
  - Read orders
  - Best for: Reporting tools, analytics systems

- **orders:create**
  - Create new orders
  - Best for: External ordering systems, POS devices

- **\* (Full Access)** ⚠️
  - All permissions
  - **Use with caution** - only for trusted systems

#### Expiration
Choose when the token should expire:

- **30 days** - For testing/development
- **90 days** - For short-term integrations
- **180 days** - For medium-term use
- **1 year** (Recommended) - For production POS devices
- **2 years** - For long-term integrations
- **Never expires** - Use carefully, requires manual revocation

### Step 3: Save Your Token

**⚠️ CRITICAL: The token is only shown ONCE!**

After clicking "Generate Token":

1. A dialog will appear with your new token
2. **Copy the token immediately** using the "Copy" button
3. Store it in a secure location:
   - Environment variables
   - Secrets manager
   - Password vault
4. **Never:**
   - Commit it to version control (Git)
   - Share it in emails or chat messages
   - Log it in application logs

### Step 4: Use the Token

Include the token in your API requests as a Bearer token:

```bash
curl https://your-domain.com/api/v1/sync/master \
  -H "Authorization: Bearer your-token-here"
```

The dialog provides example code for common use cases.

## Managing Existing Tokens

### Viewing Token Information

For each token, you can see:

- **Name** - The descriptive name you gave it
- **Scope** - What permissions it has
- **Status** - Active or Expired (shown as a red badge)
- **Created** - When and by whom
- **Last Used** - When it was last used (if ever)
- **Expires** - Expiration date or "Never expires"

### Token Status Indicators

- **Green badge** - Active token with read-only scope
- **Yellow badge** - Active token with write permissions
- **Red badge** - Token with full access OR expired token

### Revoking a Token

To revoke (delete) a token:

1. Find the token in the list
2. Click the **"Revoke"** button on the right
3. Confirm the action
4. The token will be immediately invalidated and deleted

**Note:** Any system using this token will immediately lose access.

## Security Best Practices

### ✅ DO:

1. **Use specific names** - "POS Terminal 5" instead of "Token 1"
2. **Set expiration dates** - Tokens should expire eventually
3. **Use minimum permissions** - Only grant the scope needed
4. **Store securely** - Use environment variables or secret managers
5. **Revoke unused tokens** - Clean up old tokens regularly
6. **Monitor last used** - Check for suspicious activity

### ❌ DON'T:

1. **Don't share tokens** - Each device should have its own token
2. **Don't commit to Git** - Never store tokens in source code
3. **Don't use \* scope** - Unless absolutely necessary
4. **Don't skip expiration** - Always set an expiration date
5. **Don't keep expired tokens** - Revoke them after expiry
6. **Don't reuse tokens** - Generate new ones for each integration

## Troubleshooting

### "Invalid or expired API token" error

**Causes:**
- Token has expired
- Token was revoked
- Token was copied incorrectly

**Solutions:**
1. Check if token is expired (red badge in UI)
2. Generate a new token
3. Ensure no extra spaces when copying

### "Insufficient permissions" error

**Causes:**
- Token doesn't have required scope
- Trying to write with a read-only token

**Solutions:**
1. Check token scope in the UI
2. Generate new token with appropriate scope
3. Review API endpoint requirements

### "Tenant account is not active" error

**Causes:**
- Subscription has expired
- Account is suspended

**Solutions:**
1. Check subscription status
2. Renew subscription
3. Contact support

### Token not working after generation

**Checklist:**
1. ✅ Copied the entire token (64 characters)
2. ✅ No extra spaces before/after token
3. ✅ Using correct header format: `Authorization: Bearer {token}`
4. ✅ Token hasn't expired yet
5. ✅ Account subscription is active

## API Endpoints

Tokens work with these endpoints:

- `GET /api/v1/sync/master` - Download master data (requires `sync:read`)
- More endpoints will support tokens in future updates

## Questions?

If you have questions or issues:
1. Check this documentation
2. Review the API Token Authentication docs
3. Contact support with your tenant ID (never send the token!)

---

**Remember:** Treat API tokens like passwords - keep them secure! 🔒
