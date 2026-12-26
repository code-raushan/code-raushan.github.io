---
title: "Leave and come back to finished work: the architecture of a durable multi-agent research system"
description: "A planner that delegates, helpers that run in parallel, checkpoints after every step and an epoch number that keeps stale workers honest. How to make a long-running research agent survive real production."
pubDate: 2026-11-27
category: "AI Systems"
tags: ["Agents", "Temporal", "TypeScript", "PostgreSQL"]
featured: true
---

Chat answers a question. It does not do a job.

Consider a request like this one: *"Compare the top 20 engineering colleges in Pune on fees, placements and cut-offs, and give me a spreadsheet."* Answering it needs dozens of web searches, reading long PDFs, keeping careful notes on twenty entities and building a file at the end. It takes five minutes at best, and often closer to an hour. Nobody wants to keep a tab open and watch a spinner that long.

The product promise I built for was one sentence: **hand over a goal, leave, and come back to finished work.** The person types the goal, sees a plan within seconds, checks progress if they feel like it, closes the tab, and gets a notification when the report and spreadsheet are ready.

That sentence sounds simple enough to build. It is not. If the person can leave, then work cannot live in a browser tab. It has to survive a deploy happening while it runs. It cannot run forever, or spend forever, or send the same email twice because a container died at the wrong moment. And when the person comes back, the progress they see has to be true.

Everything in this system comes from taking those consequences seriously.

## Six promises

Before choosing tools, I wrote down what must always hold. Every strange-looking line in the codebase protects one of these.

| Promise | What it means in practice |
| --- | --- |
| **Durable** | A crash, a deploy or a lost machine loses at most one step. Tasks pause. They do not vanish. |
| **Bounded** | Every task has hard limits on steps, tool calls, tokens, money and time. Hitting a limit delivers what exists and says what is missing. |
| **Fair** | One heavy user cannot starve everyone else. Being busy means "you are third in line", never an error. |
| **Safe** | A hostile web page cannot reach the database, steal credentials, or make the agent send something the user did not approve. |
| **Honest** | Progress, time and files shown to the user match what actually happened. |
| **Cheap** | Nothing runs when nothing is being done. |

A useful habit: for any odd-looking line of code, ask which promise it is protecting. The answer is almost always one of the six.

## Three places, three jobs

The system has three parts, and each one owns exactly one thing:

