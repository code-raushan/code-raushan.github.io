---
title: "The only queue is Postgres: rebuilding video transcoding from the ground up"
description: "How I replaced a per-minute streaming vendor with a self-hosted pipeline on Spot, FFmpeg and a single Postgres table, and what production taught me about video, queues and cost."
pubDate: 2026-11-15
category: "Infrastructure"
tags: ["Video", "FFmpeg", "PostgreSQL", "AWS", "Cost"]
featured: true
---

A streaming bill is a strange kind of bill. It does not grow with the number of people watching. It grows with the size of your catalogue, quietly, every month.

Ours had grown enough to ask an uncomfortable question: what are we actually paying for?

The answer took an afternoon of matching the vendor account against our own database. The account held nearly 9,000 videos. Only about 2,000 of them were referenced by the platform. Roughly 4,500 were abandoned uploads, files that were reserved and never finished. Another 2,300 or so were fully encoded, playable and referenced by nothing at all: roughly 2.5 terabytes and nearly 2,000 hours of old content that had outlived the product that made it. Overall, about 80 percent of the account was orphaned and still being billed. The platform itself needed around 1,600 hours of video.

We could have deleted the orphans and kept paying per minute for the rest. That would have been reasonable. But the pricing model was tied to the catalogue, the platform was moving toward live classes and short-form video, and every new academy meant more hours to host. I had the same thought I keep having at work: we already run the database, the object storage and the compute. What would it take to own this?

This is the story of that pipeline: three runtimes, one Postgres table as the queue, and a set of production lessons that were mostly about the parts I did not think would break.

## What the pipeline had to do

Before choosing anything, I wrote down what the system had to guarantee. Every design decision later traced back to one of these:

- **Direct uploads.** A lecture can be a multi-gigabyte file. It should go from the browser straight to object storage, never through the API server.
- **A durable state machine.** Every video is a row with a legal lifecycle: `uploading`, `uploaded`, `processing`, `ready`, `failed`, `cancelled`.
- **No idle compute.** The workload is bursty. A catalogue migration uploads hundreds of videos in a few days; a normal week is quiet. The default cost when nothing is processing should be zero.
- **One decode, every rendition.** Encoding three or four quality levels should not decode the source three or four times.
- **Encrypted playback.** Segments are encrypted at rest, keys are wrapped in a key management service, and a viewer gets a key only after the platform verifies they are enrolled.
- **One source of truth.** The video's status, stage, progress, attempts and lease all live in one row. No second system to keep in sync.

