# PM Assistant Implementation Status

## Overview

The PM Assistant feature enables OpenClaw to intelligently manage project notifications, prioritize them based on project context, and deliver them according to configured schedules and rules.

## Completed Phases

### Phase 1: Notification Ingestion ✅

**Core Components:**
- `src/pm-assistant/normalize/pm-notifications.ts`: Normalizes notifications from various sources (Gmail, Slack, Jira, Calendar, GitHub, Linear) into a unified format
- `src/pm-assistant/storage/notifications-db.ts`: SQLite-based storage with full CRUD operations, filtering, and statistics
- `src/pm-assistant/coordinator.ts`: Central coordinator that manages notification processing pipeline

**Source Integrations:**
- `src/pm-assistant/hooks/gmail-transform.ts`: Gmail webhook transform for PM notifications
- `src/pm-assistant/hooks/slack-integration.ts`: Slack message processor for PM notifications
- `extensions/jira/`: Complete Jira extension with:
  - `src/webhook-listener.ts`: Real-time webhook listener
  - `src/polling-monitor.ts`: Periodic JQL polling
  - `src/normalizer.ts`: Jira-to-PM notification conversion
  - `src/index.ts`: Main extension export

**Features:**
- Unified notification format across all sources
- SQLite storage with indexes for fast queries
- Notification lifecycle tracking (delivered, read, acted)
- Retention policy cleanup
- Thread/conversation grouping
- Project association

### Phase 2: Priority Scoring Engine ✅

**Core Components:**
- `src/pm-assistant/tools/priority-scorer.ts`: Rule-based priority scoring engine
- `src/pm-assistant/tools/llm-scorer.ts`: LLM-based semantic scoring (stub for future integration)

**Scoring Logic:**
- Base score calculation (0-100)
- Contract type modifiers (fixed-price vs. T&M)
- Project-specific priority rules
- Client experience level adjustment
- Delivery philosophy alignment
- Phase status urgency boost
- Scope management tolerance
- Escalation trigger detection
- Teaching schedule consideration

**Priority Categories:**
- IMMEDIATE (80-100): Requires immediate attention
- HIGH (60-79): Address within hours
- MEDIUM (40-59): Address within day
- LOW (20-39): Address when convenient
- FYI (0-19): Informational only

**Notification Categories Detected:**
- production_issue
- blocker
- scope_change
- meeting_request
- client_question
- feedback_request
- feature_request
- approval
- general

## Pending Implementation

### Phase 2 (Remaining):
- ☐ Calendar context module for meeting/availability awareness
- ☐ Register priority scorer as OpenClaw tool for agent access

### Phase 3: Cross-tool Association & Delivery
- ☐ Topic association tool (entity extraction, semantic similarity, thread matching)
- ☐ Delivery queue manager (priority-based queueing, rate limiting)
- ☐ Digest generator (grouped notifications by priority/topic/project)
- ☐ Wire PM digests into cron system

### Phase 4: Advanced Features
- ☐ Response drafter (template-based, style-aware drafts)
- ☐ Achievement detector (pattern matching, impact analysis)
- ☐ Notion extension (achievement publishing, changelog sync)
- ☐ Meeting prep generator (context from recent notifications)

### Integration & Testing
- ☐ Wire PM assistant into routing system
- ☐ Unit tests for normalization, scoring, storage
- ☐ E2E tests for full notification flow
- ☐ Integration tests for Gmail/Slack/Jira sources

## Configuration

The PM Assistant is configured via `config.pmAssistant`:

