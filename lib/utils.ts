import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Safely format a monetary value (handles Prisma Decimal type)
 * @param value - Decimal, number, or string value
 * @param currency - Currency symbol (default: "$")
 * @returns Formatted currency string (e.g., "$10.50")
 */
export function formatCurrency(value: any, currency: string = "$"): string {
  if (value === null || value === undefined) return `${currency}0.00`
  return `${currency}${Number(value).toFixed(2)}`
}

/**
 * Safely format a decimal value (handles Prisma Decimal type)
 * @param value - Decimal, number, or string value
 * @param decimals - Number of decimal places (default: 2)
 * @returns Formatted decimal string (e.g., "10.50")
 */
export function formatDecimal(value: any, decimals: number = 2): string {
  if (value === null || value === undefined) return "0." + "0".repeat(decimals)
  return Number(value).toFixed(decimals)
}
