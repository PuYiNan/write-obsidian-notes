# Note-type rules

Read only the section matching the requested operation. Always read the actual template and target note as well.

## Capture and daily note

- Preserve the user's raw wording when it contains nuance or evidence.
- Separate the raw capture from an optional cleaned summary.
- Put an unclear item in `00-收集箱`; do not guess its long-term category.
- Do not turn every sentence into a task.

## Project and requirement

- Record a project goal, completion criteria, scope, and links from the project home.
- Keep requirements focused on user problem, goals/non-goals, boundaries, and verifiable acceptance criteria.
- Label invented examples as examples. Do not present proposed acceptance criteria as confirmed facts.
- Create tasks only for explicit next actions.
- Keep the project home alive: refresh `progress`, `next_milestone`, `blocker`, and `last_reviewed` at every real event, append a decision row when a decision is made or reversed, and retire next actions that are obsolete.
- Put process detail in the requirement, design, incident, or experiment note and link it from the project home instead of restating it there.
- When resuming a project after a gap, read the milestone table and the last decision rows first; treat `待确认` items as open questions, not as facts to reuse.
- Reflect a status change from a child note back onto the project home in the same operation; do not leave the home describing an earlier stage.

## Technical design

- Separate constraints, options, selected design, rationale, implementation, testing, rollback, and risks.
- Mark a recommendation as a proposal until the user or source confirms the decision.
- Preserve exact interface names, versions, commands, and evidence from source material.

## Meeting

- Separate agenda, discussion, confirmed decisions, action items, and raw notes.
- Do not turn an opinion or unresolved discussion into a decision.
- Keep the responsible person as `待确认` when unknown.
- Add a task quadrant only when it is already specified or the user chooses it.

## Incident and experiment

- Keep symptoms, environment, timestamps, logs, screenshots, and other raw evidence intact.
- Separate observation, hypothesis, experiment, result, root cause, fix, verification, and prevention.
- Never promote an unverified hypothesis to root cause.
- Preserve failed experiments; they prevent repeated work.

## Knowledge

- State the concept in the user's own words, then add examples, boundaries, uses, links, and sources.
- Distinguish source claims from synthesis and personal conclusions.
- Keep direct quotations short and clearly attributed.
- Prefer linking the canonical source note over duplicating maintained knowledge.

## Fitness

- Locate the active `fitness-cycle` note before writing.
- Append workouts, body measurements, weekly reviews, pain, fatigue, and adjustments to that note; do not create one file per workout.
- Preserve numbers and units exactly. Do not silently convert kg/lb, distance, duration, RPE, or set/rep notation.
- Treat medical interpretation as unconfirmed; record the user's experience without diagnosing it.
- Before appending, check the date and session details to avoid a duplicate workout.

## Weekly review

- Summarize only existing daily notes, task states, project records, and fitness data in scope.
- Separate results, observations, explanations, and proposed changes.
- Do not change quadrants or turn a suggestion into a commitment without authorization.

## Personal goal and someday/maybe

- Use a goal note only for a result that needs long-term tracking.
- Record why it matters and an observable completion criterion.
- Put uncommitted ideas in someday/maybe instead of manufacturing deadlines.

## Rename, merge, and archive

- Require explicit authorization.
- Search all inbound links before a rename or move; update affected links in the same operation.
- Before merging, identify the canonical note and preserve unique content, sources, timestamps, and history.
- Archive only when `status` is complete and no unresolved task remains.
- Report old and new paths and any link that could not be updated.
