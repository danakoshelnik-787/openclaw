/**
 * PM Assistant Configuration Types
 * Extends OpenClaw agent configuration with PM-specific features
 */

export interface TeachingSlot {
	start: string; // HH:MM format
	end: string; // HH:MM format
}

export interface TeachingSchedule {
	day: "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";
	slots: TeachingSlot[];
}

export interface DigestSchedule {
	schedule: string; // Cron expression
	timezone: string; // IANA timezone
}

export interface DigestsConfig {
	morning?: DigestSchedule;
	midday?: DigestSchedule;
	evening?: DigestSchedule;
	weekly?: DigestSchedule;
}

export interface AchievementsConfig {
	reviewSchedule: string; // Cron expression
	timezone: string; // IANA timezone
}

export interface ClientInfo {
	name: string;
	nationality?: string;
	industryExperience?: "new" | "intermediate" | "experienced" | "expert";
	relationshipLength?: string;
	communicationStyle?: "needs_guidance" | "collaborative" | "independent";
}

export interface CurrentPhase {
	name: string;
	sprint?: string;
	status: "on_track" | "at_risk" | "delayed" | "completed";
	deliveryDate?: string; // ISO date
}

export interface TechnicalApproach {
	complexity: "simple" | "moderate" | "complex";
	scalabilityPriority: "low" | "medium" | "high";
	speedPriority: "low" | "medium" | "high";
}

export interface ScopeManagement {
	tolerance: "strict" | "moderate" | "flexible";
	changeProcess: "formal_change_order" | "documented_agreement" | "informal" | "email_confirmation" | "slack_approval";
}

export type PriorityLevel = "IMMEDIATE" | "HIGH" | "MEDIUM" | "LOW";

export interface PriorityModifiers {
	scopeChanges?: PriorityLevel;
	clientQuestions?: PriorityLevel;
	featureRequests?: PriorityLevel;
	blockers?: PriorityLevel;
	productionIssues?: PriorityLevel;
	feedbackRequests?: PriorityLevel;
	meetingRequests?: PriorityLevel;
}

export interface ProjectPhilosophy {
	id: string;
	name: string;
	clientInfo: ClientInfo;
	contractType: "fixed_price" | "time_and_materials" | "hourly" | "t_and_m" | "retainer";
	deliveryPhilosophy: "fast_simple" | "smart_scalable" | "comprehensive" | "exploratory" | "stable_delivery";
	currentPhase?: CurrentPhase;
	technicalApproach?: TechnicalApproach;
	scopeManagement?: ScopeManagement;
	priorityModifiers: PriorityModifiers;
	escalationTriggers?: string[];
}

export interface PMAssistantConfig {
	teachingSchedule?: TeachingSchedule[];
	digests?: DigestsConfig;
	achievements?: AchievementsConfig;
	projects: ProjectPhilosophy[];
	notificationRetentionDays?: number; // Default: 90
}

/**
 * Normalized notification structure across all sources
 */
export interface NormalizedNotification {
	id: string;
	source: "gmail" | "slack" | "jira" | "calendar" | "github" | "linear";
	sourceId: string;
	threadId?: string;
	projectId?: string;
	sender: string;
	subject?: string;
	content: string;
	timestamp: number;
	priorityScore?: number;
	priorityCategory?: "IMMEDIATE" | "HIGH" | "MEDIUM" | "LOW" | "FYI";
	category?: string; // e.g., "scope_change", "client_question", "blocker"
	relatedIds?: string[]; // IDs of related notifications
	deliveredAt?: number;
	readAt?: number;
	actedAt?: number;
	metadata: Record<string, unknown>;
}

/**
 * Achievement pattern for detection
 */
export interface AchievementPattern {
	name: string;
	triggers: string[];
	minValue?: number;
	minImpact?: "low" | "medium" | "high";
	sourceTypes: ("email" | "slack" | "jira" | "github")[];
}

/**
 * Detected achievement instance
 */
export interface DetectedAchievement {
	id: string;
	patternName: string;
	title: string;
	description: string;
	value?: number;
	impact: "low" | "medium" | "high";
	projectId?: string;
	detectedAt: number;
	sourceNotifications: string[]; // Notification IDs
	confidence: number; // 0-1
	approved?: boolean;
	publishedAt?: number;
}

/**
 * Writing style profile for response drafting
 */
export interface WritingStyleProfile {
	tone: "professional" | "friendly" | "formal" | "casual";
	averageSentenceLength: number;
	commonPhrases: string[];
	signatureStyle?: string;
	templatePreferences: Record<string, string>;
}

/**
 * Response draft suggestion
 */
export interface ResponseDraft {
	notificationId: string;
	subject?: string;
	content: string;
	reasoning: string;
	confidence: number; // 0-1
	template?: string;
	generatedAt: number;
	edited?: boolean;
	sent?: boolean;
}
