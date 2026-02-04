import type {
	NormalizedNotification,
	ProjectPhilosophy,
	PriorityLevel,
	PMAssistantConfig,
} from "../../config/types.pm-assistant.js";
import { createSubsystemLogger } from "../../logging/subsystem.js";

const log = createSubsystemLogger("pm-assistant:scorer");

export interface PriorityScore {
	score: number;
	category: "IMMEDIATE" | "HIGH" | "MEDIUM" | "LOW" | "FYI";
	reasons: string[];
	modifiers: Array<{ name: string; value: number; reason: string }>;
}

/**
 * Calculate priority score for a notification based on project philosophy
 */
export function calculatePriorityScore(
	notification: NormalizedNotification,
	project: ProjectPhilosophy,
	config: PMAssistantConfig,
): PriorityScore {
	let baseScore = 50;
	const reasons: string[] = [];
	const modifiers: Array<{ name: string; value: number; reason: string }> = [];

	// Detect notification category
	const category = detectNotificationCategory(notification);
	notification.category = category;

	// Apply contract type modifiers
	const contractMod = getContractModifier(project.contractType, category);
	if (contractMod !== 0) {
		modifiers.push({
			name: "Contract Type",
			value: contractMod,
			reason: `${project.contractType} contract affects ${category} priority`,
		});
		baseScore += contractMod;
	}

	// Apply priority modifiers from project philosophy
	const priorityMod = getPriorityModifier(project.priorityModifiers, category);
	if (priorityMod !== 0) {
		modifiers.push({
			name: "Project Rules",
			value: priorityMod,
			reason: `Project-specific priority for ${category}`,
		});
		baseScore += priorityMod;
	}

	// Apply client experience modifier
	const clientMod = getClientExperienceModifier(project.clientInfo.industryExperience, category);
	if (clientMod !== 0) {
		modifiers.push({
			name: "Client Experience",
			value: clientMod,
			reason: `Client is ${project.clientInfo.industryExperience}`,
		});
		baseScore += clientMod;
	}

	// Apply delivery philosophy modifier
	const deliveryMod = getDeliveryPhilosophyModifier(project.deliveryPhilosophy, category);
	if (deliveryMod !== 0) {
		modifiers.push({
			name: "Delivery Philosophy",
			value: deliveryMod,
			reason: `${project.deliveryPhilosophy} approach`,
		});
		baseScore += deliveryMod;
	}

	// Apply phase status modifier
	if (project.currentPhase) {
		const phaseMod = getPhaseStatusModifier(project.currentPhase.status, category);
		if (phaseMod !== 0) {
			modifiers.push({
				name: "Phase Status",
				value: phaseMod,
				reason: `Project is ${project.currentPhase.status}`,
			});
			baseScore += phaseMod;
		}
	}

	// Apply scope management modifier
	if (project.scopeManagement && category === "scope_change") {
		const scopeMod = getScopeManagementModifier(project.scopeManagement.tolerance);
		if (scopeMod !== 0) {
			modifiers.push({
				name: "Scope Tolerance",
				value: scopeMod,
				reason: `Scope tolerance is ${project.scopeManagement.tolerance}`,
			});
			baseScore += scopeMod;
		}
	}

	// Check escalation triggers
	const escalationMatch = checkEscalationTriggers(notification, project.escalationTriggers);
	if (escalationMatch) {
		modifiers.push({
			name: "Escalation Trigger",
			value: 40,
			reason: escalationMatch,
		});
		baseScore += 40;
		reasons.push(`Escalation: ${escalationMatch}`);
	}

	// Check teaching schedule (reduce priority during teaching time)
	if (config.teachingSchedule && isTeachingTime(config.teachingSchedule, new Date(notification.timestamp))) {
		modifiers.push({
			name: "Teaching Time",
			value: -15,
			reason: "During scheduled teaching time",
		});
		baseScore -= 15;
		reasons.push("Currently in teaching session");
	}

	// Clamp score to 0-100
	baseScore = Math.max(0, Math.min(100, baseScore));

	// Determine category
	const scoreCategory = scoreToCategory(baseScore);

	// Build reason summary
	if (reasons.length === 0) {
		reasons.push(`Notification type: ${category}`);
		reasons.push(`Base priority: ${scoreCategory}`);
	}

	log.info(
		`Scored notification ${notification.id}: ${baseScore} (${scoreCategory}) - ${category} from ${notification.sender}`,
	);

	return {
		score: baseScore,
		category: scoreCategory,
		reasons,
		modifiers,
	};
}

/**
 * Detect notification category from content and metadata
 */
function detectNotificationCategory(notification: NormalizedNotification): string {
	const content = `${notification.subject || ""} ${notification.content}`.toLowerCase();

	// Production issues
	if (
		content.match(/production|down|outage|critical|urgent|p0|sev0|sev1|emergency/i) ||
		(notification.source === "jira" && notification.metadata.priority === "Critical")
	) {
		return "production_issue";
	}

	// Blockers
	if (
		content.match(/blocked|blocker|stuck|cannot proceed|need help|waiting on/i) ||
		(notification.source === "jira" && notification.metadata.priority === "Blocker")
	) {
		return "blocker";
	}

	// Scope changes
	if (
		content.match(
			/scope|out of scope|additional|new requirement|change request|can we add|could we also|one more thing/i,
		)
	) {
		return "scope_change";
	}

	// Meeting requests
	if (content.match(/meeting|call|sync|chat|discuss|available|schedule|zoom|meet/i)) {
		return "meeting_request";
	}

	// Client questions
	if (content.match(/\?|question|how|why|when|what|help me understand|can you explain/i)) {
		return "client_question";
	}

	// Feedback requests
	if (content.match(/feedback|thoughts|opinion|review|take a look|what do you think/i)) {
		return "feedback_request";
	}

	// Feature requests
	if (content.match(/feature|enhancement|would be nice|suggestion|idea/i)) {
		return "feature_request";
	}

	// Approvals
	if (content.match(/approve|approval|sign off|lgtm|looks good/i)) {
		return "approval";
	}

	return "general";
}