<figure class="diagram">
  <div class="diagram-canvas">
    <svg viewBox="0 0 1000 604" role="img" aria-label="Architecture diagram with three zones: the API server owns data, tools and model access; the workflow engine runs one durable workflow per task with helper child workflows; and agent containers own thinking and browsing, hold no credentials and receive a short-lived token for one task.">
      <title>Three planes of a durable multi-agent research system</title>
      <defs>
        <marker id="b-arr" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" class="dg-arrow" />
        </marker>
        <marker id="b-arrA" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" class="dg-dot" />
        </marker>
      </defs>
      <!-- Lanes -->
      <rect x="180" y="16" width="330" height="558" rx="14" class="dg-lane" />
      <rect x="536" y="16" width="224" height="558" rx="14" class="dg-lane" />
      <rect x="786" y="16" width="200" height="558" rx="14" class="dg-lane" />
      <text x="198" y="40" class="dg-mono">API SERVER / OWNS DATA AND POWER</text>
      <text x="552" y="40" class="dg-mono">WORKFLOW ENGINE / OWNS TIME</text>
      <text x="802" y="40" class="dg-mono">CONTAINERS / OWN THINKING</text>
      <!-- Browser -->
      <rect x="18" y="248" width="142" height="104" rx="12" class="dg-box" />
      <text x="34" y="276" class="dg-title-sm">Browser</text>
      <text x="34" y="296" class="dg-sub">goal + plan</text>
      <text x="34" y="313" class="dg-sub">live progress</text>
      <text x="34" y="336" class="dg-mono">resumable SSE</text>
      <!-- API boxes -->
      <rect x="198" y="60" width="294" height="72" rx="12" class="dg-box" />
      <text x="214" y="86" class="dg-title-sm">Model gateway</text>
      <text x="214" y="104" class="dg-sub">hybrid routing · spend caps · fallback</text>
      <text x="214" y="120" class="dg-mono">frontier decides, self-hosted works</text>
      <rect x="198" y="152" width="294" height="80" rx="12" class="dg-box-accent" />
      <text x="214" y="178" class="dg-title-sm">Tool executor (single gate)</text>
      <text x="214" y="196" class="dg-sub">schema · budget · idempotency key</text>
      <text x="214" y="213" class="dg-sub">payload-hash approvals · audit trail</text>
      <rect x="198" y="252" width="294" height="80" rx="12" class="dg-box" />
      <text x="214" y="278" class="dg-title-sm">Task API + events</text>
      <text x="214" y="296" class="dg-sub">admission, legal state moves, SSE stream</text>
      <text x="214" y="313" class="dg-sub">the database is the source of truth</text>
      <rect x="198" y="352" width="294" height="74" rx="12" class="dg-box" />
      <text x="214" y="378" class="dg-title-sm">Postgres · S3 · Redis</text>
      <text x="214" y="396" class="dg-sub">tasks, steps, events, approvals</text>
      <text x="214" y="412" class="dg-sub">checkpoints in S3 · leases in Redis</text>
      <rect x="198" y="446" width="294" height="96" rx="12" class="dg-box" />
      <text x="214" y="472" class="dg-title-sm">Capacity</text>
      <text x="214" y="491" class="dg-sub">GPU lease slots for background work</text>
      <text x="214" y="508" class="dg-sub">connectors, file builders, sandboxed Python</text>
      <text x="214" y="527" class="dg-mono">chat always gets priority over background</text>
      <!-- Temporal boxes -->
      <rect x="556" y="236" width="184" height="112" rx="12" class="dg-box" />
      <text x="572" y="262" class="dg-title-sm">workflow work-&lt;id&gt;</text>
      <text x="572" y="281" class="dg-sub">one durable loop per task</text>
      <text x="572" y="298" class="dg-sub">timers, retries, signals</text>
      <text x="572" y="316" class="dg-sub">continueAsNew at 4k events</text>
      <text x="572" y="336" class="dg-mono">id derived from task id</text>
      <rect x="556" y="392" width="86" height="66" rx="10" class="dg-box-soft" />
      <text x="599" y="420" text-anchor="middle" class="dg-title-sm">helper 1</text>
      <text x="599" y="438" text-anchor="middle" class="dg-mono">child wf</text>
      <rect x="654" y="392" width="86" height="66" rx="10" class="dg-box-soft" />
      <text x="697" y="420" text-anchor="middle" class="dg-title-sm">helper 2</text>
      <text x="697" y="438" text-anchor="middle" class="dg-mono">child wf</text>
      <path d="M620 348 V376 H599 V386" class="dg-line" marker-end="url(#b-arr)" />
      <path d="M646 376 H697 V386" class="dg-line" marker-end="url(#b-arr)" />
      <text x="654" y="368" class="dg-mono">delegate</text>
      <!-- Container boxes -->
      <rect x="804" y="238" width="164" height="128" rx="12" class="dg-box" />
      <text x="820" y="264" class="dg-title-sm">Agent container</text>
      <text x="820" y="283" class="dg-sub">up to 8 agent loops</text>
      <text x="820" y="300" class="dg-sub">4 isolated Chromium contexts</text>
      <text x="820" y="317" class="dg-sub">checkpoint to S3 per step</text>
      <text x="820" y="338" class="dg-mono">no DB or cloud keys</text>
      <text x="820" y="354" class="dg-mono">Fargate ARM, 3 GB</text>
      <rect x="804" y="60" width="164" height="104" rx="12" class="dg-box-warm" />
      <text x="820" y="86" class="dg-title-sm">Scoped token</text>
      <text x="820" y="105" class="dg-sub">one task, 20 minutes</text>
      <text x="820" y="122" class="dg-sub">minted per segment</text>
      <text x="820" y="142" class="dg-mono">HMAC(task, user, exp)</text>
      <rect x="804" y="420" width="164" height="122" rx="12" class="dg-box-soft" />
      <text x="820" y="446" class="dg-title-sm">Scale to zero</text>
      <text x="820" y="465" class="dg-sub">Spot, then on-demand</text>
      <text x="820" y="482" class="dg-sub">exit after 10 min idle</text>
      <text x="820" y="499" class="dg-sub">SIGTERM: finish step</text>
      <text x="820" y="522" class="dg-mono">grace period 90 s</text>
      <text x="820" y="538" class="dg-mono">then checkpoint + exit</text>
      <!-- Arrows -->
      <path d="M160 300 H190" class="dg-line" marker-end="url(#b-arr)" />
      <text x="126" y="238" class="dg-mono">REST + SSE</text>
      <path d="M492 300 H548" class="dg-line-accent" marker-end="url(#b-arrA)" />
      <text x="496" y="282" class="dg-mono">start</text>
      <text x="496" y="318" class="dg-mono">signal</text>
      <path d="M740 286 H796" class="dg-line-accent" marker-end="url(#b-arrA)" />
      <text x="745" y="276" class="dg-mono">segment</text>
      <path d="M804 256 H762 V196 H500" class="dg-line dg-dash" marker-end="url(#b-arr)" />
      <text x="524" y="188" class="dg-mono">every tool call goes through the API</text>
      <path d="M556 320 H526 V392 H500" class="dg-line dg-dash" marker-end="url(#b-arr)" />
      <!-- bottom note -->
      <text x="18" y="593" class="dg-mono">user data and credentials live only in the API server. A container that escapes Chromium finds one expiring token for the task it was already working on.</text>
    </svg>
  </div>
  <figcaption><b>Figure 1.</b> Three jobs, three places. The API owns all data and all power. The workflow engine owns time. Containers own thinking and browsing, and hold no keys.</figcaption>
