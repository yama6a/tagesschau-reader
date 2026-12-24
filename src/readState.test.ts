import { describe, expect, it } from 'vitest';
import {
  emptyReadState,
  isRead,
  markAllRead,
  markRead,
  markUnread,
  olderMayShow,
  prune,
  readOnScroll,
  recordRead,
  rowMode,
} from './readState';

function story(id: string, date: string) {
  return { sophoraId: id, date, time: Date.parse(date) };
}

const a = story('a', '2026-11-08T10:00:00+01:00');
const b = story('b', '2026-11-07T10:00:00+01:00');
const now = Date.parse('2026-11-08T12:00:00+01:00');

describe('read state', () => {
  it('marks a story read and unread again', () => {
    const s = emptyReadState();
    markRead(s, a);
    expect(isRead(s, a)).toBe(true);
    expect(isRead(s, b)).toBe(false);
    markUnread(s, a);
    expect(isRead(s, a)).toBe(false);
  });

  it('counts every story up to readBefore as read, also stories not loaded yet', () => {
    const s = emptyReadState();
    markAllRead(s, Date.parse('2026-11-08T09:00:00+01:00'));
    expect(isRead(s, b)).toBe(true);
    expect(isRead(s, a)).toBe(false);
  });

  it('keeps a story unread that the reader marked unread after marking all read', () => {
    const s = emptyReadState();
    markAllRead(s, now);
    markUnread(s, b);
    expect(isRead(s, b)).toBe(false);
    expect(s.unreadIds).toEqual({ b: b.date });
    markRead(s, b);
    expect(isRead(s, b)).toBe(true);
    expect(s.unreadIds).toEqual({});
  });

  it('forgets earlier unread marks when all are marked read again', () => {
    const s = emptyReadState();
    markAllRead(s, now);
    markUnread(s, b);
    markAllRead(s, now + 1000);
    expect(isRead(s, b)).toBe(true);
  });

  it('marks an unread story read on scroll, unless the reader marked it unread', () => {
    const s = emptyReadState();
    expect(readOnScroll(s, a)).toBe(true);
    markRead(s, a);
    expect(readOnScroll(s, a)).toBe(false);
    markUnread(s, a);
    expect(isRead(s, a)).toBe(false);
    expect(readOnScroll(s, a)).toBe(false);
  });

  it('keeps a story read when an update gives it a newer date after marking all read', () => {
    const s = emptyReadState();
    markAllRead(s, now);
    expect(recordRead(s, [a, b])).toBe(true);
    expect(isRead(s, story('a', '2026-11-09T19:00:00+01:00'))).toBe(true);
    expect(isRead(s, story('new', '2026-11-09T19:00:00+01:00'))).toBe(false);
  });

  it('records only read stories and reports whether anything changed', () => {
    const s = emptyReadState();
    markAllRead(s, now);
    markUnread(s, b);
    expect(recordRead(s, [a, b])).toBe(true);
    expect(s.readIds).toEqual({ a: a.date });
    expect(recordRead(s, [a, b])).toBe(false);
  });

  it('keeps a read story past 35 days while updates give it newer dates', () => {
    const s = emptyReadState();
    markRead(s, story('live', '2026-10-01T10:00:00+02:00'));
    recordRead(s, [story('live', '2026-11-07T10:00:00+01:00')]);
    prune(s, now);
    expect(Object.keys(s.readIds)).toEqual(['live']);
  });

  it('prunes entries older than 35 days', () => {
    const s = emptyReadState();
    markRead(s, story('old', '2026-10-01T10:00:00+02:00'));
    markRead(s, a);
    s.unreadIds.olderUnread = '2026-09-01T10:00:00+02:00';
    s.unreadIds.broken = 'not a date';
    prune(s, now);
    expect(Object.keys(s.readIds)).toEqual(['a']);
    expect(s.unreadIds).toEqual({});
  });
});

describe('olderMayShow', () => {
  it('stops paging when every older story counts as read', () => {
    const s = emptyReadState();
    markAllRead(s, now);
    expect(olderMayShow(s, a.time, false)).toBe(false);
    expect(olderMayShow(s, a.time, true)).toBe(true);
    markUnread(s, b);
    expect(olderMayShow(s, a.time, false)).toBe(true);
  });

  it('keeps paging while the loaded stories are newer than readBefore', () => {
    const s = emptyReadState();
    markAllRead(s, b.time);
    expect(olderMayShow(s, a.time, false)).toBe(true);
  });
});

describe('rowMode', () => {
  it('shows unread stories in full', () => {
    expect(rowMode(false, undefined, false)).toBe('unread');
  });

  it('keeps a story read since the page loaded and hides older reads', () => {
    expect(rowMode(true, 'collapsed', false)).toBe('collapsed');
    expect(rowMode(true, 'dimmed', false)).toBe('dimmed');
    expect(rowMode(true, undefined, false)).toBe('hidden');
  });

  it('dims every read story while read stories are shown', () => {
    expect(rowMode(true, 'collapsed', true)).toBe('dimmed');
    expect(rowMode(true, undefined, true)).toBe('dimmed');
  });
});
