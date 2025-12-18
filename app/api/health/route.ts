import { NextResponse } from 'next/server'

/**
 * Simple health check endpoint to verify API routes are accessible
 * GET /api/health
 */
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    message: 'API is running'
  })
}
