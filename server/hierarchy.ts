import { User } from "@shared/schema";

// Hierarchy levels with numerical values for comparison
export const HIERARCHY_LEVELS = {
  "Executive": 1,
  "Manager": 2,
  "Management": 3,
  "Super Admin": 4,
} as const;

export type HierarchyLevel = keyof typeof HIERARCHY_LEVELS;

/**
 * Get the numerical level for a hierarchy
 */
export function getHierarchyNumericLevel(level: string | null | undefined): number {
  if (!level) return 0;
  return HIERARCHY_LEVELS[level as HierarchyLevel] || 0;
}

/**
 * Check if user can access another user's data based on hierarchy
 * Returns true if currentUser can access targetUser's data
 */
export function canAccessUserData(currentUser: User, targetUser: User): boolean {
  // Admin role has full access
  if (currentUser.role === "Admin") return true;
  
  // HR role has access to all employee-related data
  if (currentUser.role === "HR") return true;
  
  // If current user has no hierarchy level, they can only access their own data
  if (!currentUser.hierarchyLevel) {
    return currentUser.id === targetUser.id;
  }
  
  // If target user has no hierarchy level, only current user can access their own
  if (!targetUser.hierarchyLevel) {
    return currentUser.id === targetUser.id;
  }
  
  const currentLevel = getHierarchyNumericLevel(currentUser.hierarchyLevel);
  const targetLevel = getHierarchyNumericLevel(targetUser.hierarchyLevel);
  
  // Can access data if:
  // 1. Same user
  // 2. Current user has higher or equal hierarchy level
  return currentUser.id === targetUser.id || currentLevel >= targetLevel;
}

/**
 * Get list of user IDs that the current user can access
 */
export function getAccessibleUserIds(currentUser: User, allUsers: User[]): string[] {
  if (currentUser.role === "Admin" || currentUser.role === "HR") {
    // Admin and HR can access all users
    return allUsers.map(u => u.id);
  }
  
  if (!currentUser.hierarchyLevel) {
    // Users without hierarchy can only access their own data
    return [currentUser.id];
  }
  
  const currentLevel = getHierarchyNumericLevel(currentUser.hierarchyLevel);
  
  // Get all users this user can access based on hierarchy
  const accessibleUsers = allUsers.filter(user => {
    // Always can access own data
    if (user.id === currentUser.id) return true;
    
    // Can't access users without hierarchy level (unless admin/HR)
    if (!user.hierarchyLevel) return false;
    
    // Can access users at LOWER hierarchy level only (not same level)
    const userLevel = getHierarchyNumericLevel(user.hierarchyLevel);
    return currentLevel > userLevel;
  });
  
  return accessibleUsers.map(u => u.id);
}

/**
 * Check if user can download reports for a given hierarchy level
 */
export function canDownloadReportsForLevel(currentUser: User, targetLevel: string | null): boolean {
  // Admin can download all reports
  if (currentUser.role === "Admin") return true;
  
  // Users without hierarchy can only download their own reports
  if (!currentUser.hierarchyLevel) return false;
  
  if (!targetLevel) return false;
  
  const currentLevel = getHierarchyNumericLevel(currentUser.hierarchyLevel);
  const targetLevelNum = getHierarchyNumericLevel(targetLevel);
  
  // Can download reports for users at same or lower level
  return currentLevel >= targetLevelNum;
}

/**
 * Get hierarchy-appropriate dashboard alerts
 * Managers see Executive alerts, Management sees Manager+Executive alerts, etc.
 */
export function getAlertRecipients(alertOwner: User, allUsers: User[]): User[] {
  if (!alertOwner.hierarchyLevel || alertOwner.role !== "Sales" && alertOwner.role !== "Support") {
    // If no hierarchy or not Sales/Support, no hierarchical alerts
    return [];
  }
  
  const ownerLevel = getHierarchyNumericLevel(alertOwner.hierarchyLevel);
  
  // Find all users who should receive this alert (higher hierarchy levels)
  return allUsers.filter(user => {
    if (!user.hierarchyLevel) return false;
    if (user.role !== "Sales" && user.role !== "Support") return false;
    if (user.id === alertOwner.id) return false; // Don't alert the owner
    
    const userLevel = getHierarchyNumericLevel(user.hierarchyLevel);
    return userLevel > ownerLevel; // Alert goes to higher levels only
  });
}

/**
 * Check if user should receive alerts for a specific user's data
 */
export function shouldReceiveAlertsFor(currentUser: User, dataOwner: User): boolean {
  if (currentUser.id === dataOwner.id) return true; // Always see own alerts
  if (currentUser.role === "Admin") return true; // Admin sees all
  
  if (!currentUser.hierarchyLevel || !dataOwner.hierarchyLevel) return false;
  
  const currentLevel = getHierarchyNumericLevel(currentUser.hierarchyLevel);
  const ownerLevel = getHierarchyNumericLevel(dataOwner.hierarchyLevel);
  
  // Receive alerts from lower hierarchy levels
  return currentLevel > ownerLevel;
}
