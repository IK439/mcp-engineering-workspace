import { z } from "zod";
import { projectSchema, documentSchema, testResultSchema } from "../data/schemas.js";

const projectIdSchema = projectSchema.shape.id;

const limitSchema = z.number().int().min(1).max(100).optional();

export const listProjectsInputSchema = z.strictObject({});

export const listProjectsOutputSchema = z.strictObject({
  projects: z.array(projectSchema).max(100),
});

export const projectInputSchema = z.strictObject({
  projectId: projectIdSchema,
});

export const searchDocumentationInputSchema = z.strictObject({
  projectId: projectIdSchema,
  query: z.string().trim().min(1).max(200),
  limit: limitSchema,
});

export const searchDocumentationOutputSchema = z.strictObject({
  documents: z.array(documentSchema).max(100),
  totalMatches: z.number().int().nonnegative(),
});

export const projectSummaryOutputSchema = z.strictObject({
  project: projectSchema,
  documentCount: z.number().int().nonnegative(),
  testCount: z.number().int().nonnegative(),
});

export const testAnalysisOutputSchema = z.strictObject({
  projectId: projectIdSchema,
  total: z.number().int().nonnegative(),
  passed: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
  passRate: z.number().min(0).max(100).nullable(),
  totalDurationMs: z.number().int().nonnegative(),
});

export const testFailuresInputSchema = z.strictObject({
  projectId: projectIdSchema,
  limit: limitSchema,
});

export const testFailuresOutputSchema = z.strictObject({
  failures: z.array(testResultSchema).max(100),
  totalFailures: z.number().int().nonnegative(),
});
