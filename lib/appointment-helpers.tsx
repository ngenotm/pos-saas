/**
 * Appointment Helper Library
 * 
 * Centralized utility functions for appointment management across the application.
 * This module provides reusable functions for status management, UI helpers, and business logic.
 * 
 * @module lib/appointment-helpers
 */

import React from "react"
import {
  IconCalendar,
  IconCheck,
  IconUserCheck,
  IconPlayerPlay,
  IconCircleCheck,
  IconX,
  IconUserX,
} from "@tabler/icons-react"

/**
 * Appointment Status Types
 */
export type AppointmentStatus =
  | "SCHEDULED"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "IN_PROGRESS"
  | "CHECKOUT"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW"
  | "RESCHEDULED"

/**
 * Payment Status Types
 */
export type PaymentStatus =
  | "UNPAID"
  | "DEPOSIT_PAID"
  | "PAID"
  | "REFUNDED"

/**
 * Badge Variant Types (from shadcn/ui)
 */
export type BadgeVariant = "default" | "secondary" | "destructive" | "outline"

/**
 * Status Transition Interface
 */
export interface StatusTransition {
  status: AppointmentStatus
  label: string
  icon: React.ReactNode
  variant?: "default" | "destructive"
  description?: string
}

// ============================================================================
// STATUS MANAGEMENT FUNCTIONS
// ============================================================================

/**
 * Get available status transitions based on current appointment status
 * 
 * @param currentStatus - The current status of the appointment
 * @returns Array of available status transitions with labels, icons, and descriptions
 * 
 * @example
 * const transitions = getAvailableStatusTransitions("SCHEDULED")
 * // Returns: [{ status: "CONFIRMED", label: "Confirm Appointment", ... }, ...]
 */
export function getAvailableStatusTransitions(
  currentStatus: AppointmentStatus
): StatusTransition[] {
  const transitions: StatusTransition[] = []

  switch (currentStatus) {
    case "SCHEDULED":
      transitions.push(
        {
          status: "CONFIRMED",
          label: "Confirm Appointment",
          icon: <IconCheck className="mr-2 h-4 w-4" />,
          description: "Confirm the customer's booking",
        },
        {
          status: "CHECKED_IN",
          label: "Check In",
          icon: <IconUserCheck className="mr-2 h-4 w-4" />,
          description: "Customer has arrived",
        },
        {
          status: "RESCHEDULED",
          label: "Reschedule",
          icon: <IconCalendar className="mr-2 h-4 w-4" />,
          description: "Mark for rescheduling",
        }
      )
      break

    case "CONFIRMED":
      transitions.push(
        {
          status: "CHECKED_IN",
          label: "Check In",
          icon: <IconUserCheck className="mr-2 h-4 w-4" />,
          description: "Customer has arrived",
        },
        {
          status: "RESCHEDULED",
          label: "Reschedule",
          icon: <IconCalendar className="mr-2 h-4 w-4" />,
          description: "Mark for rescheduling",
        }
      )
      break

    case "CHECKED_IN":
      transitions.push({
        status: "IN_PROGRESS",
        label: "Start Service",
        icon: <IconPlayerPlay className="mr-2 h-4 w-4" />,
        description: "Begin the service",
      })
      break

    case "IN_PROGRESS":
      transitions.push({
        status: "CHECKOUT",
        label: "Check Out",
        icon: <IconCheck className="mr-2 h-4 w-4" />,
        description: "Service completed, ready for invoice",
      })
      break

    case "CHECKOUT":
      // After checkout, create invoice button appears
      // Creating invoice will automatically set status to COMPLETED
      break

    case "RESCHEDULED":
      transitions.push(
        {
          status: "SCHEDULED",
          label: "Back to Scheduled",
          icon: <IconCalendar className="mr-2 h-4 w-4" />,
          description: "Restore to scheduled",
        },
        {
          status: "CONFIRMED",
          label: "Confirm New Time",
          icon: <IconCheck className="mr-2 h-4 w-4" />,
          description: "Confirm rescheduled time",
        }
      )
      break
  }

  // Add common transitions for all non-terminal states
  if (!isTerminalStatus(currentStatus)) {
    transitions.push(
      {
        status: "NO_SHOW",
        label: "No Show",
        icon: <IconUserX className="mr-2 h-4 w-4" />,
        variant: "destructive",
        description: "Customer didn't arrive",
      },
      {
        status: "CANCELLED",
        label: "Cancel",
        icon: <IconX className="mr-2 h-4 w-4" />,
        variant: "destructive",
        description: "Cancel this appointment",
      }
    )
  }

  return transitions
}