<figure class="diagram">
  <div class="diagram-canvas">
    <svg viewBox="0 0 1000 600" role="img" aria-label="Architecture of the self-hosted video pipeline showing a control plane with dashboard, API, Postgres and raw storage; an orchestration layer with a one-minute cron, a Lambda orchestrator and a Spot worker pool; and a data plane where workers transcode and upload to R2, which streams to a player that fetches keys through a playback gate.">
      <title>Self-hosted video transcoding architecture</title>
      <defs>
        <marker id="arr" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" class="dg-arrow" />
        </marker>
        <marker id="arrA" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" class="dg-dot" />
        </marker>
      </defs>
      <!-- Lanes -->
      <rect x="10" y="10" width="980" height="150" rx="14" class="dg-lane" />
      <rect x="10" y="180" width="980" height="125" rx="14" class="dg-lane" />
      <rect x="10" y="325" width="980" height="265" rx="14" class="dg-lane" />
      <text x="26" y="32" class="dg-mono">01 / CONTROL PLANE</text>
      <text x="26" y="203" class="dg-mono">02 / SCHEDULING, SCALE UP ONLY</text>
      <text x="26" y="348" class="dg-mono">03 / DATA PLANE</text>
      <!-- Control plane boxes -->
      <rect x="30" y="46" width="170" height="92" rx="12" class="dg-box" />
      <text x="48" y="74" class="dg-title">Dashboard</text>
      <text x="48" y="94" class="dg-sub">presigned upload</text>
      <text x="48" y="112" class="dg-sub">status polling</text>
      <rect x="270" y="46" width="200" height="92" rx="12" class="dg-box" />
      <text x="288" y="74" class="dg-title">Video API</text>
      <text x="288" y="94" class="dg-sub">auth, state machine</text>
      <text x="288" y="112" class="dg-sub">playback tokens</text>
      <rect x="540" y="38" width="200" height="108" rx="12" class="dg-box-accent" />
      <text x="558" y="66" class="dg-title">PostgreSQL</text>
      <text x="558" y="86" class="dg-sub">videos · video_keys · video_jobs</text>
      <text x="558" y="108" class="dg-mono-accent">FOR UPDATE SKIP LOCKED</text>
      <text x="558" y="128" class="dg-sub">one row is the whole state</text>
      <rect x="800" y="46" width="170" height="92" rx="12" class="dg-box" />
      <text x="818" y="74" class="dg-title">Raw storage</text>
      <text x="818" y="94" class="dg-sub">original uploads</text>
      <text x="818" y="112" class="dg-sub">private S3 bucket</text>
      <!-- Control arrows -->
      <path d="M200 92 H262" class="dg-line" marker-end="url(#arr)" />
      <text x="210" y="84" class="dg-mono">presign</text>
      <path d="M470 82 H532" class="dg-line" marker-end="url(#arr)" />
      <text x="478" y="74" class="dg-mono">state</text>
      <path d="M220 46 V24 H890 V46" class="dg-line dg-dash" marker-end="url(#arr)" />
      <text x="505" y="18" class="dg-mono">direct upload: browser to bucket with a presigned POST</text>
      <!-- Orchestration boxes -->
      <rect x="270" y="212" width="180" height="76" rx="12" class="dg-box" />
      <text x="288" y="240" class="dg-title-sm">Cron, every minute</text>
      <text x="288" y="259" class="dg-sub">EventBridge rule</text>
      <text x="288" y="275" class="dg-mono">stateless</text>
      <rect x="540" y="206" width="200" height="88" rx="12" class="dg-box" />
      <text x="558" y="234" class="dg-title-sm">Orchestrator</text>
      <text x="558" y="253" class="dg-sub">reap stale jobs</text>
      <text x="558" y="269" class="dg-sub">plan fleet from queue</text>
      <text x="558" y="285" class="dg-mono">Lambda, scale up only</text>
      <rect x="800" y="206" width="170" height="88" rx="12" class="dg-box" />
      <text x="818" y="234" class="dg-title-sm">Spot workers</text>
      <text x="818" y="253" class="dg-sub">Graviton, 0 to N</text>
      <text x="818" y="269" class="dg-sub">self-terminate idle</text>
      <text x="818" y="285" class="dg-mono">CreateFleet, all AZs</text>
      <!-- Orchestration arrows -->
      <path d="M450 250 H532" class="dg-line" marker-end="url(#arr)" />
      <path d="M640 146 V198" class="dg-line dg-dash" marker-end="url(#arr)" />
      <text x="650" y="172" class="dg-mono">queue counts + reap SQL</text>
      <path d="M740 250 H792" class="dg-line-accent" marker-end="url(#arrA)" />
      <text x="743" y="242" class="dg-mono">launch</text>
      <!-- Data plane: worker -->
      <rect x="30" y="366" width="440" height="204" rx="14" class="dg-box" />
      <text x="48" y="396" class="dg-title">Transcode worker</text>
      <text x="48" y="414" class="dg-sub">one claimed video, one temp directory, removed in finally</text>
      <rect x="48" y="434" width="68" height="44" rx="8" class="dg-box-soft" />
      <text x="82" y="461" text-anchor="middle" class="dg-mono-accent">claim</text>
      <rect x="130" y="434" width="68" height="44" rx="8" class="dg-box-soft" />
      <text x="164" y="461" text-anchor="middle" class="dg-mono-accent">probe</text>
      <rect x="212" y="434" width="86" height="44" rx="8" class="dg-box-soft" />
      <text x="255" y="461" text-anchor="middle" class="dg-mono-accent">transcode</text>
      <rect x="312" y="434" width="72" height="44" rx="8" class="dg-box-soft" />
      <text x="348" y="461" text-anchor="middle" class="dg-mono-accent">package</text>
      <rect x="398" y="434" width="56" height="44" rx="8" class="dg-box-soft" />
      <text x="426" y="461" text-anchor="middle" class="dg-mono-accent">upload</text>
      <path d="M116 456 H126" class="dg-line" marker-end="url(#arr)" />
      <path d="M198 456 H208" class="dg-line" marker-end="url(#arr)" />
      <path d="M298 456 H308" class="dg-line" marker-end="url(#arr)" />
      <path d="M384 456 H394" class="dg-line" marker-end="url(#arr)" />
      <text x="48" y="510" class="dg-sub">heartbeat every 30 s · claim guarded by (locked_by, status)</text>
      <text x="48" y="530" class="dg-sub">ffmpeg ladder + thumbnails + AES-128 HLS + upload</text>
      <text x="48" y="550" class="dg-mono">lost heartbeat → abort ffmpeg → stop</text>
      <!-- Claim path from Postgres to worker -->
      <path d="M566 146 V318 H250 V358" class="dg-line dg-dash" marker-end="url(#arr)" />
      <text x="330" y="313" class="dg-mono">SKIP LOCKED claim · heartbeat · ready</text>
      <!-- R2, player, gate -->
      <rect x="510" y="358" width="210" height="82" rx="12" class="dg-box-accent" />
      <text x="528" y="386" class="dg-title-sm">R2 + CDN</text>
      <text x="528" y="405" class="dg-sub">encrypted HLS tree</text>
      <text x="528" y="423" class="dg-mono-accent">public, useless without key</text>
      <rect x="510" y="474" width="210" height="80" rx="12" class="dg-box" />
      <text x="528" y="502" class="dg-title-sm">Player (HLS)</text>
      <text x="528" y="521" class="dg-sub">streams ciphertext, asks gate</text>
      <text x="528" y="539" class="dg-sub">for the key, decrypts in memory</text>
      <rect x="780" y="382" width="190" height="104" rx="12" class="dg-box-warm" />
      <text x="798" y="410" class="dg-title-sm">Playback gate</text>
      <text x="798" y="429" class="dg-sub">enrollment check</text>
      <text x="798" y="447" class="dg-sub">short-lived playback token</text>
      <text x="798" y="467" class="dg-mono-accent">key wrapped by KMS at rest</text>
      <path d="M470 410 H502" class="dg-line-accent" marker-end="url(#arrA)" />
      <text x="474" y="402" class="dg-mono">upload</text>
      <path d="M615 440 V466" class="dg-line" marker-end="url(#arr)" />
      <text x="625" y="458" class="dg-mono">segments</text>
      <path d="M720 520 H750 V466 H772" class="dg-line" marker-end="url(#arr)" />
      <text x="724" y="538" class="dg-mono">token</text>
      <path d="M780 430 H756 V500 H728" class="dg-line-accent dg-dash" marker-end="url(#arrA)" />
      <text x="724" y="420" class="dg-mono-accent">key</text>
    </svg>
  </div>
  <figcaption><b>Figure 1.</b> Three runtimes, one source of truth. The API owns state and authorization, the orchestrator owns timing and capacity, and workers own the heavy CPU work. Postgres sits in the middle of all three.</figcaption>
