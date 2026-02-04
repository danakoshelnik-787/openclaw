import type { OpenClawConfig } from "../../config/config.js";
import { getPMAssistantCoordinator } from "../coordinator.js";
import { normalizeSlackNotification } from "../normalize/pm-notifications.js";
import { createSubsystemLogger } from "../../logging/subsystem.js";

const log = createSubsystemLogger("pm-assistant:slack");

/**
 * Process Slack message for PM Assistant
 */
export async function processSlackMessageForPM(params: {
	config: OpenClawConfig;
	baseDir: string;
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
}): Promise<void> {
	try {
		if (!params.config.pmAssistant?.projects || params.config.pmAssistant.projects.length === 0) {
			return;
		}

		const coordinator = await getPMAssistantCoordinator(params.config, params.baseDir);
		if (!coordinator) {
			return;
		}

		const normalized = normalizeSlackNotification({
			channelId: params.channelId,
			messageTs: params.messageTs,
			threadTs: params.threadTs,
			userId: params.userId,
			userName: params.userName,
			text: params.text,
			timestamp: params.timestamp,
			channelName: params.channelName,
			teamId: params.teamId,
			blocks: params.blocks,
		});

		await coordinator.processNotification(normalized);

		log.info(`Processed Slack message ${params.messageTs} for PM Assistant`);
	} catch (err) {
		log.error(`Error processing Slack message for PM: ${String(err)}`);
	}
}
