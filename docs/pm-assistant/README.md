# PM Assistant

The PM Assistant feature transforms OpenClaw into an intelligent project management assistant that automatically ingests, prioritizes, and delivers notifications based on your project context and working patterns.

## Overview

PM Assistant helps project managers handle notification overload by:

1. **Automatically ingesting** notifications from Gmail, Slack, Jira, and other sources
2. **Intelligently prioritizing** them based on project philosophy, contract type, client context, and current phase
3. **Respecting your schedule** by considering teaching time, working hours, and calendar availability
4. **Delivering smart digests** at configured times with grouped, prioritized notifications
5. **Detecting achievements** and publishing them for client visibility

## Quick Start

### 1. Configure Your Projects

Add PM Assistant configuration to your OpenClaw config:

```yaml
pmAssistant:
  # Optional: Define teaching schedule to reduce notification priority during teaching
  teachingSchedule:
    - day: monday
      slots:
        - start: "14:00"
          end: "16:00"
    - day: wednesday
      slots:
        - start: "09:00"
          end: "11:00"

  # Optional: Configure digest delivery schedules
  digests:
    morning:
      schedule: "0 9 * * 1-5"  # 9am weekdays
      timezone: "America/New_York"
    evening:
      schedule: "0 18 * * 1-5"  # 6pm weekdays
      timezone: "America/New_York"

  # Required: Define your projects
  projects:
    - id: "acme-mvp"
      name: "ACME Corp MVP"

      clientInfo:
        name: "ACME Corp"
        nationality: "US"
        industryExperience: "new"  # new | intermediate | experienced | expert
        communicationStyle: "needs_guidance"  # needs_guidance | collaborative | independent

      contractType: "fixed_price"  # fixed_price | time_and_materials | hourly | retainer
      deliveryPhilosophy: "fast_simple"  # fast_simple | smart_scalable | comprehensive

      currentPhase:
        name: "MVP Development"
        sprint: "Sprint 3"
        status: "on_track"  # on_track | at_risk | delayed | completed
        deliveryDate: "2024-12-31"

      scopeManagement:
        tolerance: "strict"  # strict | moderate | flexible
        changeProcess: "formal_change_order"  # formal_change_order | documented_agreement | informal

      priorityModifiers:
        scopeChanges: "IMMEDIATE"       # IMMEDIATE | HIGH | MEDIUM | LOW
        clientQuestions: "HIGH"
        featureRequests: "MEDIUM"
        blockers: "IMMEDIATE"
        productionIssues: "IMMEDIATE"
        feedbackRequests: "MEDIUM"
        meetingRequests: "LOW"

      escalationTriggers:
        - "urgent"
        - "can't access"
        - "not working"
        - "production down"

  notificationRetentionDays: 90
```

### 2. Enable Notification Sources

PM Assistant integrates with your existing OpenClaw channels:

**Gmail:**
```yaml
hooks:
  enabled: true
  gmail:
    account: "your-email@example.com"
    # ... standard Gmail hook config
```

**Slack:**
```yaml
slack:
  token: "${SLACK_BOT_TOKEN}"
  # ... standard Slack config
```

**Jira (extension):**
```yaml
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
      projects: ["PROJ"]
```

### 3. Start OpenClaw

Once configured, PM Assistant automatically:
- Captures notifications from all sources
- Scores and categorizes them
- Stores them in SQLite database
- (Future) Delivers scheduled digests

## Priority Scoring

PM Assistant uses a sophisticated scoring algorithm that considers:

### Base Factors

1. **Notification Category** (auto-detected from content):
   - `production_issue`: Critical system failures
   - `blocker`: Development blockers
   - `scope_change`: Scope modifications
   - `meeting_request`: Calendar/sync requests
   - `client_question`: Questions needing answers
   - `feedback_request`: Review requests
   - `feature_request`: New feature ideas
   - `approval`: Sign-offs needed
   - `general`: Everything else

2. **Contract Type Impact**:
   - **Fixed Price**: Scope changes and blockers are critical (delay delivery)
   - **T&M/Hourly**: Scope changes less critical (billable)
   - **Retainer**: Balanced approach

3. **Client Experience Level**:
   - **New clients**: Questions get higher priority (need guidance)
   - **Expert clients**: Questions signal important insights
   - **Experienced clients**: Standard prioritization

4. **Delivery Philosophy**:
   - **Fast/Simple**: Scope changes highly disruptive
   - **Comprehensive**: Feedback requests valued
   - **Smart/Scalable**: Balance between speed and quality

5. **Project Phase Status**:
   - **At Risk/Delayed**: Blockers and scope changes become critical
   - **On Track**: Standard prioritization

6. **Scope Management**:
   - **Strict**: Scope changes trigger high priority
   - **Flexible**: Scope changes less disruptive

7. **Escalation Triggers**:
   - Custom keywords that boost priority
   - Examples: "urgent", "production down", "can't access"

8. **Teaching Schedule**:
   - Reduces priority during configured teaching slots
   - Helps maintain focus during teaching commitments

### Priority Categories

Notifications are scored 0-100 and categorized:

- **IMMEDIATE (80-100)**: Act now - production issues, blockers, scope changes on fixed-price
- **HIGH (60-79)**: Address within hours - client questions, important feedback
- **MEDIUM (40-59)**: Address within day - feature requests, general questions
- **LOW (20-39)**: Address when convenient - meeting requests, FYIs
- **FYI (0-19)**: Informational only

## Architecture

