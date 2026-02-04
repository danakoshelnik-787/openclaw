import type { OpenClawConfig } from "../config/config.js";
import type { NormalizedNotification, ProjectPhilosophy } from "../config/types.pm-assistant.js";
import { createNotificationsDatabase, type NotificationsDatabase } from "./storage/notifications-db.js";
import { calculatePriorityScore } from "./tools/priority-scorer.js";
import { createSubsystemLogger } from "../logging/subsystem.js";

const log = createSubsystemLogger("pm-assistant");

export interface PMAssistantCoordinator {
	db: NotificationsDatabase;
	config: OpenClawConfig;
	processNotification(notification: NormalizedNotification): Promise<void>;
	close(): void;
}

/**
 * Create PM Assistant coordinator instance
 */
export async function createPMAssistantCoordinator(
	config: OpenClawConfig,
	baseDir: string,
): Promise<PMAssistantCoordinator> {
	const db = await createNotificationsDatabase(baseDir);

	log.info("PM Assistant coordinator initialized");

	return {
		db,
		config,
		async processNotification(notification: NormalizedNotification): Promise<void> {
			try {
				// Find matching project for this notification
				const project = findMatchingProject(notification, config.pmAssistant!.projects);

				if (project && config.pmAssistant) {
					// Calculate priority score
					const priorityResult = calculatePriorityScore(notification, project, config.pmAssistant);
					notification.priorityScore = priorityResult.score;
					notification.priorityCategory = priorityResult.category;

					log.info(
						`Scored notification: ${priorityResult.score} (${priorityResult.category}) - ${priorityResult.reasons.join("; ")}`,
					);
				}

				// Store the notification
				db.upsert(notification);
				log.info(
					`Stored notification: ${notification.source}/${notification.sourceId} from ${notification.sender}`,
				);

				// TODO: Phase 3 - Associate with related notifications
				// TODO: Phase 3 - Queue for delivery if needed
			} catch (err) {
				log.error(`Failed to process notification ${notification.id}: ${String(err)}`);
			}
		},
		close(): void {
			db.close();
			log.info("PM Assistant coordinator closed");
		},
	};
}

/**
 * Find the project that matches this notification
 */
function findMatchingProject(
	notification: NormalizedNotification,
	projects: ProjectPhilosophy[],
): ProjectPhilosophy | null {
	// If notification has a projectId, try to match it
	if (notification.projectId) {
		const match = projects.find((p) => p.id === notification.projectId);
		if (match) {
			return match;
		}
	}

	// Try to match by sender email domain or name
	for (const project of projects) {
		const clientName = project.clientInfo.name.toLowerCase();
		const senderLower = notification.sender.toLowerCase();

		if (senderLower.includes(clientName) || senderLower.includes(clientName.replace(/\s+/g, ""))) {
			return project;
		}
	}

	// Default to first project if only one exists
	if (projects.length === 1) {
		return projects[0];
	}

	log.warn(`No matching project found for notification ${notification.id}`);
	return null;
}

// Singleton instance
let coordinator: PMAssistantCoordinator | null = null;

/**
 * Get or create the global PM Assistant coordinator
 */
export async function getPMAssistantCoordinator(
	config: OpenClawConfig,
	baseDir: string,
): Promise<PMAssistantCoordinator | null> {
	if (!config.pmAssistant?.projects || config.pmAssistant.projects.length === 0) {
		return null;
	}

	if (!coordinator) {
		coordinator = await createPMAssistantCoordinator(config, baseDir);
	}

	return coordinator;
}

/**
 * Close the global PM Assistant coordinator
 */
export function closePMAssistantCoordinator(): void {
	if (coordinator) {
		coordinator.close();
		coordinator = null;
	}
}