/**
 * Check if a status is terminal (no further transitions allowed)
 * 
 * @param status - The appointment status to check
 * @returns True if the status is terminal
 * 
 * @example
 * isTerminalStatus("COMPLETED") // true
 * isTerminalStatus("IN_PROGRESS") // false
 */
export function isTerminalStatus(status: AppointmentStatus): boolean {
  return ["COMPLETED", "CANCELLED", "NO_SHOW"].includes(status)
}

/**
 * Check if an appointment can be edited based on its status
 * 
 * @param status - The appointment status
 * @returns True if the appointment can be edited
 */
export function canEditAppointment(status: AppointmentStatus): boolean {
  return !isTerminalStatus(status)
}

/**
 * Check if an invoice can be created for the appointment
 * 
 * @param status - The appointment status
 * @returns True if invoice creation is allowed
 */
export function canCreateInvoice(status: AppointmentStatus): boolean {
  return status === "CHECKOUT"
}

// ============================================================================
// UI HELPER FUNCTIONS - STATUS
// ============================================================================

/**
 * Get the badge variant for a given appointment status
 * 
 * @param status - The appointment status
 * @returns Badge variant for UI component
 * 
 * @example
 * getStatusBadgeVariant("COMPLETED") // "default"
 * getStatusBadgeVariant("CANCELLED") // "destructive"
 */
export function getStatusBadgeVariant(
  status: AppointmentStatus
): BadgeVariant {
  switch (status) {
    case "SCHEDULED":
      return "secondary"
    case "CONFIRMED":
    case "CHECKED_IN":
    case "IN_PROGRESS":
    case "COMPLETED":
    case "CHECKOUT":
      return "default"
    case "NO_SHOW":
    case "CANCELLED":
      return "destructive"
    case "RESCHEDULED":
      return "secondary"
    default:
      return "secondary"
  }
}

/**
 * Get the icon component for a given appointment status
 * 
 * @param status - The appointment status
 * @param className - Optional CSS classes for the icon
 * @returns React icon component or null
 * 
 * @example
 * getStatusIcon("COMPLETED", "h-4 w-4")
 */
export function getStatusIcon(
  status: AppointmentStatus,
  className: string = "h-3 w-3"
): React.ReactNode {
  switch (status) {
    case "SCHEDULED":
      return <IconCalendar className={className} />
    case "CONFIRMED":
      return <IconCheck className={className} />
    case "CHECKED_IN":
      return <IconUserCheck className={className} />
    case "IN_PROGRESS":
      return <IconPlayerPlay className={className} />
    case "COMPLETED":
      return <IconCircleCheck className={className} />
    case "CHECKOUT":
      return <IconCheck className={className} />
    case "NO_SHOW":
      return <IconUserX className={className} />
    case "CANCELLED":
      return <IconX className={className} />
    default:
      return null
  }
}

/**
 * Get the human-readable label for a given appointment status
 * 
 * @param status - The appointment status
 * @returns Formatted status label
 * 
 * @example
 * getStatusLabel("CHECKED_IN") // "Checked In"
 * getStatusLabel("IN_PROGRESS") // "In Progress"
 */
export function getStatusLabel(status: AppointmentStatus): string {
  switch (status) {
    case "SCHEDULED":
      return "Scheduled"
    case "CONFIRMED":
      return "Confirmed"
    case "CHECKED_IN":
      return "Checked In"
    case "IN_PROGRESS":
      return "In Progress"
    case "COMPLETED":
      return "Completed"
    case "CHECKOUT":
      return "Checked Out"
    case "NO_SHOW":
      return "No Show"
    case "CANCELLED":
      return "Cancelled"
    case "RESCHEDULED":
      return "Rescheduled"
    default:
      return status
  }
}

/**
 * Get the color class for a given appointment status (for calendars, etc.)
 * 
 * @param status - The appointment status
 * @returns Tailwind CSS color classes
 */
