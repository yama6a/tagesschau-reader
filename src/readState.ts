// readIds and unreadIds map a sophoraId to the story date. Every story dated at or before
// readBefore counts as read, unless unreadIds holds it. unreadIds holds the stories the reader
// marked unread by hand. Scrolling past one of them does not mark it read.
export interface ReadState {
  readIds: Record<string, string>;
  unreadIds: Record<string, string>;
  readBefore: number;
}

export const KEEP_DAYS = 35;

interface Dated {
  sophoraId: string;
  date: string;
  time: number;
}

export function emptyReadState(): ReadState {
  return { readIds: {}, unreadIds: {}, readBefore: 0 };
}

export function isRead(state: ReadState, story: Dated): boolean {
  if (story.sophoraId in state.readIds) {
    return true;
  }
  return story.time <= state.readBefore && !(story.sophoraId in state.unreadIds);
}

export function markRead(state: ReadState, story: Dated): void {
  state.readIds[story.sophoraId] = story.date;
  delete state.unreadIds[story.sophoraId];
}

export function markUnread(state: ReadState, story: Dated): void {
  delete state.readIds[story.sophoraId];
  state.unreadIds[story.sophoraId] = story.date;
}

export function readOnScroll(state: ReadState, story: Dated): boolean {
  return !isRead(state, story) && !(story.sophoraId in state.unreadIds);
}

// Stores the id and current date of every story that counts as read. An update gives a story a newer
// date under the same id. Without its id in readIds, the story would pass readBefore and show again.
// The return value says whether the state changed.
export function recordRead(state: ReadState, stories: Dated[]): boolean {
  let changed = false;
  for (const story of stories) {
    if (isRead(state, story) && state.readIds[story.sophoraId] !== story.date) {
      markRead(state, story);
      changed = true;
    }
  }
  return changed;
}

export function markAllRead(state: ReadState, now: number): void {
  state.readBefore = now;
  state.unreadIds = {};
}

export function prune(state: ReadState, now: number): void {
  const limit = now - KEEP_DAYS * 24 * 60 * 60 * 1000;
  for (const ids of [state.readIds, state.unreadIds]) {
    for (const [id, date] of Object.entries(ids)) {
      if (!(Date.parse(date) >= limit)) {
        delete ids[id];
      }
    }
  }
}

// Whether a page older than `oldestLoaded` can still hold a story to show. With readBefore set by
// "Alle als gelesen markieren", every older story counts as read, so paging on only downloads
// days the list hides.
export function olderMayShow(state: ReadState, oldestLoaded: number, showRead: boolean): boolean {
  if (showRead || oldestLoaded > state.readBefore) {
    return true;
  }
  return Object.values(state.unreadIds).some((date) => Date.parse(date) < oldestLoaded);
}

// unread: a full row. collapsed: a strip, for a story opened or marked read since the page loaded.
// dimmed: a story scrolled past since the page loaded, or any read story while "Gelesene anzeigen"
// is on. hidden: a story read before the page loaded.
export type RowMode = 'unread' | 'collapsed' | 'dimmed' | 'hidden';

// How a story read since the page loaded stays in the list.
export type ReadRowMode = Extract<RowMode, 'collapsed' | 'dimmed'>;

export function rowMode(
  read: boolean,
  readSinceLoad: ReadRowMode | undefined,
  showRead: boolean,
): RowMode {
  if (!read) {
    return 'unread';
  }
  if (showRead) {
    return 'dimmed';
  }
  return readSinceLoad ?? 'hidden';
}
