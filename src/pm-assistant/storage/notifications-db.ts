import { requireNodeSqlite } from "../../memory/sqlite.js";
import type { NormalizedNotification } from "../../config/types.pm-assistant.js";
import { join } from "node:path";
import { mkdir } from "node:fs/promises";

const { DatabaseSync } = requireNodeSqlite();

export interface NotificationFilter {
	source?: NormalizedNotification["source"] | NormalizedNotification["source"][];
	projectId?: string;
	priorityCategory?: NormalizedNotification["priorityCategory"];
	minPriorityScore?: number;
	undelivered?: boolean;
	unread?: boolean;
	unacted?: boolean;
	since?: number;
	until?: number;
	limit?: number;
	offset?: number;
}

export interface NotificationStats {
	total: number;
	bySource: Record<string, number>;
	byPriority: Record<string, number>;
	undelivered: number;
	unread: number;
	unacted: number;
}

/**
 * SQLite-based storage for PM Assistant notifications
 */
export class NotificationsDatabase {
	private db: InstanceType<typeof DatabaseSync>;

	constructor(dbPath: string) {
		this.db = new DatabaseSync(dbPath);
		this.initialize();
	}

	private initialize(): void {
		this.db.exec(`
			CREATE TABLE IF NOT EXISTS notifications (
				id TEXT PRIMARY KEY,
				source TEXT NOT NULL,
				source_id TEXT NOT NULL,
				thread_id TEXT,
				project_id TEXT,
				sender TEXT NOT NULL,
				subject TEXT,
				content TEXT NOT NULL,
				timestamp INTEGER NOT NULL,
				priority_score REAL,
				priority_category TEXT,
				category TEXT,
				related_ids TEXT,
				delivered_at INTEGER,
				read_at INTEGER,
				acted_at INTEGER,
				metadata TEXT NOT NULL,
				created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
			);

			CREATE INDEX IF NOT EXISTS idx_notifications_source ON notifications(source);
			CREATE INDEX IF NOT EXISTS idx_notifications_project_id ON notifications(project_id);
			CREATE INDEX IF NOT EXISTS idx_notifications_timestamp ON notifications(timestamp DESC);
			CREATE INDEX IF NOT EXISTS idx_notifications_priority ON notifications(priority_score DESC);
			CREATE INDEX IF NOT EXISTS idx_notifications_priority_category ON notifications(priority_category);
			CREATE INDEX IF NOT EXISTS idx_notifications_delivered ON notifications(delivered_at);
			CREATE INDEX IF NOT EXISTS idx_notifications_thread ON notifications(thread_id);
			CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_source_id ON notifications(source, source_id);
		`);
	}

	/**
	 * Insert or update a notification
	 */
	upsert(notification: NormalizedNotification): void {
		const stmt = this.db.prepare(`
			INSERT INTO notifications (
				id, source, source_id, thread_id, project_id, sender, subject, content,
				timestamp, priority_score, priority_category, category, related_ids,
				delivered_at, read_at, acted_at, metadata
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT(id) DO UPDATE SET
				thread_id = excluded.thread_id,
				project_id = excluded.project_id,
				subject = excluded.subject,
				content = excluded.content,
				priority_score = excluded.priority_score,
				priority_category = excluded.priority_category,
				category = excluded.category,
				related_ids = excluded.related_ids,
				delivered_at = excluded.delivered_at,
				read_at = excluded.read_at,
				acted_at = excluded.acted_at,
				metadata = excluded.metadata
		`);

		stmt.run(
			notification.id,
			notification.source,
			notification.sourceId,
			notification.threadId ?? null,
			notification.projectId ?? null,
			notification.sender,
			notification.subject ?? null,
			notification.content,
			notification.timestamp,
			notification.priorityScore ?? null,
			notification.priorityCategory ?? null,
			notification.category ?? null,
			notification.relatedIds ? JSON.stringify(notification.relatedIds) : null,
			notification.deliveredAt ?? null,
			notification.readAt ?? null,
			notification.actedAt ?? null,
			JSON.stringify(notification.metadata),
		);
	}

	/**
	 * Bulk insert notifications
	 */
	bulkInsert(notifications: NormalizedNotification[]): void {
		const insert = this.db.transaction((items: NormalizedNotification[]) => {
			for (const notification of items) {
				this.upsert(notification);
			}
		});

		insert(notifications);
	}

	/**
	 * Get notification by ID
	 */
	get(id: string): NormalizedNotification | null {
		const stmt = this.db.prepare("SELECT * FROM notifications WHERE id = ?");
		const row = stmt.get(id) as Record<string, unknown> | undefined;
		return row ? this.rowToNotification(row) : null;
	}

	/**
	 * Query notifications with filters
	 */
	query(filter: NotificationFilter = {}): NormalizedNotification[] {
		let sql = "SELECT * FROM notifications WHERE 1=1";
		const params: unknown[] = [];

		if (filter.source) {
			const sources = Array.isArray(filter.source) ? filter.source : [filter.source];
			sql += ` AND source IN (${sources.map(() => "?").join(",")})`;
			params.push(...sources);
		}

		if (filter.projectId) {
			sql += " AND project_id = ?";
			params.push(filter.projectId);
		}

		if (filter.priorityCategory) {
			sql += " AND priority_category = ?";
			params.push(filter.priorityCategory);
		}

		if (filter.minPriorityScore !== undefined) {
			sql += " AND priority_score >= ?";
			params.push(filter.minPriorityScore);
		}

		if (filter.undelivered) {
			sql += " AND delivered_at IS NULL";
		}

		if (filter.unread) {
			sql += " AND read_at IS NULL";
		}

		if (filter.unacted) {
			sql += " AND acted_at IS NULL";
		}

		if (filter.since) {
			sql += " AND timestamp >= ?";
			params.push(filter.since);
		}

		if (filter.until) {
			sql += " AND timestamp <= ?";
			params.push(filter.until);
		}

		sql += " ORDER BY timestamp DESC";

		if (filter.limit) {
			sql += " LIMIT ?";
			params.push(filter.limit);
		}

		if (filter.offset) {
			sql += " OFFSET ?";
			params.push(filter.offset);
		}

		const stmt = this.db.prepare(sql);
		const rows = stmt.all(...params) as Record<string, unknown>[];
		return rows.map((row) => this.rowToNotification(row));
	}

