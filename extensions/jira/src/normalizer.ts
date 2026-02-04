import type { JiraIssue, JiraWebhookPayload } from "./types.js";
import type { NormalizedNotification } from "openclaw/config/types.pm-assistant";

/**
 * Normalize Jira webhook payload to PM notification
 */
export function normalizeJiraWebhook(payload: JiraWebhookPayload): NormalizedNotification | null {
	if (!payload.issue) {
		return null;
	}

	const issue = payload.issue;
	const eventType = determineEventType(payload);
	const content = determineContent(payload);

	return {
		id: `jira:${issue.key}:${eventType}:${payload.timestamp}`,
		source: "jira",
		sourceId: issue.id,
		threadId: `jira:issue:${issue.key}`,
		projectId: issue.fields.project.key,
		sender: payload.user?.displayName || issue.fields.reporter?.displayName || "Unknown",
		subject: issue.fields.summary,
		content,
		timestamp: payload.timestamp,
		metadata: {
			issueKey: issue.key,
			eventType,
			priority: issue.fields.priority?.name,
			status: issue.fields.status.name,
			labels: issue.fields.labels,
			webhookEvent: payload.webhookEvent,
		},
	};
}

/**
 * Normalize Jira issue to PM notification
 */
export function normalizeJiraIssue(issue: JiraIssue): NormalizedNotification {
	return {
		id: `jira:${issue.key}:${Date.now()}`,
		source: "jira",
		sourceId: issue.id,
		threadId: `jira:issue:${issue.key}`,
		projectId: issue.fields.project.key,
		sender: issue.fields.reporter?.displayName || "Unknown",
		subject: issue.fields.summary,
		content: issue.fields.description || issue.fields.summary,
		timestamp: new Date(issue.fields.updated).getTime(),
		metadata: {
			issueKey: issue.key,
			eventType: "updated",
			priority: issue.fields.priority?.name,
			status: issue.fields.status.name,
			labels: issue.fields.labels,
			created: issue.fields.created,
			updated: issue.fields.updated,
		},
	};
}

function determineEventType(payload: JiraWebhookPayload): "created" | "updated" | "commented" | "transitioned" {
	if (payload.webhookEvent === "jira:issue_created") {
		return "created";
	}
	if (payload.webhookEvent === "comment_created" || payload.webhookEvent === "comment_updated") {
		return "commented";
	}
	if (payload.changelog?.items.some((item) => item.field === "status")) {
		return "transitioned";
	}
	return "updated";
}

function determineContent(payload: JiraWebhookPayload): string {
	if (payload.comment) {
		return payload.comment.body;
	}

	if (payload.changelog?.items) {
		const changes = payload.changelog.items
			.map((item) => `${item.field}: ${item.fromString} → ${item.toString}`)
			.join(", ");
		return `Changes: ${changes}`;
	}

	return payload.issue?.fields.description || payload.issue?.fields.summary || "";
}
