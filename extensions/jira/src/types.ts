/**
 * Jira extension configuration types
 */

export interface JiraConfig {
	host: string;
	username: string;
	apiToken: string;
	webhook?: JiraWebhookConfig;
	polling?: JiraPollingConfig;
}

export interface JiraWebhookConfig {
	enabled: boolean;
	port: number;
	path: string;
	secret?: string;
	bind?: string;
}

export interface JiraPollingConfig {
	enabled: boolean;
	intervalMinutes: number;
	projects: string[];
	jql?: string;
}

export interface JiraWebhookPayload {
	webhookEvent: string;
	issue_event_type_name?: string;
	issue?: JiraIssue;
	comment?: JiraComment;
	changelog?: JiraChangelog;
	user?: JiraUser;
	timestamp: number;
}

export interface JiraIssue {
	id: string;
	key: string;
	self: string;
	fields: {
		summary: string;
		description?: string;
		issuetype: { name: string };
		priority?: { name: string; id: string };
		status: { name: string };
		assignee?: JiraUser;
		reporter?: JiraUser;
		created: string;
		updated: string;
		project: { key: string; name: string };
		labels: string[];
		[key: string]: unknown;
	};
}

export interface JiraComment {
	id: string;
	author: JiraUser;
	body: string;
	created: string;
	updated: string;
}

export interface JiraUser {
	accountId?: string;
	displayName: string;
	emailAddress?: string;
}

export interface JiraChangelog {
	id: string;
	items: Array<{
		field: string;
		fieldtype: string;
		from: string;
		fromString: string;
		to: string;
		toString: string;
	}>;
}