	/**
	 * Get notifications by thread ID
	 */
	getByThread(threadId: string): NormalizedNotification[] {
		const stmt = this.db.prepare("SELECT * FROM notifications WHERE thread_id = ? ORDER BY timestamp ASC");
		const rows = stmt.all(threadId) as Record<string, unknown>[];
		return rows.map((row) => this.rowToNotification(row));
	}

	/**
	 * Update notification delivery status
	 */
	markDelivered(id: string, deliveredAt: number = Date.now()): void {
		const stmt = this.db.prepare("UPDATE notifications SET delivered_at = ? WHERE id = ?");
		stmt.run(deliveredAt, id);
	}

	/**
	 * Update notification read status
	 */
	markRead(id: string, readAt: number = Date.now()): void {
		const stmt = this.db.prepare("UPDATE notifications SET read_at = ? WHERE id = ?");
		stmt.run(readAt, id);
	}

	/**
	 * Update notification acted status
	 */
	markActed(id: string, actedAt: number = Date.now()): void {
		const stmt = this.db.prepare("UPDATE notifications SET acted_at = ? WHERE id = ?");
		stmt.run(actedAt, id);
	}

	/**
	 * Update priority score and category
	 */
	updatePriority(id: string, score: number, category: NormalizedNotification["priorityCategory"]): void {
		const stmt = this.db.prepare("UPDATE notifications SET priority_score = ?, priority_category = ? WHERE id = ?");
		stmt.run(score, category, id);
	}

	/**
	 * Update related notification IDs
	 */
	updateRelated(id: string, relatedIds: string[]): void {
		const stmt = this.db.prepare("UPDATE notifications SET related_ids = ? WHERE id = ?");
		stmt.run(JSON.stringify(relatedIds), id);
	}

	/**
	 * Get notification statistics
	 */
	getStats(filter: Omit<NotificationFilter, "limit" | "offset"> = {}): NotificationStats {
		const notifications = this.query(filter);

		const bySource: Record<string, number> = {};
		const byPriority: Record<string, number> = {};
		let undelivered = 0;
		let unread = 0;
		let unacted = 0;

		for (const notification of notifications) {
			bySource[notification.source] = (bySource[notification.source] || 0) + 1;

			if (notification.priorityCategory) {
				byPriority[notification.priorityCategory] = (byPriority[notification.priorityCategory] || 0) + 1;
			}

			if (!notification.deliveredAt) {
				undelivered++;
			}
			if (!notification.readAt) {
				unread++;
			}
			if (!notification.actedAt) {
				unacted++;
			}
		}

		return {
			total: notifications.length,
			bySource,
			byPriority,
			undelivered,
			unread,
			unacted,
		};
	}

	/**
	 * Delete old notifications based on retention policy
	 */
	cleanup(retentionDays: number): number {
		const cutoffTimestamp = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
		const stmt = this.db.prepare("DELETE FROM notifications WHERE timestamp < ?");
		const result = stmt.run(cutoffTimestamp);
		return result.changes;
	}

	/**
	 * Delete notification by ID
	 */
	delete(id: string): void {
		const stmt = this.db.prepare("DELETE FROM notifications WHERE id = ?");
		stmt.run(id);
	}

	/**
	 * Close database connection
	 */
	close(): void {
		this.db.close();
	}

	private rowToNotification(row: Record<string, unknown>): NormalizedNotification {
		return {
			id: row.id as string,
			source: row.source as NormalizedNotification["source"],
			sourceId: row.source_id as string,
			threadId: (row.thread_id as string | null) ?? undefined,
			projectId: (row.project_id as string | null) ?? undefined,
			sender: row.sender as string,
			subject: (row.subject as string | null) ?? undefined,
			content: row.content as string,
			timestamp: row.timestamp as number,
			priorityScore: (row.priority_score as number | null) ?? undefined,
			priorityCategory: (row.priority_category as NormalizedNotification["priorityCategory"] | null) ?? undefined,
			category: (row.category as string | null) ?? undefined,
			relatedIds: row.related_ids ? JSON.parse(row.related_ids as string) : undefined,
			deliveredAt: (row.delivered_at as number | null) ?? undefined,
			readAt: (row.read_at as number | null) ?? undefined,
			actedAt: (row.acted_at as number | null) ?? undefined,
			metadata: JSON.parse(row.metadata as string),
		};
	}
}

/**
 * Create notifications database instance
 */
export async function createNotificationsDatabase(baseDir: string): Promise<NotificationsDatabase> {
	const dbDir = join(baseDir, "pm-assistant");
	await mkdir(dbDir, { recursive: true });
	const dbPath = join(dbDir, "notifications.db");
	return new NotificationsDatabase(dbPath);
}
