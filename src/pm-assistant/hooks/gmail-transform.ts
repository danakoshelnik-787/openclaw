/**
 * Gmail hook transform for PM Assistant
 *
 * This transform processes Gmail webhook payloads and sends them
 * to the PM Assistant coordinator for intelligent prioritization.
 */

import type { HookMappingContext } from "../../gateway/hooks-mapping.js";
import { getPMAssistantCoordinator } from "../coordinator.js";
import { normalizeGmailNotification } from "../normalize/pm-notifications.js";
import { createSubsystemLogger } from "../../logging/subsystem.js";
import { loadConfig } from "../../config/config.js";
import { getOpenClawDir } from "../../infra/openclaw-dir.js";

const log = createSubsystemLogger("pm-assistant:gmail");

/**
 * Hook transform function for Gmail to PM Assistant integration
 * This function is called by the gateway when a Gmail webhook is received
 */
export async function transformGmailToPMNotification(ctx: HookMappingContext) {
	try {
		const payload = ctx.payload;
		const messages = payload.messages as
			| Array<{
					id: string;
					threadId?: string;
					from: string;
					subject?: string;
					snippet: string;
					body?: string;
					internalDate?: number;
					timestamp?: number;
					labelIds?: string[];
					labels?: string[];
					headers?: Record<string, string>;
			  }>
			| undefined;

		if (!messages || messages.length === 0) {
			log.warn("Gmail webhook received but no messages in payload");
			return null;
		}

		const config = loadConfig();
		if (!config.pmAssistant?.projects || config.pmAssistant.projects.length === 0) {
			// PM Assistant not configured, let the normal Gmail processing happen
			return null;
		}

		const coordinator = await getPMAssistantCoordinator(config, getOpenClawDir());
		if (!coordinator) {
			return null;
		}

		// Process all messages in parallel
		await Promise.all(
			messages.map(async (message) => {
				const normalized = normalizeGmailNotification({
					messageId: message.id,
					threadId: message.threadId,
					from: message.from,
					subject: message.subject,
					snippet: message.snippet,
					body: message.body,
					timestamp: message.internalDate || message.timestamp || Date.now(),
					labels: message.labelIds || message.labels,
					headers: message.headers,
				});

				await coordinator.processNotification(normalized);
			}),
		);

		log.info(`Processed ${messages.length} Gmail message(s) for PM Assistant`);

		// Return null to allow normal Gmail processing to continue
		// Or return an action to override the default behavior
		return null;
	} catch (err) {
		log.error(`Error transforming Gmail notification: ${String(err)}`);
		return null;
	}
}
