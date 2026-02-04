import type { NormalizedNotification, ProjectPhilosophy } from "../../config/types.pm-assistant.js";
import { createSubsystemLogger } from "../../logging/subsystem.js";

const log = createSubsystemLogger("pm-assistant:digest");

export interface DigestSection {
	priority: "IMMEDIATE" | "HIGH" | "MEDIUM" | "LOW" | "FYI";
	count: number;
	notifications: NormalizedNotification[];
}

export interface ProjectDigest {
	projectId: string;
	projectName: string;
	sections: DigestSection[];
	totalNotifications: number;
	generatedAt: number;
}

export interface Digest {
	title: string;
	summary: string;
	projects: ProjectDigest[];
	totalNotifications: number;
	generatedAt: number;
}

/**
 * Generate a digest from notifications
 */
export function generateDigest(
	notifications: NormalizedNotification[],
	projects: ProjectPhilosophy[],
	title: string = "PM Assistant Digest",
): Digest {
	const generatedAt = Date.now();

	// Group notifications by project
	const byProject = new Map<string, NormalizedNotification[]>();
	for (const notification of notifications) {
		const projectId = notification.projectId || "unknown";
		if (!byProject.has(projectId)) {
			byProject.set(projectId, []);
		}
		byProject.get(projectId)!.push(notification);
	}

	// Build project digests
	const projectDigests: ProjectDigest[] = [];
	for (const [projectId, projectNotifications] of byProject) {
		const project = projects.find((p) => p.id === projectId);
		const projectName = project?.name || projectId;

		// Group by priority
		const sections = buildPrioritySections(projectNotifications);

		projectDigests.push({
			projectId,
			projectName,
			sections,
			totalNotifications: projectNotifications.length,
			generatedAt,
		});
	}

	// Sort projects by urgency (highest priority notifications first)
	projectDigests.sort((a, b) => {
		const aUrgency = calculateProjectUrgency(a.sections);
		const bUrgency = calculateProjectUrgency(b.sections);
		return bUrgency - aUrgency;
	});

	const summary = buildDigestSummary(projectDigests);

	return {
		title,
		summary,
		projects: projectDigests,
		totalNotifications: notifications.length,
		generatedAt,
	};
}

/**
 * Build priority sections for notifications
 */
function buildPrioritySections(notifications: NormalizedNotification[]): DigestSection[] {
	const priorities: Array<"IMMEDIATE" | "HIGH" | "MEDIUM" | "LOW" | "FYI"> = ["IMMEDIATE", "HIGH", "MEDIUM", "LOW", "FYI"];
	const sections: DigestSection[] = [];

	for (const priority of priorities) {
		const filtered = notifications.filter((n) => n.priorityCategory === priority);
		if (filtered.length > 0) {
			// Sort by timestamp (newest first)
			filtered.sort((a, b) => b.timestamp - a.timestamp);

			sections.push({
				priority,
				count: filtered.length,
				notifications: filtered,
			});
		}
	}

	return sections;
}

/**
 * Calculate project urgency score
 */
function calculateProjectUrgency(sections: DigestSection[]): number {
	const weights = {
		IMMEDIATE: 100,
		HIGH: 50,
		MEDIUM: 20,
		LOW: 5,
		FYI: 1,
	};

	let urgency = 0;
	for (const section of sections) {
		urgency += section.count * weights[section.priority];
	}

	return urgency;
}

/**
 * Build digest summary text
 */
