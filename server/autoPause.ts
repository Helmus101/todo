import { isHandled, type Profile, type WebTask } from "../shared/types.ts";

export const AUTO_PAUSE_DAYS = 7;
const DAY = 86_400_000;

/** True when AI should be paused for inactivity: the student has open tasks but has not checked anything off for over a week.
 *  The clock starts from the latest of: the last task completed, the last time they resumed AI, or (if nothing was ever completed) when the oldest open task appeared.
 *  Accounts with no open tasks (the tutor-only ones) are never paused by this. Pure. */
export function shouldAutoPause(tasks: WebTask[] | undefined, profile: Profile | undefined, now = Date.now()): boolean {
  if (!profile || profile.paused) return false;
  const list = (tasks || []).filter((t) => t.source !== "studylog");
  const open = list.filter((t) => !isHandled(t.status));
  if (!open.length) return false;
  const stamp = (s?: string) => Date.parse(s || "") || 0;
  const lastDone = Math.max(0, ...list.filter((t) => t.status === "done").map((t) => stamp(t.updatedAt) || stamp(t.createdAt)));
  const firstOpen = Math.min(...open.map((t) => stamp(t.createdAt) || now));
  const since = Math.max(lastDone || firstOpen, stamp(profile.autoResumedAt));
  return now - since > AUTO_PAUSE_DAYS * DAY;
}

/** "Pause Otto" only stops Otto acting on its OWN: the daily sweep that generates tasks, the auto-refine/auto-run it does, and the
 *  follow-ups a run spins off. A job the student started themselves (Run now, Revise, Run this step, the manual sweep, adding a task or
 *  a document) always runs, and so does everything that is not task generation (journal, flashcards, summaries, the tutor, themes, the
 *  daily upkeep). Pure: true when a PAUSED account's job must be skipped. */
export function pausedBlocksJob(profile: { paused?: boolean } | undefined, input: unknown): boolean {
  if (!profile?.paused) return false;
  return !(input && typeof input === "object" && (input as { userInitiated?: unknown }).userInitiated === true);
}
