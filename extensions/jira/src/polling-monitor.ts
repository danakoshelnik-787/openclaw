import JiraClient from "jira-client";
import type { JiraConfig, JiraIssue } from "./types.js";
import { createSubsystemLogger } from "openclaw/logging/subsystem";

const log = createSubsystemLogger("jira:polling");

export interface JiraPollingMonitor {
	start(): void;
	stop(): void;
}

/**
 * Create Jira polling monitor
 */
export function createJiraPollingMonitor(
	config: JiraConfig,
	onIssues: (issues: JiraIssue[]) => Promise<void>,
): JiraPollingMonitor {
	const pollingConfig = config.polling;
	if (!pollingConfig || !pollingConfig.enabled) {
		throw new Error("Jira polling not configured");
	}

	const client = new JiraClient({
		protocol: "https",
		host: config.host,
		username: config.username,
		password: config.apiToken,
		apiVersion: "2",
		strictSSL: true,
	});

	let intervalId: ReturnType<typeof setInterval> | null = null;
	let lastPollTime = Date.now();

	async function poll(): Promise<void> {
		try {
			const now = Date.now();
			const since = new Date(lastPollTime).toISOString().replace(/\.\d+Z$/, "+0000");

			// Build JQL query
			let jql = pollingConfig.jql;
			if (!jql) {
				const projectsFilter = pollingConfig.projects.map((p) => `"${p}"`).join(", ");
				jql = `project in (${projectsFilter}) AND updated >= "${since}" ORDER BY updated DESC`;
			}

			log.info(`Polling Jira with JQL: ${jql}`);

			const result = await client.searchJira(jql, {
				maxResults: 100,
				fields: [
					"summary",
					"description",
					"issuetype",
					"priority",
					"status",
					"assignee",
					"reporter",
					"created",
					"updated",
					"project",
					"labels",
				],
			});

			if (result.issues && result.issues.length > 0) {
				log.info(`Found ${result.issues.length} updated issue(s)`);
				await onIssues(result.issues as JiraIssue[]);
			}

			lastPollTime = now;
		} catch (err) {
			log.error(`Error polling Jira: ${String(err)}`);
		}
	}

	return {
		start(): void {
			if (intervalId) {
				log.warn("Polling monitor already running");
				return;
			}

			const intervalMs = pollingConfig.intervalMinutes * 60 * 1000;
			intervalId = setInterval(() => void poll(), intervalMs);

			log.info(`Polling monitor started (interval: ${pollingConfig.intervalMinutes}m)`);

			// Do initial poll
			void poll();
		},

		stop(): void {
			if (intervalId) {
				clearInterval(intervalId);
				intervalId = null;
				log.info("Polling monitor stopped");
			}
		},
	};
}
