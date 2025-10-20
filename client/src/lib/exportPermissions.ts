import type { User } from "@shared/schema";

/**
 * Check if a user has export privileges
 * Export is allowed for:
 * 1. Super Admin (hierarchyLevel === "Super Admin")
 * 2. Users with explicit export privilege (canExport === true)
 */
export function canUserExport(user: User | undefined | null): boolean {
  if (!user) return false;
  
  // Super Admin always has export privilege
  if (user.hierarchyLevel === "Super Admin") {
    return true;
  }
  
  // Check if user has explicit export privilege
  return user.canExport === true;
}