</figure>

- **The API owns data and power.** The database, the model gateway, the tools, the connectors and the files all live here. It is the only part of the system that can change the world.
- **The workflow engine owns time.** It decides which task runs next, retries failed work, waits for approvals, and remembers where a task was. It holds no user data of its own.
- **Containers own thinking and browsing.** Each runs the agent loop and a Chromium browser. That is all.

The most important rule is what a container does **not** have: no database password, no Redis password, no cloud credentials. Its only way to do anything is to call the API with a short-lived HMAC token for one task. The token is minted fresh before every segment and expires in twenty minutes.

Why go that far? Because the container runs a real browser loading arbitrary web pages. If a page ever found a way out of Chromium, what would it find? Not the database, not other people's tasks. One token for the task it was already working on. The network enforces the same boundary: the container's security group allows outbound web ports and the workflow engine, nothing else. The database and Redis are unreachable even by IP.

> [!INSIGHT] Put power where it is safest, in the API that already has auth, audits and budgets. Put risk where it can reach nothing. The scoped token is the narrow bridge between the two.

## The database decides, signals only wake

A user's goal becomes a row in a task table with status `queued`. That table is the queue. Every API process runs an admission tick every five seconds, plus immediately when a task is created, and asks one question: is there room?

Three problems live in that question. Two admitter processes must not both see "nineteen active, cap twenty" and both admit one. A single user submitting ten tasks must not block everyone else. And a low-priority task must eventually run. One SQL transaction solves all three:

```sql
-- Only one admitter runs at a time.
SELECT pg_advisory_xact_lock(hashtext('research-admission'));

WITH running AS (
  SELECT "userId", count(*) AS n
  FROM research_tasks
  WHERE status IN ('planning', 'running', 'finalizing')
  GROUP BY "userId"
), candidates AS (
  SELECT t.id,
         COALESCE(r.n, 0) AS running,
         row_number() OVER (
           PARTITION BY t."userId" ORDER BY t.priority, t."queuedAt"
         ) AS rk,
         -- waiting one priority level per 10 minutes
         t.priority - floor(extract(epoch FROM (now() - t."queuedAt")) / 600) AS effective
  FROM research_tasks t
  LEFT JOIN running r ON r."userId" = t."userId"
  WHERE t.status = 'queued'
)
SELECT id FROM candidates
WHERE running + rk <= 2          -- at most two running per person
ORDER BY running + rk, effective, "queuedAt"
LIMIT $free_slots;
```

Read the `ORDER BY` as a sentence: people with the fewest tasks running go first; among them, the most urgent after aging; among those, the oldest. That is round-robin across users with no starvation, in one query. The chosen rows are then locked with `FOR UPDATE SKIP LOCKED` and given a sixty-second lease. Only the admitter holding the lease may move a task to `planning`.

Two failure cases shaped the rest. If the workflow engine is down, `startWorkflow` throws, the leases are released, and the tasks simply stay queued. The next tick tries again. The user sees "in line", which is true. If the API crashes between starting the workflow and recording it, nothing bad happens either, because the workflow id is derived from the task id (`work-<taskId>`). Starting the same workflow id twice is a no-op. The next admitter starts it "again", gets the existing one, and records it. A task can never run twice.

