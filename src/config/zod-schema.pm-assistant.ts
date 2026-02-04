/**
 * Zod validation schemas for PM Assistant configuration
 */

import { z } from "zod";

export const teachingSlotSchema = z.object({
	start: z.string().regex(/^\d{2}:\d{2}$/, "Must be in HH:MM format"),
	end: z.string().regex(/^\d{2}:\d{2}$/, "Must be in HH:MM format"),
});

export const teachingScheduleSchema = z.object({
	day: z.enum(["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]),
	slots: z.array(teachingSlotSchema),
});

export const digestScheduleSchema = z.object({
	schedule: z.string(), // Cron expression - validated separately
	timezone: z.string(), // IANA timezone
});

export const digestsConfigSchema = z.object({
	morning: digestScheduleSchema.optional(),
	midday: digestScheduleSchema.optional(),
	evening: digestScheduleSchema.optional(),
	weekly: digestScheduleSchema.optional(),
});

export const achievementsConfigSchema = z.object({
	reviewSchedule: z.string(),
	timezone: z.string(),
});

export const clientInfoSchema = z.object({
	name: z.string(),
	nationality: z.string().optional(),
	industryExperience: z.enum(["new", "intermediate", "experienced", "expert"]).optional(),
	relationshipLength: z.string().optional(),
	communicationStyle: z.enum(["needs_guidance", "collaborative", "independent"]).optional(),
});

export const currentPhaseSchema = z.object({
	name: z.string(),
	sprint: z.string().optional(),
	status: z.enum(["on_track", "at_risk", "delayed", "completed"]),
	deliveryDate: z.string().optional(),
});

export const technicalApproachSchema = z.object({
	complexity: z.enum(["simple", "moderate", "complex"]),
	scalabilityPriority: z.enum(["low", "medium", "high"]),
	speedPriority: z.enum(["low", "medium", "high"]),
});

export const scopeManagementSchema = z.object({
	tolerance: z.enum(["strict", "moderate", "flexible"]),
	changeProcess: z.enum(["formal_change_order", "documented_agreement", "informal", "email_confirmation", "slack_approval"]),
});

export const priorityLevelSchema = z.enum(["IMMEDIATE", "HIGH", "MEDIUM", "LOW"]);

export const priorityModifiersSchema = z.object({
	scopeChanges: priorityLevelSchema.optional(),
	clientQuestions: priorityLevelSchema.optional(),
	featureRequests: priorityLevelSchema.optional(),
	blockers: priorityLevelSchema.optional(),
	productionIssues: priorityLevelSchema.optional(),
	feedbackRequests: priorityLevelSchema.optional(),
	meetingRequests: priorityLevelSchema.optional(),
});

export const projectPhilosophySchema = z.object({
	id: z.string(),
	name: z.string(),
	clientInfo: clientInfoSchema,
	contractType: z.enum(["fixed_price", "time_and_materials", "hourly", "t_and_m", "retainer"]),
	deliveryPhilosophy: z.enum(["fast_simple", "smart_scalable", "comprehensive", "exploratory", "stable_delivery"]),
	currentPhase: currentPhaseSchema.optional(),
	technicalApproach: technicalApproachSchema.optional(),
	scopeManagement: scopeManagementSchema.optional(),
	priorityModifiers: priorityModifiersSchema,
	escalationTriggers: z.array(z.string()).optional(),
});

export const pmAssistantConfigSchema = z.object({
	teachingSchedule: z.array(teachingScheduleSchema).optional(),
	digests: digestsConfigSchema.optional(),
	achievements: achievementsConfigSchema.optional(),
	projects: z.array(projectPhilosophySchema),
	notificationRetentionDays: z.number().int().positive().optional().default(90),
});

/**
 * Notification schemas
 */
export const normalizedNotificationSchema = z.object({
	id: z.string(),
	source: z.enum(["gmail", "slack", "jira", "calendar", "github", "linear"]),
	sourceId: z.string(),
	threadId: z.string().optional(),
	projectId: z.string().optional(),
	sender: z.string(),
	subject: z.string().optional(),
	content: z.string(),
	timestamp: z.number(),
	priorityScore: z.number().optional(),
	priorityCategory: z.enum(["IMMEDIATE", "HIGH", "MEDIUM", "LOW", "FYI"]).optional(),
	category: z.string().optional(),
	relatedIds: z.array(z.string()).optional(),
	deliveredAt: z.number().optional(),
	readAt: z.number().optional(),
	actedAt: z.number().optional(),
	metadata: z.record(z.unknown()),
});

export const achievementPatternSchema = z.object({
	name: z.string(),
	triggers: z.array(z.string()),
	minValue: z.number().optional(),
	minImpact: z.enum(["low", "medium", "high"]).optional(),
	sourceTypes: z.array(z.enum(["email", "slack", "jira", "github"])),
});

export const detectedAchievementSchema = z.object({
	id: z.string(),
	patternName: z.string(),
	title: z.string(),
	description: z.string(),
	value: z.number().optional(),
	impact: z.enum(["low", "medium", "high"]),
	projectId: z.string().optional(),
	detectedAt: z.number(),
	sourceNotifications: z.array(z.string()),
	confidence: z.number().min(0).max(1),
	approved: z.boolean().optional(),
	publishedAt: z.number().optional(),
});

export const writingStyleProfileSchema = z.object({
	tone: z.enum(["professional", "friendly", "formal", "casual"]),
	averageSentenceLength: z.number(),
	commonPhrases: z.array(z.string()),
	signatureStyle: z.string().optional(),
	templatePreferences: z.record(z.string()),
});

export const responseDraftSchema = z.object({
	notificationId: z.string(),
	subject: z.string().optional(),
	content: z.string(),
	reasoning: z.string(),
	confidence: z.number().min(0).max(1),
	template: z.string().optional(),
	generatedAt: z.number(),
	edited: z.boolean().optional(),
	sent: z.boolean().optional(),
});