</figure>

## Postgres is the queue

The obvious choice for the queue is a managed message broker or SQS. I did not use one. The job is not "deliver a message to a consumer". The job is "hand this row to exactly one worker, keep a lease while it works, take it back if the worker dies, and never let two workers own it at once".

Postgres already gives us all of that with `FOR UPDATE SKIP LOCKED`, partial indexes and a clock. A queue table that lives next to the data also means we never have to reconcile two systems that each hold half the truth.

The claim is one statement:

```sql
-- Claim exactly one waiting video. The inner SELECT locks the row for this
-- transaction; a second worker skips locked rows and takes the next one.
UPDATE videos
SET status       = 'processing',
    stage        = 'transcoding',
    locked_by    = $worker_id,
    locked_at    = now(),
    heartbeat_at = now(),
    attempts     = attempts + 1,
    updated_at   = now()
WHERE id = (
  SELECT id
  FROM videos
  WHERE status = 'uploaded'
  ORDER BY created_at
  FOR UPDATE SKIP LOCKED
  LIMIT 1
)
RETURNING *;
```

Two partial indexes keep the scans tiny. The claim path only looks at `uploaded` rows, and the reaper only looks at `processing` rows, so neither index grows with the finished catalogue:

```sql
CREATE INDEX idx_videos_uploaded
  ON videos (created_at) WHERE status = 'uploaded';

CREATE INDEX idx_videos_processing
  ON videos (heartbeat_at) WHERE status = 'processing';
```

