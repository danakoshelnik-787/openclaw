import { describe, it, expect } from "vitest";
import { calculatePriorityScore } from "./priority-scorer.js";
import type { NormalizedNotification, ProjectPhilosophy, PMAssistantConfig } from "../../config/types.pm-assistant.js";

describe("priority-scorer", () => {
	const mockProject: ProjectPhilosophy = {
		id: "test-project",
		name: "Test Project",
		clientInfo: {
			name: "Test Client",
			industryExperience: "new",
			communicationStyle: "needs_guidance",
		},
		contractType: "fixed_price",
		deliveryPhilosophy: "fast_simple",
		currentPhase: {
			name: "MVP",
			status: "on_track",
		},
		scopeManagement: {
			tolerance: "strict",
			changeProcess: "formal_change_order",
		},
		priorityModifiers: {
			scopeChanges: "IMMEDIATE",
			clientQuestions: "HIGH",
			blockers: "IMMEDIATE",
			productionIssues: "IMMEDIATE",
			feedbackRequests: "MEDIUM",
			meetingRequests: "LOW",
		},
	};

	const mockConfig: PMAssistantConfig = {
		projects: [mockProject],
		notificationRetentionDays: 90,
	};

	it("should detect production issues and score them as IMMEDIATE", () => {
		const notification: NormalizedNotification = {
			id: "test-1",
			source: "gmail",
			sourceId: "msg-1",
			sender: "client@example.com",
			subject: "Production is down!",
			content: "The production server is not responding. This is critical.",
			timestamp: Date.now(),
			metadata: {},
		};

		const result = calculatePriorityScore(notification, mockProject, mockConfig);

		expect(result.category).toBe("IMMEDIATE");
		expect(result.score).toBeGreaterThanOrEqual(80);
		expect(notification.category).toBe("production_issue");
	});

	it("should detect scope changes and apply contract modifiers", () => {
		const notification: NormalizedNotification = {
			id: "test-2",
			source: "slack",
			sourceId: "msg-2",
			sender: "client@example.com",
			subject: "Additional feature request",
			content: "Can we add a new dashboard feature? This wasn't in the original scope.",
			timestamp: Date.now(),
			metadata: {},
		};

		const result = calculatePriorityScore(notification, mockProject, mockConfig);

		expect(notification.category).toBe("scope_change");
		expect(result.category).toBe("IMMEDIATE");
		// Fixed price + scope change = high priority
		expect(result.score).toBeGreaterThan(70);
	});

	it("should detect client questions and apply experience modifiers", () => {
		const notification: NormalizedNotification = {
			id: "test-3",
			source: "gmail",
			sourceId: "msg-3",
			sender: "client@example.com",
			subject: "Question about API",
			content: "How do I authenticate with the API? Can you help me understand?",
			timestamp: Date.now(),
			metadata: {},
		};

		const result = calculatePriorityScore(notification, mockProject, mockConfig);

		expect(notification.category).toBe("client_question");
		expect(result.category).toBe("HIGH");
		// New client + question = higher priority
		expect(result.modifiers.some((m) => m.name === "Client Experience")).toBe(true);
	});

	it("should detect blockers and score them highly", () => {
		const notification: NormalizedNotification = {
			id: "test-4",
			source: "jira",
			sourceId: "PROJ-123",
			sender: "team@example.com",
			subject: "Blocked on API access",
			content: "Cannot proceed with development. Waiting on API credentials.",
			timestamp: Date.now(),
			metadata: {
				priority: "Blocker",
			},
		};

		const result = calculatePriorityScore(notification, mockProject, mockConfig);

		expect(notification.category).toBe("blocker");
		expect(result.category).toBe("IMMEDIATE");
	});

	it("should reduce priority during teaching time", () => {
		const configWithTeaching: PMAssistantConfig = {
			...mockConfig,
			teachingSchedule: [
				{
					day: "monday",
					slots: [{ start: "14:00", end: "16:00" }],
				},
			],
		};

		const notification: NormalizedNotification = {
			id: "test-5",
			source: "gmail",
			sourceId: "msg-5",
			sender: "client@example.com",
			subject: "Quick question",
			content: "What's the status?",
			timestamp: new Date("2024-01-01T15:00:00Z").getTime(), // Monday 3pm
			metadata: {},
		};

		const result = calculatePriorityScore(notification, mockProject, configWithTeaching);

		expect(result.modifiers.some((m) => m.name === "Teaching Time")).toBe(true);
		expect(result.modifiers.find((m) => m.name === "Teaching Time")?.value).toBe(-15);
	});

	it("should handle escalation triggers", () => {
		const projectWithTriggers: ProjectPhilosophy = {
			...mockProject,
			escalationTriggers: ["urgent", "can't access", "not working"],
		};

		const notification: NormalizedNotification = {
			id: "test-6",
			source: "gmail",
			sourceId: "msg-6",
			sender: "client@example.com",
			subject: "URGENT: Can't access dashboard",
			content: "This is urgent! I can't access the dashboard and need it now.",
			timestamp: Date.now(),
			metadata: {},
		};

		const result = calculatePriorityScore(notification, projectWithTriggers, mockConfig);

		expect(result.modifiers.some((m) => m.name === "Escalation Trigger")).toBe(true);
		expect(result.score).toBeGreaterThan(80);
	});

	it("should handle T&M contracts differently for scope changes", () => {
		const tmProject: ProjectPhilosophy = {
			...mockProject,
			contractType: "time_and_materials",
		};

		const notification: NormalizedNotification = {
			id: "test-7",
			source: "gmail",
			sourceId: "msg-7",
			sender: "client@example.com",
			subject: "Additional feature",
			content: "Can we add this feature?",
			timestamp: Date.now(),
			metadata: {},
		};

		const result = calculatePriorityScore(notification, tmProject, mockConfig);

		expect(notification.category).toBe("scope_change");
		// T&M reduces scope change priority (it's billable)
		expect(result.modifiers.some((m) => m.name === "Contract Type" && m.value < 0)).toBe(true);
	});

	it("should categorize meeting requests", () => {
		const notification: NormalizedNotification = {
			id: "test-8",
			source: "gmail",
			sourceId: "msg-8",
			sender: "client@example.com",
			subject: "Meeting request",
			content: "Can we schedule a call to discuss the project?",
			timestamp: Date.now(),
			metadata: {},
		};

		const result = calculatePriorityScore(notification, mockProject, mockConfig);

		expect(notification.category).toBe("meeting_request");
		expect(result.category).toBe("LOW");
	});
});
