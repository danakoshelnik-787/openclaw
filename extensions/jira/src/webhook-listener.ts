import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { JiraConfig, JiraWebhookPayload } from "./types.js";
import { createSubsystemLogger } from "openclaw/logging/subsystem";

const log = createSubsystemLogger("jira:webhook");

export interface JiraWebhookListener {
	start(): Promise<void>;
	stop(): Promise<void>;
}

/**
 * Create Jira webhook listener
 */
export function createJiraWebhookListener(
	config: JiraConfig,
	onWebhook: (payload: JiraWebhookPayload) => Promise<void>,
): JiraWebhookListener {
	const webhookConfig = config.webhook;
	if (!webhookConfig || !webhookConfig.enabled) {
		throw new Error("Jira webhook not configured");
	}

	let server: ReturnType<typeof createServer> | null = null;

	async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
		const url = new URL(req.url || "/", `http://${req.headers.host}`);

		if (req.method !== "POST" || url.pathname !== webhookConfig.path) {
			res.writeHead(404);
			res.end("Not Found");
			return;
		}

		// Verify webhook secret if configured
		if (webhookConfig.secret) {
			const authHeader = req.headers.authorization;
			if (!authHeader || authHeader !== `Bearer ${webhookConfig.secret}`) {
				log.warn("Webhook request with invalid authorization");
				res.writeHead(401);
				res.end("Unauthorized");
				return;
			}
		}

		try {
			const body = await readBody(req);
			const payload = JSON.parse(body) as JiraWebhookPayload;

			log.info(
				`Received webhook: ${payload.webhookEvent}${payload.issue ? ` for ${payload.issue.key}` : ""}`,
			);

			await onWebhook(payload);

			res.writeHead(200);
			res.end("OK");
		} catch (err) {
			log.error(`Error processing webhook: ${String(err)}`);
			res.writeHead(500);
			res.end("Internal Server Error");
		}
	}

	return {
		async start(): Promise<void> {
			if (server) {
				log.warn("Webhook listener already running");
				return;
			}

			server = createServer(handleRequest);

			const bind = webhookConfig.bind || "127.0.0.1";
			const port = webhookConfig.port;

			await new Promise<void>((resolve, reject) => {
				server!.listen(port, bind, () => {
					log.info(`Webhook listener started on ${bind}:${port}${webhookConfig.path}`);
					resolve();
				});
				server!.on("error", reject);
			});
		},

		async stop(): Promise<void> {
			if (!server) {
				return;
			}

			await new Promise<void>((resolve, reject) => {
				server!.close((err) => {
					if (err) {
						reject(err);
					} else {
						log.info("Webhook listener stopped");
						server = null;
						resolve();
					}
				});
			});
		},
	};
}

function readBody(req: IncomingMessage): Promise<string> {
	return new Promise((resolve, reject) => {
		const chunks: Buffer[] = [];
		req.on("data", (chunk: Buffer) => chunks.push(chunk));
		req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
		req.on("error", reject);
	});
}