export function getStatusColor(status: AppointmentStatus): string {
  switch (status) {
    case "SCHEDULED":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300"
    case "CONFIRMED":
      return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300"
    case "CHECKED_IN":
      return "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300"
    case "IN_PROGRESS":
      return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300"
    case "CHECKOUT":
      return "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-300"
    case "COMPLETED":
      return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-300"
    case "NO_SHOW":
      return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300"
    case "CANCELLED":
      return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300"
    case "RESCHEDULED":
      return "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300"
    default:
      return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300"
  }
}

// ============================================================================
// UI HELPER FUNCTIONS - PAYMENT STATUS
// ============================================================================

/**
 * Get the badge variant for a given payment status
 * 
 * @param status - The payment status
 * @returns Badge variant for UI component
 * 
 * @example
 * getPaymentStatusBadgeVariant("PAID") // "default"
 * getPaymentStatusBadgeVariant("UNPAID") // "destructive"
 */
export function getPaymentStatusBadgeVariant(
  status: PaymentStatus
): BadgeVariant {
  switch (status) {
    case "UNPAID":
      return "destructive"
    case "DEPOSIT_PAID":
      return "secondary"
    case "PAID":
      return "default"
    case "REFUNDED":
      return "outline"
    default:
      return "secondary"
  }
}

/**
 * Get the human-readable label for a given payment status
 * 
 * @param status - The payment status
 * @returns Formatted payment status label
 * 
 * @example
 * getPaymentStatusLabel("DEPOSIT_PAID") // "Deposit Paid"
 * getPaymentStatusLabel("UNPAID") // "Unpaid"
 */
export function getPaymentStatusLabel(status: PaymentStatus): string {
  switch (status) {
    case "UNPAID":
      return "Unpaid"
    case "DEPOSIT_PAID":
      return "Deposit Paid"
    case "PAID":
      return "Paid"
    case "REFUNDED":
      return "Refunded"
    default:
      return status
  }
}

/**
 * Get the color class for a given payment status
 * 
 * @param status - The payment status
 * @returns Tailwind CSS color classes
 */
export function getPaymentStatusColor(status: PaymentStatus): string {
  switch (status) {
    case "UNPAID":
      return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300"
    case "DEPOSIT_PAID":
      return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300"
    case "PAID":
      return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300"
    case "REFUNDED":
      return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300"
    default:
      return "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300"
  }
}

// ============================================================================
// BUSINESS LOGIC HELPERS
// ============================================================================

/**
 * Calculate the remaining balance for an appointment
 * 
 * @param price - Total appointment price
 * @param totalPaid - Amount already paid
 * @returns Remaining balance
 */
export function calculateRemainingBalance(
  price: number,
  totalPaid: number
): number {
  return Math.max(0, price - totalPaid)
}

/**
 * Check if an appointment is fully paid
 * 
 * @param price - Total appointment price
 * @param totalPaid - Amount already paid
 * @returns True if fully paid
 */
export function isFullyPaid(price: number, totalPaid: number): boolean {
  return totalPaid >= price
}

/**
 * Get payment progress percentage
 * 
 * @param price - Total appointment price
 * @param totalPaid - Amount already paid
 * @returns Payment progress as percentage (0-100)
 */
export function getPaymentProgress(price: number, totalPaid: number): number {
  if (price === 0) return 100
  return Math.min(100, Math.round((totalPaid / price) * 100))
}

/**
 * Format appointment time range
 * 
 * @param startTime - Start time ISO string
 * @param endTime - End time ISO string
 * @param format - Time format (default: "h:mm a")
 * @returns Formatted time range string
 * 
 * @example
 * formatAppointmentTimeRange("2024-01-01T10:00:00", "2024-01-01T11:00:00")
 * // "10:00 AM - 11:00 AM"
 */
export function formatAppointmentTimeRange(
  startTime: string,
  endTime: string,
  timeFormat: string = "h:mm a"
): string {
  const { format } = require("date-fns")
  const start = format(new Date(startTime), timeFormat)
  const end = format(new Date(endTime), timeFormat)
  return `${start} - ${end}`
}

/**
 * Calculate appointment duration in minutes
 * 
 * @param startTime - Start time ISO string
 * @param endTime - End time ISO string
 * @returns Duration in minutes
 */
