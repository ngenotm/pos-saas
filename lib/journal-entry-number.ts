/**
 * Journal Entry Number Generator
 * Generates unique, sequential journal entry numbers
 * Format: JE-YYYY-NNNN (e.g., JE-2024-0001)
 */

/**
 * Generates the next journal entry number in sequence
 * @param tenantPrisma - Tenant Prisma client
 * @param prefix - Optional prefix (default: 'JE')
 * @returns Next sequential entry number
 */
export async function generateJournalEntryNumber(
  tenantPrisma: any,
  prefix: string = 'JE'
): Promise<string> {
  const year = new Date().getFullYear()
  const searchPrefix = `${prefix}-${year}-`

  // Find the last entry number for this year
  const lastEntry = await tenantPrisma.journalEntry.findFirst({
    where: {
      entryNumber: {
        startsWith: searchPrefix,
      },
    },
    orderBy: {
      entryNumber: 'desc',
    },
    select: {
      entryNumber: true,
    },
  })

  let nextNumber = 1

  if (lastEntry) {
    // Extract the number from the last entry (e.g., JE-2024-0123 -> 123)
    const match = lastEntry.entryNumber.match(/^[A-Z]+-\d{4}-(\d+)$/)
    if (match) {
      const currentNumber = parseInt(match[1], 10)
      nextNumber = currentNumber + 1
    }
  }

  // Format: JE-2024-0001 (pad to 4 digits)
  return `${searchPrefix}${nextNumber.toString().padStart(4, '0')}`
}

/**
 * Validates that an entry number follows the expected format
 */
export function validateEntryNumberFormat(entryNumber: string): boolean {
  const pattern = /^[A-Z]+-\d{4}-\d{4,}$/
  return pattern.test(entryNumber)
}

/**
 * Parses components from an entry number
 */
export function parseEntryNumber(entryNumber: string): {
  prefix: string
  year: number
  sequence: number
} | null {
  const match = entryNumber.match(/^([A-Z]+)-(\d{4})-(\d+)$/)
  
  if (!match) {
    return null
  }

  return {
    prefix: match[1],
    year: parseInt(match[2], 10),
    sequence: parseInt(match[3], 10),
  }
}

/**
 * Checks if an entry number already exists
 */
export async function isEntryNumberUnique(
  entryNumber: string,
  tenantPrisma: any
): Promise<boolean> {
  const existing = await tenantPrisma.journalEntry.findUnique({
    where: { entryNumber },
  })
  
  return !existing
}

/**
 * Generates a custom entry number with specific parameters
 */
export function generateCustomEntryNumber(
  prefix: string,
  year: number,
  sequence: number,
  paddingLength: number = 4
): string {
  return `${prefix}-${year}-${sequence.toString().padStart(paddingLength, '0')}`
}