The lease is a pair of timestamps: `heartbeat_at` for liveness and `locked_at` for an absolute ceiling. A worker touches its heartbeat every 30 seconds with the stage and progress. If a row has not moved for 10 minutes, or has been processing for more than six hours, the reaper takes it back:

```sql
UPDATE videos
SET status = CASE WHEN attempts >= max_attempts THEN 'failed' ELSE 'uploaded' END,
    stage = NULL, locked_by = NULL, locked_at = NULL, heartbeat_at = NULL,
    error = CASE WHEN attempts >= max_attempts THEN 'max attempts exceeded' ELSE error END,
    updated_at = now()
WHERE status = 'processing'
  AND (heartbeat_at < now() - interval '10 minutes'
       OR locked_at < now() - interval '6 hours');
```

The part that matters more than any of this SQL is a rule on every worker write:

```sql
UPDATE videos
SET heartbeat_at = now(), stage = $stage, progress = $progress
WHERE id = $video_id AND locked_by = $worker_id AND status = 'processing';
```

If that update affects zero rows, the worker no longer owns the job. Maybe the reaper requeued it and another worker picked it up. Maybe the lecture was cancelled. Either way, the worker should stop immediately, not finish and write over someone else's work.

We wired that to an `AbortController`. The heartbeat class fires `onLost` once when ownership disappears, and the FFmpeg child process is killed with `SIGKILL` through the abort signal. A network blip that makes the heartbeat query throw is treated as transient, not as lost ownership. Only a successful query that matches zero rows counts.

> [!INSIGHT] Locks are not for keeping workers honest, they are for making stale workers harmless. The lease can expire while a zombie is still running. Every write it attempts afterwards has to bounce.

That one pattern, guarded updates plus abort, saved us more debugging time than any retry policy.

## The scheduler that disappears when work does

The pipeline runs on EC2 Spot with Graviton instances. The worker AMI has FFmpeg, Shaka Packager and a small Node process. A worker boots, claims a job, does it, claims the next one, and after ten minutes with nothing to do, calls it a day and shuts itself down.

That means there is no downscaler and no warm fleet to babysit. There is only a scale-up controller. It is a Lambda that runs every minute and does two things: reap stale rows, then decide how many workers to launch.

The decision is a pure function:

```ts
const plan = (queued: number, inProgress: number, running: number, maxWorkers: number) => {
  const spare = Math.max(0, running - inProgress);
  const need = Math.ceil(queued / DIVISOR);
  const toLaunch = Math.max(0, Math.min(need - spare, Math.max(0, maxWorkers - running)));
  return { spare, need, toLaunch };
};
```

The subtle part is what goes into `running`. I count instances from EC2, filtering by a `role` tag and both `pending` and `running` states. Booting instances must count, or the next cron tick sees "nothing is running" and launches the whole fleet again. A self-reported table would go stale the moment Spot reclaims an instance.