/**
 * Get contract type modifier
 */
function getContractModifier(
	contractType: ProjectPhilosophy["contractType"],
	category: string,
): number {
	if (contractType === "fixed_price") {
		if (category === "scope_change") {
			return 30; // Scope changes are critical on fixed-price
		}
		if (category === "blocker") {
			return 20; // Blockers delay delivery
		}
	}

	if (contractType === "time_and_materials" || contractType === "t_and_m" || contractType === "hourly") {
		if (category === "scope_change") {
			return -10; // Scope changes less critical (billable)
		}
	}

	return 0;
}

/**
 * Get priority modifier from project rules
 */
function getPriorityModifier(modifiers: ProjectPhilosophy["priorityModifiers"], category: string): number {
	const mapping: Record<string, keyof typeof modifiers> = {
		scope_change: "scopeChanges",
		client_question: "clientQuestions",
		feature_request: "featureRequests",
		blocker: "blockers",
		production_issue: "productionIssues",
		feedback_request: "feedbackRequests",
		meeting_request: "meetingRequests",
	};

	const key = mapping[category];
	if (!key || !modifiers[key]) {
		return 0;
	}

	const priority = modifiers[key];
	const values: Record<PriorityLevel, number> = {
		IMMEDIATE: 40,
		HIGH: 20,
		MEDIUM: 0,
		LOW: -20,
	};

	return values[priority];
}

/**
 * Get client experience modifier
 */
function getClientExperienceModifier(
	experience: ProjectPhilosophy["clientInfo"]["industryExperience"],
	category: string,
): number {
	if (category === "client_question") {
		if (experience === "new") {
			return 15; // New clients need more guidance
		}
		if (experience === "expert") {
			return 5; // Expert clients ask good questions
		}
	}

	return 0;
}

/**
 * Get delivery philosophy modifier
 */
function getDeliveryPhilosophyModifier(philosophy: ProjectPhilosophy["deliveryPhilosophy"], category: string): number {
	if (philosophy === "fast_simple") {
		if (category === "scope_change" || category === "feature_request") {
			return 20; // Fast/simple projects prioritize focus
		}
	}

	if (philosophy === "comprehensive") {
		if (category === "feedback_request") {
			return 10; // Comprehensive projects value feedback
		}
	}

	return 0;
}

/**
 * Get phase status modifier
 */
function getPhaseStatusModifier(status: ProjectPhilosophy["currentPhase"]["status"], category: string): number {
	if (status === "at_risk" || status === "delayed") {
		if (category === "blocker" || category === "production_issue") {
			return 20; // At-risk projects need immediate attention to blockers
		}
		if (category === "scope_change") {
			return 15; // Scope changes more critical when behind
		}
	}

	return 0;
}

/**
 * Get scope management modifier
 */
function getScopeManagementModifier(tolerance: ProjectPhilosophy["scopeManagement"]["tolerance"]): number {
	if (tolerance === "strict") {
		return 30; // Strict scope = high priority for changes
	}
	if (tolerance === "moderate") {
		return 10;
	}
	return -10; // Flexible scope = lower priority
}

/**
 * Check if notification matches escalation triggers
 */
function checkEscalationTriggers(notification: NormalizedNotification, triggers?: string[]): string | null {
	if (!triggers || triggers.length === 0) {
		return null;
	}

	const content = `${notification.subject || ""} ${notification.content}`.toLowerCase();

	for (const trigger of triggers) {
		const regex = new RegExp(trigger, "i");
		if (regex.test(content)) {
			return trigger;
		}
	}

	return null;
}

/**
 * Check if current time is during teaching schedule
 */
function isTeachingTime(schedule: PMAssistantConfig["teachingSchedule"], date: Date): boolean {
	if (!schedule || schedule.length === 0) {
		return false;
	}

	const dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
	const currentDay = dayNames[date.getDay()] as (typeof schedule)[number]["day"];

	const daySchedule = schedule.find((s) => s.day === currentDay);
	if (!daySchedule) {
		return false;
	}

	const hours = date.getHours();
	const minutes = date.getMinutes();
	const currentMinutes = hours * 60 + minutes;

	for (const slot of daySchedule.slots) {
		const [startHour, startMin] = slot.start.split(":").map(Number);
		const [endHour, endMin] = slot.end.split(":").map(Number);

		const slotStart = startHour * 60 + startMin;
		const slotEnd = endHour * 60 + endMin;

		if (currentMinutes >= slotStart && currentMinutes <= slotEnd) {
			return true;
		}
	}

	return false;
}

/**
 * Convert numeric score to category
 */
function scoreToCategory(score: number): "IMMEDIATE" | "HIGH" | "MEDIUM" | "LOW" | "FYI" {
	if (score >= 80) {
		return "IMMEDIATE";
	}
	if (score >= 60) {
		return "HIGH";
	}
	if (score >= 40) {
		return "MEDIUM";
	}
	if (score >= 20) {
		return "LOW";
	}
	return "FYI";
}