```
Notification Sources (Gmail, Slack, Jira, Calendar)
             ↓
    Normalization Layer
             ↓
      PM Coordinator
             ↓
    ┌────────┼────────┐
    ↓        ↓        ↓
SQLite  Priority  Association
Storage  Scorer    Engine
             ↓
       Digest Generator
             ↓
    Scheduled Delivery
```

## Files Structure

```
src/pm-assistant/
├── coordinator.ts                 # Main coordinator
├── normalize/
│   └── pm-notifications.ts       # Source normalization
├── storage/
│   └── notifications-db.ts       # SQLite storage
├── tools/
│   ├── priority-scorer.ts        # Priority calculation
│   ├── priority-scorer.test.ts   # Scorer tests
│   ├── llm-scorer.ts             # Semantic scoring (future)
│   └── calendar-context.ts       # Schedule awareness
├── delivery/
│   └── digest-generator.ts       # Digest formatting
└── hooks/
    ├── gmail-transform.ts        # Gmail integration
    └── slack-integration.ts      # Slack integration

extensions/jira/                   # Jira extension
├── src/
│   ├── index.ts                  # Main export
│   ├── types.ts                  # Type definitions
│   ├── webhook-listener.ts       # Webhook server
│   ├── polling-monitor.ts        # JQL polling
│   └── normalizer.ts             # Jira normalization
├── package.json
└── README.md

docs/pm-assistant/
├── README.md                     # This file
└── implementation-status.md      # Current status
```

## Database

Notifications are stored in SQLite at `~/.openclaw/pm-assistant/notifications.db`.

**Schema:**
```sql
CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,              -- gmail, slack, jira, etc.
  source_id TEXT NOT NULL,
  thread_id TEXT,                    -- conversation grouping
  project_id TEXT,                   -- project association
  sender TEXT NOT NULL,
  subject TEXT,
  content TEXT NOT NULL,
  timestamp INTEGER NOT NULL,
  priority_score REAL,               -- 0-100
  priority_category TEXT,            -- IMMEDIATE, HIGH, etc.
  category TEXT,                     -- scope_change, blocker, etc.
  related_ids TEXT,                  -- JSON array of related notification IDs
  delivered_at INTEGER,
  read_at INTEGER,
  acted_at INTEGER,
  metadata TEXT NOT NULL,            -- JSON blob
  created_at INTEGER NOT NULL
);
```

## API Usage

### Programmatic Access

```typescript
import { getPMAssistantCoordinator } from "openclaw/pm-assistant/coordinator";
import { loadConfig } from "openclaw/config/config";

const config = await loadConfig();
const coordinator = await getPMAssistantCoordinator(config, "~/.openclaw");

// Query notifications
const urgent = coordinator.db.query({
  priorityCategory: "IMMEDIATE",
  undelivered: true,
  limit: 10
});

// Get statistics
const stats = coordinator.db.getStats({
  since: Date.now() - 24 * 60 * 60 * 1000  // last 24h
});

console.log(`${stats.undelivered} undelivered notifications`);
console.log(`By priority:`, stats.byPriority);
```

## Development Status

### ✅ Completed (Phases 1-2)

- Notification normalization for all sources
- SQLite storage with full lifecycle
- Gmail, Slack hook integrations
- Complete Jira extension (webhook + polling)
- Rule-based priority scoring engine
- Calendar context and teaching schedule support
- Digest generator with markdown/text formatting
- Comprehensive unit tests for scoring

### 🚧 In Progress

- Topic association using embeddings
- Delivery queue manager
- Cron integration for scheduled digests

### 📋 Planned (Phases 3-4)

- Response drafter with style awareness
- Achievement detector
- Notion extension for publishing
- Meeting prep generator
- LLM-enhanced semantic scoring
- Google Calendar API integration

## Testing

Run tests:
```bash
pnpm test src/pm-assistant
```

Run with coverage:
```bash
pnpm test:coverage src/pm-assistant
```

## Troubleshooting

### Notifications not being captured

1. Check OpenClaw logs: `~/.openclaw/logs/`
2. Verify source integration is working (Gmail, Slack, Jira)
3. Check PM Assistant config is present in `openclaw config get`
4. Look for PM Assistant logs: `grep "pm-assistant" ~/.openclaw/logs/*.log`

### Priority scores seem wrong

1. Check project configuration matches your intent
2. Review `priorityModifiers` in project config
3. Examine scoring reasons in database:
   ```typescript
   const notification = coordinator.db.get("notification-id");
   console.log(notification.priorityScore, notification.priorityCategory);
   ```

### Database issues

1. Check database exists: `ls -la ~/.openclaw/pm-assistant/`
2. Manually query: `sqlite3 ~/.openclaw/pm-assistant/notifications.db "SELECT COUNT(*) FROM notifications;"`
3. Check retention cleanup: notifications older than configured days are auto-deleted

## Contributing

PM Assistant is part of OpenClaw core. Contributions welcome:

1. Add new notification sources (create normalizer in `src/pm-assistant/normalize/`)
2. Enhance scoring logic (edit `src/pm-assistant/tools/priority-scorer.ts`)
3. Add extensions (follow `extensions/jira/` pattern)
4. Improve digest formatting

See `CLAUDE.md` for project guidelines.

## References

- [Implementation Status](./implementation-status.md) - Detailed development status
- [Configuration Reference](../configuration.md#pm-assistant) - Full config options
- [OpenClaw Hooks](../hooks/) - Hook system documentation
- [Extensions Guide](../extensions/) - Writing extensions
