import type { NormalizedNotification, ProjectPhilosophy } from "../../config/types.pm-assistant.js";
import { createSubsystemLogger } from "../../logging/subsystem.js";
import type { OpenClawConfig } from "../../config/config.js";

const log = createSubsystemLogger("pm-assistant:llm-scorer");

export interface SemanticScoreAdjustment {
	adjustment: number;
	confidence: number;
	reasoning: string;
}

/**
 * Use LLM to refine priority score with semantic understanding
 * This provides additional context-aware scoring beyond rule-based logic
 */
export async function getSemanticPriorityAdjustment(
	notification: NormalizedNotification,
	project: ProjectPhilosophy,
	config: OpenClawConfig,
): Promise<SemanticScoreAdjustment | null> {
	try {
		// Only use LLM for ambiguous or complex notifications
		if (!shouldUseLLMScoring(notification)) {
			return null;
		}

		const prompt = buildScoringPrompt(notification, project);

		// TODO: Integrate with OpenClaw's model API
		// For now, return a placeholder
		// In production, this would call Claude API via OpenClaw's provider system

		log.info(`Would call LLM for semantic scoring of notification ${notification.id}`);

		// Placeholder response
		return {
			adjustment: 0,
			confidence: 0.5,
			reasoning: "LLM scoring not yet implemented",
		};
	} catch (err) {
		log.error(`Error in semantic scoring: ${String(err)}`);
		return null;
	}
}

/**
 * Determine if notification should use LLM scoring
 */
function shouldUseLLMScoring(notification: NormalizedNotification): boolean {
	// Use LLM for longer, more complex messages
	const contentLength = notification.content.length;
	if (contentLength < 100) {
		return false; // Too short, rule-based is sufficient
	}

	// Use LLM if there are questions or requests for clarification
	const hasQuestions = /\?/.test(notification.content);
	const hasMultipleSentences = (notification.content.match(/[.!?]/g) || []).length > 2;

	return hasQuestions || hasMultipleSentences;
}

/**
 * Build prompt for LLM scoring
 */
function buildScoringPrompt(notification: NormalizedNotification, project: ProjectPhilosophy): string {
	return `You are helping a Project Manager prioritize notifications. Analyze this message and provide a priority adjustment.

Project Context:
- Contract: ${project.contractType}
- Delivery Philosophy: ${project.deliveryPhilosophy}
- Client Experience: ${project.clientInfo.industryExperience || "unknown"}
- Current Phase: ${project.currentPhase?.name || "unknown"} (${project.currentPhase?.status || "unknown"})

Notification:
- From: ${notification.sender}
- Subject: ${notification.subject || "N/A"}
- Content: ${notification.content}
- Detected Category: ${notification.category || "unknown"}

Respond with JSON:
{
  "adjustment": <number from -20 to +20, 0 means no adjustment>,
  "confidence": <number from 0 to 1>,
  "reasoning": "<brief explanation>"
}

Consider:
1. Urgency implied by tone and language
2. Hidden scope changes disguised as questions
3. Blockers mentioned indirectly
4. Client frustration or confusion
5. Misalignment with project philosophy

Focus on what the rule-based system might miss.`;
}
