import {
  Circle,
  CheckCircle,
  AlertCircle,
  Clock,
  Play,
  Pause,
  XCircle,
  Archive,
} from "lucide-react"

export type ProjectStatus = "PLANNING" | "ACTIVE" | "ON_HOLD" | "COMPLETED" | "CANCELLED" | "ARCHIVED"

export interface StatusTransition {
  status: ProjectStatus
  label: string
  icon: React.ReactNode
  description?: string
  variant?: "default" | "destructive"
}

/**
 * Get available status transitions based on current project status
 * @param currentStatus - The current project status
 * @returns Array of available status transitions
 */
export function getAvailableStatusTransitions(
  currentStatus: ProjectStatus
): StatusTransition[] {
  const transitions: StatusTransition[] = []

  switch (currentStatus) {
    case "PLANNING":
      transitions.push(
        {
          status: "ACTIVE",
          label: "Start Project",
          icon: <Play className="mr-2 h-4 w-4" />,
          description: "Begin active work on this project",
        }
      )
      break

    case "ACTIVE":
      transitions.push(
        {
          status: "ON_HOLD",
          label: "Put On Hold",
          icon: <Pause className="mr-2 h-4 w-4" />,
          description: "Temporarily pause this project",
        },
        {
          status: "COMPLETED",
          label: "Mark as Completed",
          icon: <CheckCircle className="mr-2 h-4 w-4" />,
          description: "Project is finished",
        }
      )
      break

    case "ON_HOLD":
      transitions.push(
        {
          status: "ACTIVE",
          label: "Resume Project",
          icon: <Play className="mr-2 h-4 w-4" />,
          description: "Continue working on this project",
        },
        {
          status: "PLANNING",
          label: "Back to Planning",
          icon: <Circle className="mr-2 h-4 w-4" />,
          description: "Return to planning phase",
        }
      )
      break

    case "COMPLETED":
      transitions.push(
        {
          status: "ARCHIVED",
          label: "Archive Project",
          icon: <Archive className="mr-2 h-4 w-4" />,
          description: "Move to archive",
        }
      )
      break

    case "CANCELLED":
      // Cancelled projects have no transitions
      break

    case "ARCHIVED":
      transitions.push(
        {
          status: "ACTIVE",
          label: "Reopen Project",
          icon: <Play className="mr-2 h-4 w-4" />,
          description: "Restore and resume this project",
        }
      )
      break
  }

  // Add cancel option for non-terminal states
  if (!isTerminalStatus(currentStatus)) {
    transitions.push({
      status: "CANCELLED",
      label: "Cancel Project",
      icon: <XCircle className="mr-2 h-4 w-4" />,
      variant: "destructive",
      description: "Cancel this project permanently",
    })
  }

  return transitions
}

/**
 * Check if a status is terminal (limited transitions allowed)
 * @param status - The project status to check
 * @returns True if the status is terminal
 */
export function isTerminalStatus(status: ProjectStatus): boolean {
  return ["COMPLETED", "CANCELLED", "ARCHIVED"].includes(status)
}

/**
 * Get the current status badge with icon
 * @param status - The project status
 * @returns Status badge configuration
 */
export function getStatusConfig(status: ProjectStatus) {
  const configs = {
    PLANNING: {
      label: "Planning",
      icon: <Circle className="h-4 w-4" />,
      color: "bg-blue-100 text-blue-800",
    },
    ACTIVE: {
      label: "Active",
      icon: <Play className="h-4 w-4" />,
      color: "bg-yellow-100 text-yellow-800",
    },
    ON_HOLD: {
      label: "On Hold",
      icon: <Pause className="h-4 w-4" />,
      color: "bg-orange-100 text-orange-800",
    },
    COMPLETED: {
      label: "Completed",
      icon: <CheckCircle className="h-4 w-4" />,
      color: "bg-green-100 text-green-800",
    },
    CANCELLED: {
      label: "Cancelled",
      icon: <XCircle className="h-4 w-4" />,
      color: "bg-red-100 text-red-800",
    },
    ARCHIVED: {
      label: "Archived",
      icon: <Archive className="h-4 w-4" />,
      color: "bg-gray-100 text-gray-800",
    },
  }

  return configs[status] || configs.PLANNING
}
