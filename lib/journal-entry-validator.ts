/**
 * Journal Entry Validation Utilities
 * Ensures double-entry bookkeeping rules are enforced
 */

interface JournalEntryLineInput {
  debit: number | string
  credit: number | string
  accountId: string
  description?: string
}

export class JournalEntryValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'JournalEntryValidationError'
  }
}

/**
 * Validates that a journal entry follows double-entry bookkeeping rules
 * @throws {JournalEntryValidationError} if validation fails
 */
export function validateJournalEntry(lines: JournalEntryLineInput[]): boolean {
  // Must have at least 2 lines
  if (lines.length < 2) {
    throw new JournalEntryValidationError(
      'Journal entry must have at least 2 lines (minimum one debit and one credit)'
    )
  }

  let totalDebit = 0
  let totalCredit = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const debit = typeof line.debit === 'string' ? parseFloat(line.debit) : line.debit
    const credit = typeof line.credit === 'string' ? parseFloat(line.credit) : line.credit

    // Validate numeric values
    if (isNaN(debit) || isNaN(credit)) {
      throw new JournalEntryValidationError(
        `Line ${i + 1}: Debit and credit must be valid numbers`
      )
    }

    // Validate non-negative
    if (debit < 0 || credit < 0) {
      throw new JournalEntryValidationError(
        `Line ${i + 1}: Debit and credit cannot be negative`
      )
    }

    // Each line must have either debit OR credit, not both
    if (debit > 0 && credit > 0) {
      throw new JournalEntryValidationError(
        `Line ${i + 1}: A line cannot have both debit and credit amounts`
      )
    }

    // Each line must have at least one non-zero value
    if (debit === 0 && credit === 0) {
      throw new JournalEntryValidationError(
        `Line ${i + 1}: A line must have either a debit or credit amount`
      )
    }

    // Validate account ID
    if (!line.accountId || line.accountId.trim() === '') {
      throw new JournalEntryValidationError(
        `Line ${i + 1}: Account ID is required`
      )
    }

    totalDebit += debit
    totalCredit += credit
  }

  // Total debits must equal total credits
  // Use toFixed to handle floating point precision issues
  if (totalDebit.toFixed(2) !== totalCredit.toFixed(2)) {
    throw new JournalEntryValidationError(
      `Total debits ($${totalDebit.toFixed(2)}) must equal total credits ($${totalCredit.toFixed(2)}). Difference: $${Math.abs(totalDebit - totalCredit).toFixed(2)}`
    )
  }

  return true
}

/**
 * Validates that an account exists and is active
 */
export async function validateAccount(
  accountId: string,
  tenantPrisma: any
): Promise<boolean> {
  const account = await tenantPrisma.account.findUnique({
    where: { id: accountId },
  })

  if (!account) {
    throw new JournalEntryValidationError(
      `Account not found: ${accountId}`
    )
  }

  if (!account.isActive) {
    throw new JournalEntryValidationError(
      `Account is inactive: ${account.code} - ${account.name}`
    )
  }

  return true
}

/**
 * Validates all accounts in a journal entry
 */
export async function validateJournalEntryAccounts(
  lines: JournalEntryLineInput[],
  tenantPrisma: any
): Promise<boolean> {
  const accountIds = [...new Set(lines.map(line => line.accountId))]
  
  for (const accountId of accountIds) {
    await validateAccount(accountId, tenantPrisma)
  }

  return true
}

/**
 * Validates date is not in the future
 */
export function validateEntryDate(date: Date): boolean {
  const now = new Date()
  if (date > now) {
    throw new JournalEntryValidationError(
      'Entry date cannot be in the future'
    )
  }
  return true
}

/**
 * Validates that an entry can be modified (is in DRAFT status)
 */
export function validateCanModifyEntry(status: string): boolean {
  if (status !== 'DRAFT') {
    throw new JournalEntryValidationError(
      `Cannot modify journal entry with status: ${status}. Only DRAFT entries can be modified.`
    )
  }
  return true
}

/**
 * Validates that an entry can be posted
 */
export function validateCanPostEntry(status: string): boolean {
  if (status !== 'DRAFT') {
    throw new JournalEntryValidationError(
      `Cannot post journal entry with status: ${status}. Only DRAFT entries can be posted.`
    )
  }
  return true
}

/**
 * Validates that an entry can be voided
 */
export function validateCanVoidEntry(status: string): boolean {
  if (status !== 'POSTED') {
    throw new JournalEntryValidationError(
      `Cannot void journal entry with status: ${status}. Only POSTED entries can be voided.`
    )
  }
  return true
}

/**
 * Complete validation for creating a journal entry
 */
export async function validateCreateJournalEntry(
  data: {
    date: Date
    description: string
    lines: JournalEntryLineInput[]
  },
  tenantPrisma: any
): Promise<boolean> {
  // Validate description
  if (!data.description || data.description.trim() === '') {
    throw new JournalEntryValidationError('Description is required')
  }

  // Validate date
  validateEntryDate(data.date)

  // Validate lines
  validateJournalEntry(data.lines)

  // Validate accounts
  await validateJournalEntryAccounts(data.lines, tenantPrisma)

  return true
}

/**
 * Helper to format validation error messages for API responses
 */
export function formatValidationError(error: unknown): {
  success: false
  error: string
  type: string
} {
  if (error instanceof JournalEntryValidationError) {
    return {
      success: false,
      error: error.message,
      type: 'validation_error',
    }
  }

  return {
    success: false,
    error: 'An unexpected error occurred',
    type: 'unknown_error',
  }
}