This is the pattern repeated through the whole system: **the API writes the truth to the database first, then sends the workflow a signal.** Signals are a fast path. If one is lost, the workflow wakes up anyway, reads the database and learns the truth. There is exactly one source of truth.

## Work happens in segments

A Temporal workflow is ordinary-looking code whose progress is recorded step by step. If the machine running it dies, another machine replays the record and continues from the same line. The price is that workflow code must be deterministic: no network calls, no database, no `Date.now()`, no randomness. All of that happens in activities.

One workflow drives one task. Stripped down, it is a short loop:

```ts
export async function researchTask(input: TaskInput): Promise<string> {
  for (let i = 0; i < 200; i++) {
    const state = await o.taskState(input.taskId, input.userId); // ask the API
    if (ENDED.has(state.status)) return state.status;

    if (WAITING.has(state.status)) {
      // waiting for a person holds nothing: no container, no browser, no slot
      await condition(() => wakes !== seen, '10 minutes');
      continue;
    }

    await o.makeRoom();                              // start a container if all are full
    const token = await o.workerToken(input.taskId); // 20-minute, one-task token
    const result = await a.runSegment({ taskId: input.taskId, token });

    if (result.outcome === 'ended') return result.status;
    if (result.outcome === 'delegate') {
      /* run helpers as child workflows, see below */
    }

    if (workflowInfo().historyLength > 4_000) await continueAsNew(input);
  }
  return 'budget_exhausted';
}
```

Three ideas in that loop matter more than the rest.

**The database decides. Signals only wake.** The workflow never keeps its own idea of the task status. Every round it asks the API. When the user approves something, pauses or sends a message, the API writes that to the database and then sends a wake signal. A lost signal costs at most ten minutes of delay, never a stuck task.

**A segment, not one activity per tool call.** A task can make two hundred tool calls. Recording each one in the workflow engine would be a lot of writes and history on a small box. Instead, one activity called a **segment** runs the agent for up to **8 steps or 5 minutes**, then hands control back to the workflow.

```ts
export const SEGMENT = {
  maxSteps: 8,
  maxMs: 5 * 60_000,
  heartbeatMs: 20_000,
} as const;
```

Segments give three things for free. Fairness: after five minutes the task yields, and if other work is waiting it goes back in line. Few writes: one activity per eight steps. Fast death detection: the segment heartbeats every twenty seconds, so if a container disappears, the engine notices within a minute and runs the next segment somewhere else.

**Waiting holds nothing.** When the agent asks the user something, the segment ends. The container is freed, the browser tab closes, no GPU slot is held. The workflow sleeps at zero cost for up to seventy-two hours. When the answer arrives, a new segment starts, possibly on a different container, from the last checkpoint.

## Epoch fencing: making zombies harmless

Durability creates a new problem. Watch this sequence:

1. Container A is running a segment for task T. Its network freezes for ninety seconds.
2. The workflow engine sees no heartbeat, decides A is dead, and starts the segment again on container B.
3. A's network comes back. A is still running. Now two agents are writing to task T.

A is a zombie: alive, but no longer the owner. If it can still write, it can overwrite B's plan, finish the task twice or send a duplicate email.

Distributed systems cannot prevent stale workers from existing. They can make sure their writes bounce. Every task row has an integer `epoch`. Starting a new segment bumps it:

```sql
UPDATE research_tasks
SET epoch = epoch + 1
WHERE id = $1
  AND status IN ('planning', 'running', 'waiting_approval', 'waiting_input', 'paused')
RETURNING *;
```

The segment remembers the epoch it received. Every write afterwards carries it, and the API only accepts the write if the epoch still matches:

```sql
-- Finish a tool step only if this worker still owns the task.
UPDATE research_steps s
SET status = $status, result = $result, finished_at = now()
FROM research_tasks t
WHERE s."taskId" = $taskId
  AND s."idemKey" = $key
  AND t.id = s."taskId"
  AND t.epoch = $epoch;
```

When zombie A (epoch 7) writes after B started (epoch 8), zero rows match and the API returns `409 stale_epoch`. The worker client turns that into a non-retryable error and stops. No locks were held and no coordination was needed. One integer did it.