export function calculateAppointmentDuration(
  startTime: string,
  endTime: string
): number {
  const start = new Date(startTime).getTime()
  const end = new Date(endTime).getTime()
  return Math.round((end - start) / (1000 * 60))
}

/**
 * Check if an appointment is overdue
 * 
 * @param endTime - Appointment end time ISO string
 * @param status - Current appointment status
 * @returns True if appointment is overdue
 */
export function isAppointmentOverdue(
  endTime: string,
  status: AppointmentStatus
): boolean {
  if (isTerminalStatus(status)) return false
  return new Date(endTime) < new Date()
}

/**
 * Check if an appointment is upcoming (within next 24 hours)
 * 
 * @param startTime - Appointment start time ISO string
 * @returns True if appointment is upcoming
 */
export function isAppointmentUpcoming(startTime: string): boolean {
  const now = new Date()
  const start = new Date(startTime)
  const hoursUntil = (start.getTime() - now.getTime()) / (1000 * 60 * 60)
  return hoursUntil > 0 && hoursUntil <= 24
}

/**
 * Get appointment status priority for sorting
 * Lower number = higher priority
 * 
 * @param status - The appointment status
 * @returns Priority number
 */
export function getStatusPriority(status: AppointmentStatus): number {
  const priorities: Record<AppointmentStatus, number> = {
    IN_PROGRESS: 1,
    CHECKED_IN: 2,
    CHECKOUT: 3,
    CONFIRMED: 4,
    SCHEDULED: 5,
    RESCHEDULED: 6,
    COMPLETED: 7,
    CANCELLED: 8,
    NO_SHOW: 9,
  }
  return priorities[status] || 999
}

/**
 * Sort appointments by priority (status + time)
 * 
 * @param appointments - Array of appointments to sort
 * @returns Sorted array
 */
export function sortAppointmentsByPriority<T extends {
  status: AppointmentStatus
  startTime: string
}>(appointments: T[]): T[] {
  return [...appointments].sort((a, b) => {
    // First sort by status priority
    const priorityDiff = getStatusPriority(a.status) - getStatusPriority(b.status)
    if (priorityDiff !== 0) return priorityDiff
    
    // Then sort by start time
    return new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  })
}

// ============================================================================
// VALIDATION HELPERS
// ============================================================================

/**
 * Validate if a status transition is allowed
 * 
 * @param currentStatus - Current appointment status
 * @param newStatus - Desired new status
 * @returns True if transition is allowed
 */
export function isValidStatusTransition(
  currentStatus: AppointmentStatus,
  newStatus: AppointmentStatus
): boolean {
  const transitions = getAvailableStatusTransitions(currentStatus)
  return transitions.some((t) => t.status === newStatus)
}

/**
 * Get validation message for invalid status transition
 * 
 * @param currentStatus - Current appointment status
 * @param newStatus - Desired new status
 * @returns Error message or null if valid
 */
export function getStatusTransitionError(
  currentStatus: AppointmentStatus,
  newStatus: AppointmentStatus
): string | null {
  if (isTerminalStatus(currentStatus)) {
    return `Cannot change status from ${getStatusLabel(currentStatus)}`
  }
  
  if (!isValidStatusTransition(currentStatus, newStatus)) {
    return `Cannot transition from ${getStatusLabel(currentStatus)} to ${getStatusLabel(newStatus)}`
  }
  
  return null
}

// ============================================================================
// TYPE GUARDS
// ============================================================================

/**
 * Check if a string is a valid appointment status
 * 
 * @param status - String to check
 * @returns True if valid appointment status
 */
export function isAppointmentStatus(status: string): status is AppointmentStatus {
  return [
    "SCHEDULED",
    "CONFIRMED",
    "CHECKED_IN",
    "IN_PROGRESS",
    "CHECKOUT",
    "COMPLETED",
    "CANCELLED",
    "NO_SHOW",
    "RESCHEDULED",
  ].includes(status)
}

/**
 * Check if a string is a valid payment status
 * 
 * @param status - String to check
 * @returns True if valid payment status
 */
export function isPaymentStatus(status: string): status is PaymentStatus {
  return ["UNPAID", "DEPOSIT_PAID", "PAID", "REFUNDED"].includes(status)
}
