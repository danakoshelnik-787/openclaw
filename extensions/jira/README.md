# Jira Extension for OpenClaw PM Assistant

This extension enables Jira integration for the PM Assistant feature in OpenClaw.

## Features

- Webhook listener for real-time Jira events
- Polling monitor for periodic issue updates
- Normalizes Jira notifications to PM Assistant format
- Supports issue creation, updates, comments, and transitions

## Configuration

Add to your OpenClaw config:

```yaml
pmAssistant:
  projects:
    - id: "my-project"
      name: "My Project"
      # ... other config

extensions:
  jira:
    host: "your-domain.atlassian.net"
    username: "your-email@example.com"
    apiToken: "${JIRA_API_TOKEN}"
    webhook:
      enabled: true
      port: 8789
      path: "/jira-webhook"
      secret: "${JIRA_WEBHOOK_SECRET}"
    polling:
      enabled: true
      intervalMinutes: 5
      projects: ["PROJ1", "PROJ2"]
```

## Installation

This extension is included with OpenClaw. No additional installation required.

## Usage

The extension automatically:
1. Listens for Jira webhooks (if enabled)
2. Polls for issue updates (if enabled)
3. Normalizes events to PM notifications
4. Stores them in the PM Assistant database
5. Triggers priority scoring and routing