The subtle part in the other direction is what does **not** go into `need`. `inProgress` is subtracted from `running` to find spare capacity, but it is not added to the backlog. A video in `processing` already has a worker. Counting it as demand and then subtracting all running workers double-counts and over-launches whenever a busy worker is briefly invisible: still booting, role tag not yet visible, or reclaimed before the reaper ran. Provisioning from the queue alone is immune in both directions.

For Spot capacity, the Lambda calls `CreateFleet` in instant mode. Each instance type gets its own attempt, across every availability zone, from the largest preferred size down to the smallest. `c7g.4xlarge` is tried first across all subnets. Only the shortfall it cannot fill spills to `c7g.2xlarge`, then `c7g.xlarge`. A tier returns instantly with the instances it actually launched; empty pools come back as per-pool errors rather than a thrown exception. No guessing from price history. EC2 tells us what it has right now.

I later added a second, smaller worker pool for background artifacts like captions and downloadable MP4s. Same accounting, separate instance ladder, separate role tag. Primary transcodes always get first claim on capacity, so a long transcript job never delays playback.

## One decode, many rungs

Encoding is where the money and the time go. Three things made the biggest difference.

**Decode the source once.** One FFmpeg process takes the input, splits the decoded frames with `split=N`, then sends each branch through its own scale and encoder:

```bash
ffmpeg -i input.mp4 -filter_complex \
"[0:v]split=3[s0][s1][s2];\
 [s0]scale=-2:1080:flags=lanczos[v0];\
 [s1]scale=-2:720:flags=lanczos[v1];\
 [s2]scale=-2:480:flags=lanczos[v2]" \
  -map "[v0]" -c:v libx264 -crf 23 -maxrate 5350k -bufsize 7500k \
    -force_key_frames "expr:gte(t,n_forced*4)" -an v_1080.mp4 \
  -map "[v1]" -c:v libx264 -crf 23 -maxrate 3210k -bufsize 4500k \
    -force_key_frames "expr:gte(t,n_forced*4)" -an v_720.mp4 \
  -map "[v2]" -c:v libx264 -crf 23 -maxrate 1500k -bufsize 2100k \
    -force_key_frames "expr:gte(t,n_forced*4)" -an v_480.mp4 \
  -map 0:a:0 -c:a aac -b:a 128k -ac 2 -vn audio.mp4
```

That is trimmed for readability (the real command adds preset, profile, pixel format, duration bounds and faststart), but the shape is the point. Spawning one FFmpeg per rung decoded the source three times and wasted most of a four-vCPU worker.

**Align keyframes by time, not by frame count.** The `-force_key_frames "expr:gte(t,n_forced*4)"` expression forces an IDR frame at the same timestamp in every rung. A frame-count option like `-g 120` drifts when sources have different frame rates, and ABR switching between rungs that do not share keyframe boundaries produces visible tears. Four seconds is our segment length, so every segment boundary is also a clean switch point.

**Pick a ladder from the source, not from a template.** Landscape gets 1080p, 720p and 480p. Portrait gets 1080x1920, 720x1280 and 540x960. Before encoding, the worker probes width, height, rotation, duration, audio presence, frame rate and bitrate. Rungs that would upscale the source are dropped. Then each rung's bitrate is capped to the probed source bitrate, with a floor at a fraction of the nominal target so a screencast does not get encoded into mush. An earlier rung table included 240p and 360p; I removed them. On modern connections they added storage and egress almost nobody chose.

Two production surprises came out of the probe step.

A slide deck recorded at a fraction of a frame per second looks static, but it is a perfectly valid H.264 stream. Passed through a four-second segmenter, it gets roughly one frame per segment. Playback engines that expect a moving video timeline fail with a media error, and the player just says "playback failed". The fix is to detect near-static sources, anything below 10 fps or with an unreadable rate, and force constant frame rate at 24 only for those sources. Normal video keeps its original timeline and the command stays byte-for-byte unchanged. There was a trap inside the fix too: we also had to disable the source-bitrate cap for those files. A static recording probes at only a few kilobits per second, and capping the high-definition rung to that starved the encoder into a flat gray rectangle.

