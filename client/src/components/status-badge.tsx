import { Badge } from "@/components/ui/badge";

type StatusBadgeProps = {
  status: string;
  variant?: "default" | "secondary" | "destructive" | "outline";
};

const statusColors: Record<string, { bg: string; text: string }> = {
  // Lead statuses
  "New": { bg: "bg-blue-100 dark:bg-blue-950", text: "text-blue-700 dark:text-blue-300" },
  "Qualified": { bg: "bg-cyan-100 dark:bg-cyan-950", text: "text-cyan-700 dark:text-cyan-300" },
  "Proposal": { bg: "bg-purple-100 dark:bg-purple-950", text: "text-purple-700 dark:text-purple-300" },
  "Negotiation": { bg: "bg-amber-100 dark:bg-amber-950", text: "text-amber-700 dark:text-amber-300" },
  "Won": { bg: "bg-green-100 dark:bg-green-950", text: "text-green-700 dark:text-green-300" },
  "Lost": { bg: "bg-red-100 dark:bg-red-950", text: "text-red-700 dark:text-red-300" },
  
  // Ticket statuses
  "Open": { bg: "bg-blue-100 dark:bg-blue-950", text: "text-blue-700 dark:text-blue-300" },
  "In Progress": { bg: "bg-amber-100 dark:bg-amber-950", text: "text-amber-700 dark:text-amber-300" },
  "Resolved": { bg: "bg-green-100 dark:bg-green-950", text: "text-green-700 dark:text-green-300" },
  "Closed": { bg: "bg-gray-100 dark:bg-gray-800", text: "text-gray-700 dark:text-gray-300" },
  
  // Task statuses
  "Pending": { bg: "bg-slate-100 dark:bg-slate-800", text: "text-slate-700 dark:text-slate-300" },
  "Completed": { bg: "bg-green-100 dark:bg-green-950", text: "text-green-700 dark:text-green-300" },
  
  // Approval statuses
  "Approved": { bg: "bg-green-100 dark:bg-green-950", text: "text-green-700 dark:text-green-300" },
  "Rejected": { bg: "bg-red-100 dark:bg-red-950", text: "text-red-700 dark:text-red-300" },
  
  // Employee status
  "Active": { bg: "bg-green-100 dark:bg-green-950", text: "text-green-700 dark:text-green-300" },
  "Inactive": { bg: "bg-gray-100 dark:bg-gray-800", text: "text-gray-700 dark:text-gray-300" },
};

export function StatusBadge({ status, variant }: StatusBadgeProps) {
  const colors = statusColors[status] || { bg: "bg-gray-100 dark:bg-gray-800", text: "text-gray-700 dark:text-gray-300" };
  
  return (
    <Badge 
      variant={variant || "secondary"}
      className={`${colors.bg} ${colors.text} border-0`}
      data-testid={`badge-status-${status.toLowerCase().replace(/\s+/g, "-")}`}
    >
      {status}
    </Badge>
  );
}
