/**
 * Five boxes (Leitner, 1972). A card that you know moves one box up and comes back later; a card that you do not know
 * goes back to the first box. So most of your time goes to the cards that need it.
 */
import type { CardState } from './store';

export const BOXES = 5;
/** Days until a card in box 1, 2, 3, 4 or 5 comes back */
export const WAIT = [0, 1, 3, 7, 21];

export function grade(s: CardState | undefined, knew: boolean, today: number): CardState {
  // A card that you know at first sight skips the first box
  const box = knew ? Math.min(BOXES, (s?.box ?? 1) + 1) : 1;
  return { box, due: today + WAIT[box - 1], seen: (s?.seen ?? 0) + 1, last: today };
}

export interface Pile {
  due: string[];
  fresh: string[];
}
/** Which of these cards are due today, and which were never seen. Due cards from the low boxes come first. */
export function pile(ids: string[], cards: Record<string, CardState>, today: number): Pile {
  const due = ids.filter((id) => cards[id] && cards[id].due <= today);
  due.sort((a, b) => cards[a].box - cards[b].box || cards[a].due - cards[b].due);
  return { due, fresh: ids.filter((id) => !cards[id]) };
}

/** One sitting: everything that is due (up to a limit), with a few new cards spread between them. */
export function sitting(p: Pile, newCards: number, limit = 60): string[] {
  const due = p.due.slice(0, limit);
  const fresh = p.fresh.slice(0, Math.max(0, Math.min(newCards, limit - due.length)));
  if (!due.length || !fresh.length) return [...due, ...fresh];
  const out: string[] = [];
  const all = due.length + fresh.length;
  let f = 0;
  for (let i = 0, d = 0; i < all; i++) {
    if (f < fresh.length && (d >= due.length || (f + 0.5) / fresh.length <= (i + 0.5) / all)) out.push(fresh[f++]);
    else out.push(due[d++]);
  }
  return out;
}

/** A card that you missed comes back after a few others. */
export function putBack(queue: string[], id: string, gap = 4): string[] {
  const at = Math.min(gap, queue.length);
  return [...queue.slice(0, at), id, ...queue.slice(at)];
}

/** How many cards are in each box; the first number is for cards that you have not started. */
export function count(ids: string[], cards: Record<string, CardState>): number[] {
  const n = new Array<number>(BOXES + 1).fill(0);
  for (const id of ids) n[cards[id]?.box ?? 0]++;
  return n;
}

/**
 * A simple model of forgetting. The chance that you still know a card falls to 90% at the end of the waiting time of its box,
 * and goes on falling at the same rate. Real memories differ from person to person and from card to card.
 */
const STEADY = [0.4, 1, 3, 7, 21];
export const recall = (box: number, days: number): number => 0.9 ** (Math.max(0, days) / STEADY[box - 1]);

/** The expected number of cards that you still know on each of the next days: when you stop now, and when you keep to the boxes. */
export function future(states: CardState[], today: number, days: number): { stop: number[]; keep: number[] } {
  const stop = new Array<number>(days + 1).fill(0);
  const keep = new Array<number>(days + 1).fill(0);
  for (const s of states) {
    let { box, due, last } = s;
    for (let d = 0; d <= days; d++) {
      const day = today + d;
      stop[d] += recall(s.box, day - s.last);
      if (d > 0 && day >= due) {
        box = Math.min(BOXES, box + 1);
        last = day;
        due = day + WAIT[box - 1];
      }
      keep[d] += recall(box, day - last);
    }
  }
  return { stop, keep };
}

/** How many of these cards come back on each of the next days (today first; what is late counts for today). */
export function coming(states: CardState[], today: number, days: number): number[] {
  const n = new Array<number>(days).fill(0);
  for (const s of states) {
    const d = Math.max(0, s.due - today);
    if (d < days) n[d]++;
  }
  return n;
}
