import { Badge } from "@/components/ui/badge";
import { AlertCircle, AlertTriangle, Info, Circle } from "lucide-react";

type PriorityBadgeProps = {
  priority: "Low" | "Medium" | "High" | "Critical";
};

const priorityConfig = {
  Critical: {
    icon: AlertCircle,
    className: "bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 border-0",
  },
  High: {
    icon: AlertTriangle,
    className: "bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-300 border-0",
  },
  Medium: {
    icon: Info,
    className: "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border-0",
  },
  Low: {
    icon: Circle,
    className: "bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-300 border-0",
  },
};

export function PriorityBadge({ priority }: PriorityBadgeProps) {
  const config = priorityConfig[priority];
  const Icon = config.icon;

  return (
    <Badge 
      variant="secondary" 
      className={config.className}
      data-testid={`badge-priority-${priority.toLowerCase()}`}
    >
      <Icon className="h-3 w-3 mr-1" />
      {priority}
    </Badge>
  );
}