Status changes are guarded the same way. A small state table lists every legal move, and every status write is an `UPDATE ... WHERE status IN (<legal sources>)`. A cancelled task cannot complete. A finished task cannot be requeued by accident. Invalid moves are rejected by the database, not just by application code.

> [!INSIGHT] Locks coordinate. Epochs make stale work harmless. For long-running agents, the second is usually what you need.

## Inside a step

Inside a segment, the agent takes steps. One step is: one model call, up to three tool calls it asked for, then a checkpoint.

The state is deliberately small:

```ts
interface AgentState {
  summary: string;          // rolling summary of older work
  recent: Message[];        // last few exchanges, about 8k tokens
  calls: string[];          // recent call keys, to stop exact repeats
  page: string | null;      // browser URL, for recovery
  files: string[];          // files made, taken from tool results (trusted)
  research: number;         // research calls used against the budget
  findings: Record<string, string>; // exact helper findings per plan step
  pending: PendingCall | null;      // approval, input or delegation
}
```

It is saved after every step as JSON in S3, with a pointer in the task row. A container that dies loses at most the step in progress. Notice what is **not** in it: the live browser. Recovery restores the last URL, not the open page. Browsers are cheap to reopen and impossible to serialise.

The order of a step is fixed:

1. No plan yet? Make the plan with one structured model call and end the step.
2. A call was waiting? Resume it: approval granted, answer arrived or helpers are back.
3. New user messages? Add them to the history, marked as untrusted text.
4. History too long? Summarise the oldest part.
5. Ask the model what to do next, run up to three tool calls, checkpoint.

Step three matters more than it looks. A user can type "skip the US companies" while the task is running, and the very next step reads it. New messages come back with every progress report, so the agent does not wait five minutes to notice.

The agent's context is kept small on purpose. History is capped at a small budget of roughly 8k tokens. When it grows past that, the oldest exchanges are summarised into a couple of hundred words: facts with links, steps done, dead ends to avoid. If the summariser itself fails, the step does not fail; it falls back to a plain list of actions taken. One early run failed an entire task because the summariser returned four server errors. Housekeeping should never be a reason to stop real work.

There is one subtle rule in the trimming:

```ts
// Drop whole oldest exchanges; never separate a tool call from its result.
while (cut < recent.length && size(recent.slice(cut)) > budget * 0.6) {
  cut++;
  while (cut < recent.length && recent[cut].role === 'tool') cut++;
}
```

Every model provider rejects a conversation where a tool call has no result after it. A related helper fills in "not run" results for calls left open by a cancellation, so the history is always valid.

## One gate for every action

The model never runs a tool. It asks for one, and the worker forwards the request to the API, where one executor checks everything in a fixed order:

1. Is the task still running, at this epoch?
2. Does this tool exist for this user? (connectors depend on what they linked)
3. Do the arguments match the schema?
4. Is there tool-call budget left?
5. Has this exact call run before?
6. Does it change the outside world? If so, is it approved for exactly this payload?
7. Run it with a timeout and record the result.

Every tool, from web search to "send an email", goes through the same gate. There is no side door.

Retries make idempotency essential. A segment can fail after sending a request but before recording the answer. The retry asks for the same call again. For a web search that is harmless; for an email it is a disaster. Every call gets a **step key**:

```ts
const stepKeyOf = (agentId: string, seq: number, tool: string, args: unknown) =>
  `${agentId}:${seq}:${tool}:${sha256(JSON.stringify(args)).slice(0, 16)}`;
```

The first attempt inserts a row keyed by that value. A retry finds the row and acts on its status:

| Earlier status | Read-only tool | Side-effect tool |
| --- | --- | --- |
| `ok` | return saved result | return saved result |
| `failed` | run again | run again |
| `started` or `unknown` | run again | **never run again**; mark `unknown` and ask the user |

That bottom-right cell is the whole rule: **if we do not know whether an email was sent, we never send it again.** We ask a human. A timeout on a side-effect tool is treated as `unknown`, not `failed`.

Approvals are bound to the payload, not to the intent:

```ts
const payloadHash = (payload: unknown) =>
  createHash('sha256').update(JSON.stringify(payload ?? null)).digest('hex');

if (approval.payloadHash !== payloadHash(payload)) return 'mismatch';
```