```yaml
pmAssistant:
  teachingSchedule:
    - day: monday
      slots:
        - start: "14:00"
          end: "16:00"
  digests:
    morning:
      schedule: "0 9 * * 1-5"  # 9am weekdays
      timezone: "America/New_York"
    evening:
      schedule: "0 18 * * 1-5"  # 6pm weekdays
      timezone: "America/New_York"
  achievements:
    reviewSchedule: "0 17 * * 5"  # 5pm Fridays
    timezone: "America/New_York"
  projects:
    - id: "acme-mvp"
      name: "ACME Corp MVP"
      clientInfo:
        name: "ACME Corp"
        industryExperience: "new"
        communicationStyle: "needs_guidance"
      contractType: "fixed_price"
      deliveryPhilosophy: "fast_simple"
      currentPhase:
        name: "MVP Development"
        sprint: "Sprint 3"
        status: "on_track"
      scopeManagement:
        tolerance: "strict"
        changeProcess: "formal_change_order"
      priorityModifiers:
        scopeChanges: "IMMEDIATE"
        clientQuestions: "HIGH"
        blockers: "IMMEDIATE"
        productionIssues: "IMMEDIATE"
        feedbackRequests: "MEDIUM"
        meetingRequests: "LOW"
      escalationTriggers:
        - "can't access"
        - "not working"
        - "urgent"
  notificationRetentionDays: 90
```

## Usage

### Automatic Processing

Once configured, the PM Assistant automatically:
1. Receives notifications from Gmail, Slack, Jira (via hooks/webhooks)
2. Normalizes them to a common format
3. Associates with the relevant project
4. Calculates priority score based on project rules
5. Stores in SQLite database
6. (Future) Associates with related notifications
7. (Future) Queues for delivery in scheduled digests

### Manual Queries

The coordinator exposes APIs for:
- Querying notifications by source, project, priority, date range
- Getting notification statistics
- Marking notifications as delivered/read/acted
- Updating priorities

### Database Location

By default: `~/.openclaw/pm-assistant/notifications.db`

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Notification Sources                     │
├───────────┬───────────────┬───────────────┬─────────────────┤
│   Gmail   │     Slack     │     Jira      │    Calendar     │
│  Webhook  │   Monitor     │  Webhook +    │   (Future)      │
│           │               │   Polling     │                 │
└─────┬─────┴───────┬───────┴───────┬───────┴─────────┬───────┘
      │             │               │                 │
      └─────────────┴───────────────┴─────────────────┘
                            │
                            ▼
            ┌───────────────────────────────┐
            │   Notification Normalizers    │
            │  (source-specific adapters)   │
            └───────────────┬───────────────┘
                            │
                            ▼
            ┌───────────────────────────────┐
            │     PM Assistant Coordinator  │
            │  - Project matching           │
            │  - Priority scoring           │
            │  - Storage management         │
            └───────────────┬───────────────┘
                            │
                ┌───────────┼───────────┐
                ▼           ▼           ▼
          ┌─────────┐  ┌──────────┐  ┌───────────────┐
          │ SQLite  │  │ Priority │  │ Association   │
          │ Storage │  │  Scorer  │  │  Engine       │
          │         │  │          │  │  (Future)     │
          └─────────┘  └──────────┘  └───────────────┘
                            │
                            ▼
            ┌───────────────────────────────┐
            │      Delivery Pipeline        │
            │  - Queue manager (Future)     │
            │  - Digest generator (Future)  │
            │  - Cron scheduler (Future)    │
            └───────────────────────────────┘
```

## Next Steps

1. **Phase 2 Completion:**
   - Implement calendar context module
   - Register scorer as OpenClaw tool

2. **Phase 3 (MVP Core):**
   - Build topic association with embeddings
   - Create delivery queue with priority-based scheduling
   - Generate digestible summaries
   - Integrate with cron for scheduled delivery

3. **Testing:**
   - Unit tests for scoring logic
   - Integration tests for source adapters
   - E2E tests for full pipeline

4. **Documentation:**
   - User guide for configuration
   - Admin guide for setup
   - API reference for extensions

## File Locations

- Core: `src/pm-assistant/`
- Config types: `src/config/types.pm-assistant.ts`
- Config schemas: `src/config/zod-schema.pm-assistant.ts`
- Jira extension: `extensions/jira/`
- Documentation: `docs/pm-assistant/`