function buildDigestSummary(projects: ProjectDigest[]): string {
	const lines: string[] = [];

	const totalImmediate = projects.reduce(
		(sum, p) => sum + (p.sections.find((s) => s.priority === "IMMEDIATE")?.count || 0),
		0,
	);
	const totalHigh = projects.reduce((sum, p) => sum + (p.sections.find((s) => s.priority === "HIGH")?.count || 0), 0);
	const totalMedium = projects.reduce(
		(sum, p) => sum + (p.sections.find((s) => s.priority === "MEDIUM")?.count || 0),
		0,
	);

	if (totalImmediate > 0) {
		lines.push(`🚨 ${totalImmediate} IMMEDIATE notification${totalImmediate === 1 ? "" : "s"} require attention`);
	}

	if (totalHigh > 0) {
		lines.push(`⚠️ ${totalHigh} HIGH priority item${totalHigh === 1 ? "" : "s"}`);
	}

	if (totalMedium > 0) {
		lines.push(`📋 ${totalMedium} MEDIUM priority item${totalMedium === 1 ? "" : "s"}`);
	}

	if (lines.length === 0) {
		lines.push("✅ All caught up! No urgent items.");
	}

	return lines.join("\n");
}

/**
 * Format digest as markdown
 */
export function formatDigestAsMarkdown(digest: Digest): string {
	const lines: string[] = [];

	lines.push(`# ${digest.title}`);
	lines.push("");
	lines.push(`*Generated: ${new Date(digest.generatedAt).toLocaleString()}*`);
	lines.push("");
	lines.push("## Summary");
	lines.push("");
	lines.push(digest.summary);
	lines.push("");

	for (const project of digest.projects) {
		lines.push(`## ${project.projectName}`);
		lines.push("");
		lines.push(`Total: ${project.totalNotifications} notification${project.totalNotifications === 1 ? "" : "s"}`);
		lines.push("");

		for (const section of project.sections) {
			const icon = getPriorityIcon(section.priority);
			lines.push(`### ${icon} ${section.priority} (${section.count})`);
			lines.push("");

			for (const notification of section.notifications) {
				const time = new Date(notification.timestamp).toLocaleString();
				const subject = notification.subject ? `**${notification.subject}**` : "";
				const preview = truncate(notification.content, 100);

				lines.push(`- ${subject}${subject ? " - " : ""}${preview}`);
				lines.push(`  - From: ${notification.sender} | ${time} | ${notification.source}`);
				if (notification.category) {
					lines.push(`  - Category: ${notification.category}`);
				}
				lines.push("");
			}
		}
	}

	return lines.join("\n");
}

/**
 * Format digest as plain text
 */
export function formatDigestAsText(digest: Digest): string {
	const lines: string[] = [];

	lines.push(digest.title);
	lines.push("=".repeat(digest.title.length));
	lines.push("");
	lines.push(`Generated: ${new Date(digest.generatedAt).toLocaleString()}`);
	lines.push("");
	lines.push("SUMMARY");
	lines.push("-------");
	lines.push(digest.summary);
	lines.push("");

	for (const project of digest.projects) {
		lines.push(`${project.projectName}`);
		lines.push("-".repeat(project.projectName.length));
		lines.push(`Total: ${project.totalNotifications} notification(s)`);
		lines.push("");

		for (const section of project.sections) {
			lines.push(`  ${section.priority} (${section.count}):`);

			for (const notification of section.notifications) {
				const time = new Date(notification.timestamp).toLocaleString();
				const subject = notification.subject || "";
				const preview = truncate(notification.content, 80);

				lines.push(`    - ${subject}${subject ? ": " : ""}${preview}`);
				lines.push(`      From: ${notification.sender} | ${time}`);
			}

			lines.push("");
		}
	}

	return lines.join("\n");
}

/**
 * Get priority emoji icon
 */
function getPriorityIcon(priority: string): string {
	const icons: Record<string, string> = {
		IMMEDIATE: "🚨",
		HIGH: "⚠️",
		MEDIUM: "📋",
		LOW: "📝",
		FYI: "ℹ️",
	};

	return icons[priority] || "•";
}

/**
 * Truncate text to max length
 */
function truncate(text: string, maxLength: number): string {
	if (text.length <= maxLength) {
		return text;
	}

	return text.substring(0, maxLength - 3) + "...";
}
