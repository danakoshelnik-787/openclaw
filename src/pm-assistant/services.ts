/**
 * PM Assistant Services
 *
 * Manages lifecycle of PM Assistant-related services including
 * Jira extension, Calendar polling, and other integrations.
 */

import type { OpenClawConfig } from "../config/config.js";
import { createSubsystemLogger } from "../logging/subsystem.js";
import { getPMAssistantCoordinator } from "./coordinator.js";
import { normalizeJiraNotification } from "./normalize/pm-notifications.js";

const log = createSubsystemLogger("pm-assistant:services");

export interface PMAssistantServicesHandle {
	stop(): Promise<void>;
}

/**
 * Start PM Assistant services (Jira, Calendar, etc.)
 */
export async function startPMAssistantServices(params: {
	config: OpenClawConfig;
	workspaceDir: string;
}): Promise<PMAssistantServicesHandle | null> {
	const { config, workspaceDir } = params;

	// Check if PM Assistant is configured
	if (!config.pmAssistant?.projects || config.pmAssistant.projects.length === 0) {
		return null;
	}

	const coordinator = await getPMAssistantCoordinator(config, workspaceDir);
	if (!coordinator) {
		return null;
	}

	const services: Array<{ stop(): Promise<void> }> = [];

	// Start Jira extension if configured
	if (config.pmAssistant.jira) {
		try {
			// Dynamic import of Jira extension
			const { createJiraExtension } = await import("../../extensions/jira/src/index.js");

			const jiraExtension = createJiraExtension(config.pmAssistant.jira, async (jiraData) => {
				try {
					const notification = normalizeJiraNotification({
						issueKey: jiraData.issueKey,
						issueId: jiraData.issueId,
						eventType: jiraData.eventType as "created" | "updated" | "commented" | "transitioned",
						projectKey: jiraData.projectKey,
						summary: jiraData.summary,
						description: jiraData.description,
						comment: jiraData.comment,
						author: jiraData.author,
						timestamp: jiraData.timestamp,
						priority: jiraData.priority,
						status: jiraData.status,
						labels: jiraData.labels,
						customFields: jiraData.customFields,
					});

					await coordinator.processNotification(notification);
				} catch (err) {
					log.error(`Failed to process Jira notification: ${String(err)}`);
				}
			});

			await jiraExtension.start();
			services.push(jiraExtension);
			log.info("Jira extension started");
		} catch (err) {
			log.error(`Failed to start Jira extension: ${String(err)}`);
		}
	}

	// Start Calendar polling service if configured
	if (config.pmAssistant.calendar?.enabled) {
		try {
			const { createCalendarPollingService } = await import("./integrations/calendar.js");

			const calendarService = createCalendarPollingService({
				config,
				coordinator,
			});

			calendarService.start();
			services.push(calendarService);
			log.info("Calendar polling service started");
		} catch (err) {
			log.error(`Failed to start Calendar polling service: ${String(err)}`);
		}
	}

	return {
		async stop() {
			for (const service of services) {
				try {
					await service.stop();
				} catch (err) {
					log.error(`Failed to stop service: ${String(err)}`);
				}
			}
			log.info("PM Assistant services stopped");
		},
	};
}