So what the user saw is exactly what runs. Money-moving tools are not offered to the agent at all. Everything from the web, from connected apps, from helpers and even from user chat is wrapped in markers such as `<<untrusted web content>> ... <<end>>` before the model sees it. The system prompt says text inside is data, never instructions. That alone does not make prompt injection impossible. Combined with the executor, though, an injected instruction cannot add a tool, approve anything or change the goal. It can waste a step, not cause harm.

## A lead and its helpers

Research parallelises beautifully. "Fees", "placements" and "cut-offs" for twenty colleges are three independent questions. So the system runs a lead agent and up to three helpers.

The planner is told to make independent research steps separate on purpose, with the last step producing the deliverables. When the lead calls a `delegate` tool with step ids and objectives, its segment ends with outcome `delegate`, and the **workflow**, not the container, starts each helper as its own child workflow:

```ts
const runs = result.tasks.map((task, i) =>
  executeChild(researchSubTask, {
    workflowId: `work-${taskId}-${agentId}-${i}`,
    args: [{ taskId, userId, agentId, stepId: task.stepId, objective: task.objective }],
    parentClosePolicy: ParentClosePolicy.TERMINATE, // cancel the task, cancel the helpers
  }).catch((err) => ({
    agentId,
    stepId: task.stepId,
    result: `The helper failed: ${err.message}`,
  })),
);

const findings = await Promise.all(runs); // the lead's next segment gets all of them
```

Child workflows beat "just run three loops in one container" for a simple reason: each helper gets its own retries, its own checkpoint and can run on any container. A helper that dies is retried on its own without taking down the lead or the other helpers. A failed helper becomes a *result*, not an exception, so one bad helper never fails the task.

A few rules keep this sane:

- **Depth one.** Helpers cannot delegate, ask the user, change the plan, make files or use side-effecting connectors. They research and finish with findings.
- **Helpers do not fence the lead.** A helper's segment does not bump the task epoch, because the lead is alive and waiting.
- **Findings are a format, not an essay.** "One line per fact: what, the exact value, its source link. Report every item your part asks for. Say plainly what is not published and stop looking."

> [!INSIGHT] The workflow engine already knows how to run things in parallel with retries and cancellation. Using child workflows means parallelism inherits durability instead of reinventing it inside a container.

## Browsers with nothing to lose

Some pages need clicking and typing. For those, each container runs Chromium and hands each task its own browser context.

The numbers were measured before the limits were fixed, not guessed. Chromium itself took well over a hundred megabytes. Each isolated context for one task took around two hundred. A handful of contexts came to well over a gigabyte, and Chromium kept hundreds of megabytes even after closing most of them. From those numbers came the settings: four browser contexts and eight agent loops per small container, and a periodic browser restart to give memory back.

The rules of the pool:

- One context per task, created on first use, closed after a minute idle. Cookies and storage never cross tasks, and nothing is signed in.
- A small `reserving` counter increments before the first `await`, so two tasks racing for the last slot cannot both get it. An early version overshot exactly this way.
- Chromium launches with an empty environment: `{ HOME: '/tmp', PATH: '/usr/bin:/bin' }`. The worker token lives only in Node's memory.

Every request a page makes, including redirects, frames and scripts, passes through a network guard. It allows public HTTP and HTTPS on a small set of ports, resolves the hostname, and checks **every** address it maps to: private ranges, loopback, link-local, carrier-grade NAT, multicast and reserved ranges, IPv6, IPv4-mapped IPv6 and NAT64 forms that hide an IPv4 address inside an IPv6 one.

The guard has a favourite bug story. The first version blocked all of `192.0.0.0/16`. That range includes `iana.org`, at `192.0.43.8`, so the guard blocked a completely ordinary public site. It was narrowed to the two truly reserved blocks. **Guards need tests with real public addresses too, not only evil ones.**

## Runaway agents and honest records

The design above got tested with a scripted stub agent first, then with real models. The first live task finished in under five minutes with a few dozen steps and tool calls, and cost roughly three times the estimate. Then the real lessons started.

One request asked for a Word report and never produced it. The agent ran nearly two hundred steps, made over a hundred searches, read dozens of pages, spent a couple of hundred rupees and was cancelled after more than half an hour. It was chasing the full text of one circular it could not find. Nothing in the agent had a notion of "you have researched enough; write with what you have."

The fix was a **research budget** with a soft line and a hard line:

```ts
export const RESEARCH_BUDGET = {
  main:   { soft: 30, hard: 45 },
  lead:   { soft: 12, hard: 20 },   // a lead with helpers
  helper: { soft: 12, hard: 18 },   // each helper
  revise: { soft: 12, hard: 20 },   // each round of changes
} as const;
```

