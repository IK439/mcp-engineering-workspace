import { z } from "zod";

const identifierSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const projectSchema = z.strictObject({
  id: identifierSchema,
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(2000),
  language: z.string().trim().min(1).max(50),
  status: z.enum(["active", "maintenance", "archived"]),
});

export const documentSchema = z.strictObject({
  id: identifierSchema,
  projectId: identifierSchema,
  title: z.string().trim().min(1).max(200),
  category: z.enum(["documentation", "architecture", "runbook"]),
  content: z.string().trim().min(1).max(20000),
});

export const testResultSchema = z.strictObject({
  id: identifierSchema,
  projectId: identifierSchema,
  suite: z.string().trim().min(1).max(200),
  name: z.string().trim().min(1).max(200),
  status: z.enum(["passed", "failed", "skipped"]),
  durationMs: z.number().int().min(0).max(3600000),
  error: z.string().trim().min(1).max(2000).optional(),
});

export const workspaceSchema = z.strictObject({
  projects: z.array(projectSchema).max(100),
  documents: z.array(documentSchema).max(1000),
  testResults: z.array(testResultSchema).max(10000),
});

export type Project = z.infer<typeof projectSchema>;
export type Document = z.infer<typeof documentSchema>;
export type TestResult = z.infer<typeof testResultSchema>;
export type Workspace = z.infer<typeof workspaceSchema>;