Near-static sources also needed one more detail: do not put an `fps` filter before the `split`. Feeding a variable-rate static source through a pre-split rate filter made the encoder emit uninitialised gray frames and stall. A per-output `-r 24` after the split duplicates frames for each branch without buffering the shared decoder.

## The one secret in the system

The encrypted video can live in a public bucket. That sounds wrong for about three seconds, then makes complete sense: the 16-byte AES-128 key is the only thing that makes the ciphertext useful. Access control belongs on the key, not on the segments.

Every video gets its own random key and key id. The worker packages the rungs into an encrypted HLS tree, wraps the key with AWS KMS, stores the wrapped key in `video_keys`, and uploads the segments. The raw key never sits in the database in plaintext.

Playback is a short chain:

1. The platform checks that the viewer is enrolled in the course.
2. It mints a five-minute HS256 token bound to that video and viewer, and returns it to the player.
3. The player fetches the HLS manifest and segments from the CDN. They are encrypted.
4. The player requests the key from the key endpoint with the token. The endpoint verifies the token, unwraps the content key, and returns it in the format the player expects.
5. The browser decrypts in memory and plays.

The worker bakes a placeholder key URI into the manifest. The API rewrites that placeholder on every manifest request to the current public API base. That small detail saved a re-transcode when the API moved from a development tunnel to its production domain: the manifest points at the right key host without touching the stored files.

> "The encrypted video sits in public storage with no signed URLs. The ciphertext is worthless without the 16-byte key. The key is the only gate, and a short-lived token is what unlocks it."

I want to be honest about the guarantee. AES-128 with a clear key is deterrence, not strong DRM. A determined viewer with developer tools can still capture a key and download a stream. What it does stop is casual link sharing and direct hotlinking, and it means the default path is correct for a paid course. The first version of the packager used the `cbcs` encryption scheme in fragmented MP4, with one segment set serving both HLS and DASH manifests. `cbcs` is the scheme FairPlay, Widevine and PlayReady all accept, so moving to real device-bound DRM later is a licensing server and a packaging flag change on the same segments, not a re-encode. Today the worker produces a plain AES-128 HLS tree, which plays everywhere without a DRM stack and kept the player simple. The slide from clear-key to hardware DRM is open whenever the catalogue needs it.

## Decoupling the slow parts

The first version of the pipeline did everything before marking a video ready: encode, generate thumbnails, transcribe captions with whisper, build a downloadable MP4, upload everything. That made the time to "watchable" equal to the slowest thing in the list. Caption transcription on an hour-long lecture can take several minutes.

So the primary path became playback only. It runs until the HLS tree and poster are in R2, then flips the video to `ready` and seeds the background work **in the same transaction**:

```sql
-- Inside one transaction, after the upload finishes:
UPDATE videos
SET status = 'ready', stage = NULL, progress = 100,
    output_bytes = $output_bytes, duration_seconds = $duration_seconds,
    captions_status = 'pending', mp4_status = 'pending',
    ready_at = now(), updated_at = now()
WHERE id = $video_id AND locked_by = $worker_id AND status = 'processing';

INSERT INTO video_jobs (id, video_id, tenant_id, kind, status, created_at, updated_at)
VALUES ($job_id, $video_id, $tenant_id, 'CAPTIONS', 'queued', now(), now());
```

Doing both atomically means we can never flip a video to ready without queueing its follow-up work, and we can never queue work for a row we no longer own. If the guarded update returns zero rows, the transaction commits nothing.