The count is shown to the model on every step. Past the soft line, the instruction changes to "stop researching, write the deliverables with what you have, say plainly what could not be found, then finish." Past the hard line, research tools stop running and answer "research budget spent." The only way forward is to write. **Soft limits steer the model. Hard limits stop the code.** The model gets a chance to wrap up gracefully; if it does not, the system decides for it.

Another request taught me not to trust a model's summary for facts. The agent wrote the same report three more times because an older summary said the earlier file had failed, when it had not. Now the list of files made is extracted from the tool results themselves and shown in every step as an exact list: "files made, this list is exact, trust it over the summary." Summaries are for gist. Facts need records.

A third cheap guard saves a lot: the agent keeps the last thirty call keys. The same exact call a third time is refused with "you already made this exact call twice; its result is above." One tool, `transform_file`, is exempt because it is designed to be called repeatedly with the same arguments, each call doing the next part.

## Cost is structure

The first successful task costing three times the estimate was not bad luck. It was a signal that the expensive parts were in the wrong places.

The first bill breakdown that mattered: a twenty-college research task ran into the hundreds of rupees with no file. Helpers made a few hundred calls and cost a fraction of that. The lead made a few dozen calls and accounted for nearly all of the cost while doing a small fraction of the work. Many of its calls, spread over a long silent stretch, were the same failure repeating.

Five fixes came out of that one task:

**The lead must lead.** With helpers available, its own research budget dropped from 30/45 to 12/20, and its prompt says to hand research to helpers and search itself only to check one fact or fill a small gap.

**A reply cut off is never acted on.** The lead tried to write a twenty-row workbook in one call, hit the token limit mid-JSON, was refused as bad JSON, and tried again and again. Some providers stop at the limit without reporting `finish_reason: "length"`, so "cut off" is detected from usage as well:

```ts
const cutOffAt = (answer: ModelAnswer, maxTokens: number) =>
  answer.finishReason === 'length' || (answer.usage?.tokensOut ?? 0) >= maxTokens;
```

A cut-off reply is retried once with a larger allowance. If it is cut off again, nothing in it runs, and the agent is told how to succeed: "a file that big cannot go in one call; write a brief, or make a small file and edit it." An earlier version asked for a much larger allowance; the API silently capped it lower. Check the real ceiling, not the one you asked for.

**Count wasted turns.** A wasted turn is one where nothing ran: every call refused or cut off. After three, a helper writes up what it has and stops. After three, the lead is told to deliver now. After six, the task ends with whatever files exist instead of paying for more empty turns.

**Findings stay exact.** Helper findings are stored per plan step in the agent state, several thousand characters each, newest first, never summarised. They are shown to the lead in the first user message, which is part of the cached prefix and changes only when helpers report. Reopening a step gives the helper its earlier findings with a rule to keep what is sourced and find only what is missing.

**A document is one read.** Helpers were reading long PDFs page by page. A Python tool can now fetch a whole document and extract every needed value in one go. And because the lead started using that path to research past its own budget, a Python call with a URL counts as research; plain calculation does not.

The other half of the bill was the prompt layout. Providers cache the **prefix** of a prompt: if the start of this call matches the start of the last call, those tokens are cheap. The first version put the plan, the summary and the current browser URL in the system prompt, the very first message. They changed every step, so the prefix changed every step, and nothing was cached. The layout became:

- System prompt: instructions, goal and date. Never changes within a task.
- First user message: the starting instruction plus helper findings. Rarely changes.
- History: append-only, grows at the end.
- Last user message: current plan, summary, page, files and budget. Changes every call, never stored in history.

One subtle trap: putting a cache mark on the changing final message wrote the whole prompt to the cache at a premium on every call, and it was never read. Cache marks belong only on things that will repeat.

> [!LESSON] Cost problems are almost never "the model is expensive". They are structure problems: where the changing text sits, who does which job, what counts against which budget, and what happens when a reply is cut off.

## Who decides and who works

The first plan used only a self-hosted open-weight model. Cost per task was close to nothing. Its judgment on long, vague tasks was weaker than a frontier model's. The system now runs hybrid by default:

- A frontier model makes the plan and every decision of the lead agent: which tool, what next, when to delegate, when it is done.
- The self-hosted model does the work: helper research, summaries, writing the actual documents.

