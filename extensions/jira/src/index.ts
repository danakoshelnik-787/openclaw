import type { JiraConfig } from "./types.js";
import { createJiraWebhookListener } from "./webhook-listener.js";
import { createJiraPollingMonitor } from "./polling-monitor.js";
import { normalizeJiraWebhook, normalizeJiraIssue } from "./normalizer.js";
import { createSubsystemLogger } from "openclaw/logging/subsystem";

const log = createSubsystemLogger("jira:main");

export * from "./types.js";
export * from "./webhook-listener.js";
export * from "./polling-monitor.js";
export * from "./normalizer.js";

export interface JiraExtension {
	start(): Promise<void>;
	stop(): Promise<void>;
}

/**
 * Create Jira extension for PM Assistant
 */
export function createJiraExtension(
	config: JiraConfig,
	onNotification: (notification: ReturnType<typeof normalizeJiraWebhook | typeof normalizeJiraIssue>) => Promise<void>,
): JiraExtension {
	const webhook = config.webhook?.enabled
		? createJiraWebhookListener(config, async (payload) => {
				const notification = normalizeJiraWebhook(payload);
				if (notification) {
					await onNotification(notification);
				}
		  })
		: null;

	const polling = config.polling?.enabled
		? createJiraPollingMonitor(config, async (issues) => {
				for (const issue of issues) {
					const notification = normalizeJiraIssue(issue);
					await onNotification(notification);
				}
		  })
		: null;

	return {
		async start(): Promise<void> {
			if (webhook) {
				await webhook.start();
			}
			if (polling) {
				polling.start();
			}
			log.info("Jira extension started");
		},

		async stop(): Promise<void> {
			if (webhook) {
				await webhook.stop();
			}
			if (polling) {
				polling.stop();
			}
			log.info("Jira extension stopped");
		},
	};
}