`video_jobs` is another Postgres queue with the same claim and heartbeat rules. Jobs of cancelled parent videos are invisible to claims and get retired before the orchestrator counts backlog. The job heartbeat also returns zero rows when the parent video is cancelled, which aborts a running transcription immediately instead of uploading subtitles for a lecture that no longer exists. A separate smaller Spot pool drains these jobs, so captions never compete with a fresh upload for a big transcode instance.

## What broke in production

The architecture above is the version that works. The path there was mostly a series of small, specific failures, and those are the parts worth handing over.

### The rollback that did nothing

A bad worker build reached production. The obvious rollback was to point the launch template's default version at the previous good AMI. The command succeeded. Nothing changed. Workers kept launching the broken build.

The orchestrator was launching with the launch template version set to `$Latest`, not `$Default`. Moving the default version does not move `$Latest`. The actual rollback is to create a new launch template version from the good AMI, which becomes the new latest. That fix took thirty-five minutes of outage to discover, and now it is the first line in the runbook.

### The zero-byte deploy

A worker AMI baked with `create-image --no-reboot` launched cleanly and then sat idle, never claiming a job. The build artifact was present. The directory listing looked right. The files were zero bytes.

`--no-reboot` snapshots the block device without rebooting, and ext4 can hold freshly written pages in its cache for a while. The snapshot captured inodes with no data behind them. The fix is boring and non-negotiable: run `sync` after deploying files and before imaging, and verify that no file in the build directory is zero bytes. Even then, a build being present is not the test. The test is a real worker in the production network claiming a job. A smoke test in a developer account cannot see a cross-network database route that the production subnet needs.

### The key that arrived as HTML

During development the API was exposed through a tunnel. The player fetched the key endpoint and got a 200 response. It was not key bytes. It was the tunnel's browser warning page, served with an HTML content type, because the request did not include a special header that native media elements cannot send. The player reported a decode error, which is exactly what you would expect from trying to decrypt a video with an HTML document.

The lesson was not "fix the tunnel". It was that key delivery is part of the player contract, not just an API endpoint. A key URL that sometimes returns an interstitial is a broken stream, and the failure looks like corruption rather than authorization.

### The important rule underneath

Every one of these was a case where something looked done from the outside: a rollback command exited zero, a build directory was non-empty, a key request returned 200. None of the checks verified the property we actually cared about.

> [!LESSON] A rollback is not a configuration change you believe in. It is a path you have executed. A deployment is not a directory listing. It is a worker that claimed a real job and finished it.

## What it cost, and what comes next

The new pipeline serves the platform's catalogue of roughly 1,600 hours from object storage and a CDN. Compute is Spot, scales from zero, and stops paying the moment the queue is empty. The per-minute vendor bill is gone. What replaced it is legible: storage for the encrypted outputs, CDN egress, and the seconds of compute each video actually needs.

If I were starting this again tomorrow, I would keep the same shape and change a few details:

- **Keep Postgres as the queue until it hurts.** For batch work at this size, one database with row locks beats operating a broker. Revisit when claim contention becomes measurable, not before.
- **Write state transitions as guarded updates.** Never read, decide and write in application code when a `WHERE` clause can make the decision atomic.
- **Count the queue, not the work in progress.** Scale for what is waiting. Busy workers already exist.
- **Let workers die on their own.** Self-terminating Spot workers plus a one-minute scale-up controller is a very small amount of code for a very elastic system.
- **Put the hard guarantee on the smallest object.** Encrypt the segments, gate the key. It is cheaper than signed URLs for every segment and simple to reason about.
- **Decouple the playback path from everything else.** A lecture should be watchable before its captions exist.
- **Probe the source before you trust a ladder.** Upcapping tiny files, downscaling nothing, and handling near-static frame rates correctly are all probe-time decisions.

The first version of this system took an upload and gave back a file. The version that runs in production took an upload and gave back a video that plays on every device, survives a machine disappearing mid-encode, decrypts only for enrolled viewers, and costs nothing while it waits. That is the difference between a script and a pipeline.

---

*This essay was written with the help of AI, drawing on my own production notes, code and measurements.*