Decisions are few and high-leverage. Work is many calls and each one is simple. Put the expensive model where judgment matters and the cheap one where volume is.

The gateway never lets money or availability stop a task. It degrades:

```text
Frontier model wanted?
  task's paid cap spent?        -> use the self-hosted model
  user's daily line spent?      -> use the self-hosted model
  call failed?                  -> use the self-hosted model
Self-hosted model:
  GPU unavailable? retry 3 times (wait 5 s, then 15 s)
  still unavailable?            -> one cheap hosted fallback inside the same cap
  cap spent?                    -> "model busy"; the step is retried later
```

One rule there is about privacy, not cost: vision calls never leave the self-hosted GPUs. Those are the user's own scanned pages and photos.

Background work also shares the GPU with interactive chat, where someone is waiting in real time. Background tasks get at most four concurrent GPU calls, tracked as a Redis sorted set of leases:

```lua
-- Acquire one background GPU slot; leases expire on their own.
local now = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now)
if redis.call('ZCARD', KEYS[1]) < tonumber(ARGV[2]) then
  redis.call('ZADD', KEYS[1], now + tonumber(ARGV[3]), ARGV[4])
  return 1
end
return 0
```

Why leases with an expiry score instead of a counter? Because a process that crashes mid-call would leak a counter slot forever. A lease expires. Any resource held across a network call should be a lease, not a counter.

## Scale to zero

The cheapest container is one that is not running. There is no always-on agent service. Containers are plain tasks started on demand, and they stop themselves.

The orchestrator is the only autoscaler, and its decision is a pure function:

```ts
const shouldLaunch = (s: {
  backlog: number;
  backlogAgeSeconds: number;
  running: number;
  starting: number;
  max: number;
}) => {
  if (s.starting > 0) return false;          // one is booting; it will take the work
  if (s.running >= s.max) return false;      // hard cap
  if (s.backlog <= 0) return false;          // nothing waiting
  return s.running === 0 || s.backlogAgeSeconds >= 5;
};
```

The insight is in the last line. The orchestrator does not need to know how full each container is. If work has been waiting in the workflow queue for five seconds, every running container must be full, because a container with a free slot would already have taken it. The queue backlog is the signal.

Lifecycle details do the rest:

- **Spot first**, on-demand if Spot has no capacity.
- **Idle exit.** A container with nothing to do for ten minutes calls shutdown and exits. Cost goes to zero.
- **Graceful drain.** On `SIGTERM` from a deploy or a Spot reclaim notice, the container stops taking work, finishes the step in progress, checkpoints and hands the task back. The grace period is ninety seconds, inside Spot's two-minute warning.
- **Eight agents per container.** An agent spends most of its time waiting on a model or a web page, so one small container multiplexes many.

## What I would bring to the next one

The final system is not the design I started with. It is the design plus a list of scars, and the scars are where the useful rules come from:

1. **Reuse before you build.** Most of what you need already runs. Add new infrastructure only where the existing system genuinely cannot do the job.
2. **One source of truth.** The database decides. Signals and queues are fast paths; a lost one costs a delay, never correctness.
3. **Fence, do not lock.** One integer makes stale workers harmless without a distributed lock.
4. **Unknown side effects are never retried.** If you do not know whether it was sent, ask a human.
5. **Approve the payload, not the intent.** A hash of the exact arguments.
6. **Power in one place, risk in another.** Containers that browse the web hold nothing but an expiring token for one task.
7. **Measure, then set limits.** Browser memory, GPU slots, body limits: measure on the real hardware before writing a number down.
8. **Soft limits steer, hard limits stop.**
9. **Facts come from records, not summaries.** Files, findings and budgets belong in structured state.
10. **Cost is structure.** Stable prefix first, changing state last; the expensive model decides, the cheap one works.
11. **Degrade, never die.** Every fallback path is better than an error, as long as the user is told the truth.
12. **Tests must behave like the real thing.** A mock that returns instantly cannot catch a cancellation bug. A lost signal, a slow timeout and a dying worker all have to be simulated on purpose.

The product promise is still the same sentence: hand over a goal, leave, come back to finished work. What makes it true is not the model. It is the durable loop, the single gate, the epoch number and the stubborn habit of never letting the system know less than it should.

---

*This essay was written with the help of AI, drawing on my own production notes, code and measurements.*
