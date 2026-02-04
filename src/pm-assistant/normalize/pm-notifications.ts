import type { NormalizedNotification } from "../../config/types.pm-assistant.js";
import { randomBytes } from "node:crypto";

/**
 * Normalize Gmail message to PM notification format
 */
export function normalizeGmailNotification(params: {
	messageId: string;
	threadId?: string;
	from: string;
	subject?: string;
	snippet: string;
	body?: string;
	timestamp: number;
	labels?: string[];
	headers?: Record<string, string>;
}): NormalizedNotification {
	const { messageId, threadId, from, subject, snippet, body, timestamp, labels, headers } = params;

	return {
		id: `gmail:${messageId}`,
		source: "gmail",
		sourceId: messageId,
		threadId: threadId ? `gmail:thread:${threadId}` : undefined,
		sender: from,
		subject,
		content: body || snippet,
		timestamp,
		metadata: {
			labels,
			headers,
			snippet,
		},
	};
}

/**
 * Normalize Slack message to PM notification format
 */
export function normalizeSlackNotification(params: {
	channelId: string;
	messageTs: string;
	threadTs?: string;
	userId: string;
	userName?: string;
	text: string;
	timestamp: number;
	channelName?: string;
	teamId?: string;
	blocks?: unknown[];
}): NormalizedNotification {
	const { channelId, messageTs, threadTs, userId, userName, text, timestamp, channelName, teamId, blocks } = params;

	return {
		id: `slack:${teamId || ""}:${channelId}:${messageTs}`,
		source: "slack",
		sourceId: messageTs,
		threadId: threadTs ? `slack:${teamId || ""}:${channelId}:${threadTs}` : undefined,
		sender: userName || userId,
		content: text,
		timestamp,
		metadata: {
			channelId,
			channelName,
			teamId,
			userId,
			blocks,
		},
	};
}

/**
 * Normalize Jira issue/comment to PM notification format
 */
export function normalizeJiraNotification(params: {
	issueKey: string;
	issueId: string;
	eventType: "created" | "updated" | "commented" | "transitioned";
	projectKey?: string;
	summary?: string;
	description?: string;
	comment?: string;
	author: string;
	timestamp: number;
	priority?: string;
	status?: string;
	labels?: string[];
	customFields?: Record<string, unknown>;
}): NormalizedNotification {
	const {
		issueKey,
		issueId,
		eventType,
		projectKey,
		summary,
		description,
		comment,
		author,
		timestamp,
		priority,
		status,
		labels,
		customFields,
	} = params;

	const content = comment || description || summary || "";

	return {
		id: `jira:${issueKey}:${eventType}:${timestamp}`,
		source: "jira",
		sourceId: issueId,
		threadId: `jira:issue:${issueKey}`,
		projectId: projectKey,
		sender: author,
		subject: summary,
		content,
		timestamp,
		metadata: {
			issueKey,
			eventType,
			priority,
			status,
			labels,
			customFields,
		},
	};
}

/**
 * Normalize calendar event to PM notification format
 */
export function normalizeCalendarNotification(params: {
	eventId: string;
	summary: string;
	description?: string;
	organizer: string;
	start: number;
	end: number;
	attendees?: string[];
	location?: string;
}): NormalizedNotification {
	const { eventId, summary, description, organizer, start, attendees, location } = params;

	return {
		id: `calendar:${eventId}:${start}`,
		source: "calendar",
		sourceId: eventId,
		sender: organizer,
		subject: summary,
		content: description || summary,
		timestamp: start,
		metadata: {
			eventId,
			start,
			attendees,
			location,
		},
	};
}

/**
 * Normalize GitHub notification to PM notification format
 */
export function normalizeGitHubNotification(params: {
	notificationId: string;
	repoFullName: string;
	subject: string;
	subjectType: "Issue" | "PullRequest" | "Commit" | "Release";
	reason: string;
	author?: string;
	url: string;
	timestamp: number;
	body?: string;
}): NormalizedNotification {
	const { notificationId, repoFullName, subject, subjectType, reason, author, url, timestamp, body } = params;

	return {
		id: `github:${notificationId}`,
		source: "github",
		sourceId: notificationId,
		sender: author || repoFullName,
		subject,
		content: body || subject,
		timestamp,
		metadata: {
			repoFullName,
			subjectType,
			reason,
			url,
		},
	};
}

/**
 * Normalize Linear notification to PM notification format
 */
export function normalizeLinearNotification(params: {
	issueId: string;
	issueIdentifier: string;
	title: string;
	description?: string;
	projectId?: string;
	author: string;
	timestamp: number;
	priority?: number;
	state?: string;
	labels?: string[];
}): NormalizedNotification {
	const { issueId, issueIdentifier, title, description, projectId, author, timestamp, priority, state, labels } =
		params;

	return {
		id: `linear:${issueId}`,
		source: "linear",
		sourceId: issueId,
		threadId: `linear:issue:${issueIdentifier}`,
		projectId,
		sender: author,
		subject: title,
		content: description || title,
		timestamp,
		metadata: {
			issueIdentifier,
			priority,
			state,
			labels,
		},
	};
}

/**
 * Generate a unique notification ID
 */
export function generateNotificationId(): string {
	return randomBytes(16).toString("hex");
}
