export class ProjectPermissions {
  private readonly allowedProjectIds: ReadonlySet<string> | null;

  constructor(allowedProjectIds: readonly string[] | null) {
    this.allowedProjectIds = allowedProjectIds === null ? null : new Set(allowedProjectIds);
  }

  canAccessProject(projectId: string): boolean {
    return this.allowedProjectIds === null || this.allowedProjectIds.has(projectId);
  }
}
