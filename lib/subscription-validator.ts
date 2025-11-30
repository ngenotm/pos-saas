import mainPrisma from './prisma-main'

export interface SubscriptionValidation {
  isValid: boolean
  reason?: string
  subscription?: any
  tenant?: any
  daysRemaining?: number
  isTrialPeriod?: boolean
  gracePeriodDays?: number
}

/**
 * Validate if a tenant can perform operations based on subscription status
 * Returns validation result with detailed information
 */
export async function validateTenantSubscription(
  tenantId: string
): Promise<SubscriptionValidation> {
  try {
    // Get tenant with subscription
    const tenant = await mainPrisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        subscriptions: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    })

    if (!tenant) {
      return {
        isValid: false,
        reason: "Tenant not found",
      }
    }

    // Check if tenant is active
    if (tenant.status !== "ACTIVE") {
      return {
        isValid: false,
        reason: `Tenant status is ${tenant.status}. Please contact support.`,
        tenant,
      }
    }

    // Check if there's an active subscription
    const subscription = tenant.subscriptions[0]
    
    if (!subscription) {
      // No subscription - check if in trial period
      if (!tenant.trialEndsAt) {
        return {
          isValid: false,
          reason: "No active subscription or trial period found.",
          tenant,
        }
      }

      const trialEndDate = new Date(tenant.trialEndsAt)
      const now = new Date()

      if (now <= trialEndDate) {
        const daysRemaining = Math.ceil(
          (trialEndDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
        )
        
        return {
          isValid: true,
          reason: "Trial period",
          tenant,
          daysRemaining,
          isTrialPeriod: true,
        }
      } else {
        return {
          isValid: false,
          reason: "Trial period has ended. Please subscribe to continue using the service.",
          tenant,
          isTrialPeriod: false,
        }
      }
    }

    // Check subscription status
    if (subscription.status !== "ACTIVE") {
      return {
        isValid: false,
        reason: `Subscription is ${subscription.status}. Please renew your subscription.`,
        subscription,
        tenant,
      }
    }

    // Check if subscription has expired
    if (!subscription.endDate) {
      return {
        isValid: false,
        reason: "Subscription end date is not set. Please contact support.",
        subscription,
        tenant,
      }
    }

    const now = new Date()
    const endDate = new Date(subscription.endDate)
    
    if (now > endDate) {
      // Check if within grace period (e.g., 7 days)
      const gracePeriodDays = 7
      const gracePeriodEnd = new Date(endDate)
      gracePeriodEnd.setDate(gracePeriodEnd.getDate() + gracePeriodDays)

      if (now <= gracePeriodEnd) {
        const daysRemaining = Math.ceil(
          (gracePeriodEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
        )
        
        return {
          isValid: true,
          reason: `Grace period: ${daysRemaining} days remaining to renew`,
          subscription,
          tenant,
          daysRemaining,
          gracePeriodDays,
        }
      } else {
        return {
          isValid: false,
          reason: "Subscription has expired. Please renew to continue using the service.",
          subscription,
          tenant,
        }
      }
    }

    // Calculate days remaining
    const daysRemaining = Math.ceil(
      (endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    )

    // All checks passed
    return {
      isValid: true,
      subscription,
      tenant,
      daysRemaining,
      isTrialPeriod: false,
    }
  } catch (error: any) {
    console.error("Error validating subscription:", error)
    return {
      isValid: false,
      reason: "Failed to validate subscription. Please try again.",
    }
  }
}

/**
 * Helper to check if tenant needs renewal reminder
 */
export function needsRenewalReminder(validation: SubscriptionValidation): boolean {
  if (!validation.isValid) return false
  if (validation.isTrialPeriod && validation.daysRemaining && validation.daysRemaining <= 3) return true
  if (!validation.isTrialPeriod && validation.daysRemaining && validation.daysRemaining <= 7) return true
  return false
}
