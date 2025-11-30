import midtransClient from 'midtrans-client'

// Validate environment variables
if (!process.env.MIDTRANS_SERVER_KEY) {
  throw new Error('MIDTRANS_SERVER_KEY is not defined in environment variables')
}

if (!process.env.MIDTRANS_CLIENT_KEY) {
  throw new Error('MIDTRANS_CLIENT_KEY is not defined in environment variables')
}

// Initialize Midtrans Snap API
export const snap = new midtransClient.Snap({
  isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
  serverKey: process.env.MIDTRANS_SERVER_KEY,
  clientKey: process.env.MIDTRANS_CLIENT_KEY,
})

// Initialize Midtrans Core API (for transaction status checking)
export const coreApi = new midtransClient.CoreApi({
  isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
  serverKey: process.env.MIDTRANS_SERVER_KEY,
  clientKey: process.env.MIDTRANS_CLIENT_KEY,
})

// Helper function to create Snap transaction
export async function createSnapTransaction(params: {
  orderId: string
  grossAmount: number
  customerDetails: {
    first_name: string
    email: string
    phone?: string
  }
  itemDetails: Array<{
    id: string
    name: string
    price: number
    quantity: number
  }>
}) {
  try {
    const parameter = {
      transaction_details: {
        order_id: params.orderId,
        gross_amount: params.grossAmount,
      },
      customer_details: params.customerDetails,
      item_details: params.itemDetails,
      callbacks: {
        finish: `${process.env.NEXTAUTH_URL}/dashboard/subscription?status=success`,
        error: `${process.env.NEXTAUTH_URL}/dashboard/subscription?status=error`,
        pending: `${process.env.NEXTAUTH_URL}/dashboard/subscription?status=pending`,
      },
    }

    const transaction = await snap.createTransaction(parameter)
    return transaction
  } catch (error) {
    console.error('Error creating Snap transaction:', error)
    throw error
  }
}

// Helper function to check transaction status
export async function checkTransactionStatus(orderId: string) {
  try {
    const status = await coreApi.transaction.status(orderId)
    return status
  } catch (error) {
    console.error('Error checking transaction status:', error)
    throw error
  }
}

// Helper function to verify notification signature
export function verifySignatureKey(
  orderId: string,
  statusCode: string,
  grossAmount: string,
  signatureKey: string
): boolean {
  const crypto = require('crypto')
  const serverKey = process.env.MIDTRANS_SERVER_KEY!
  
  const hash = crypto
    .createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest('hex')
  
  return hash === signatureKey
}

// Map Midtrans transaction status to our subscription status
export function mapTransactionStatus(transactionStatus: string, fraudStatus?: string): string {
  if (fraudStatus === 'challenge' || fraudStatus === 'deny') {
    return 'FAILED'
  }

  switch (transactionStatus) {
    case 'capture':
    case 'settlement':
      return 'ACTIVE'
    case 'pending':
      return 'PENDING'
    case 'deny':
    case 'cancel':
    case 'expire':
      return 'FAILED'
    default:
      return 'PENDING'
  }
}
