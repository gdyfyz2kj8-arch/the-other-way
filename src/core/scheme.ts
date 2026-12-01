import type { GameState } from './state';
import type { Motive } from './characters';
import { BALANCE } from './balance';
import { makeRng } from './rng';
import { packOf } from '../data/packs';
import { fill } from '../data/pack';

/**
 * Married life: every week or so the partner asks for something. A schemer's
 * asks escalate along a clue trail; a sincere partner asks for ordinary, fair
 * things too, so an ask alone proves nothing. You choose how to answer.
 */
export type SchemeChoice = 'comply' | 'ask' | 'refuse';

export interface SchemeEvent {
  id: string;
  text: (partner: string) => string;
  cost: number; // dollars if you comply
  clue: number; // suspicion gained if you ask questions (small for a sincere partner: red herrings)
  askText: string; // what asking questions reveals
}

const TRAILS: Record<Motive, SchemeEvent[]> = {
  money: [
    { id: 'joint', cost: 2000, clue: 8, text: (p) => `${p} suggests a joint bank account. "We're married now. It's normal." Your savings would go in.`, askText: 'You ask why it has to be your account. A long pause before the answer.' },
    { id: 'coffee-biz', cost: 8000, clue: 12, text: (p) => `${p}'s cousin is starting a {exportBiz}. "A sure thing." They'd like $8,000.`, askText: 'You ask to meet the cousin and see the paperwork. The cousin is suddenly very busy.' },
    { id: 'papers', cost: 15000, clue: 18, text: (p) => `${p} brings papers in {papers} to sign "for the business." It's urgent. It's always urgent.`, askText: 'You get your friend to read the papers. It is a loan, in your name.' },
    { id: 'land', cost: 20000, clue: 20, text: (p) => `A plot of land outside {city}. ${p} wants it in their name "for tax reasons."`, askText: 'You ask which tax reasons. There are none.' },
  ],
  visa: [
    { id: 'embassy', cost: 500, clue: 10, text: (p) => `${p} keeps asking about embassy appointments and "how long the papers take" for America.`, askText: 'You ask why the rush. "No rush," they say, refreshing the embassy website.' },
    { id: 'move-us', cost: 3000, clue: 15, text: (p) => `${p} says {city} is no place to raise a family. America would be better. For both of you. Mostly for them.`, askText: 'You ask what they would miss about home. They can\'t name much.' },
    { id: 'sponsor', cost: 2000, clue: 18, text: (p) => `${p} has already filled in a sponsorship form with your name on it.`, askText: 'You ask when they filled it in. Before the wedding.' },
  ],
  'family-pressured': [
    { id: 'family-house', cost: 3000, clue: 6, text: (p) => `${p}'s mother has decided you'll renovate the family house. ${p} won't disagree with her.`, askText: 'You ask what THEY want. They look genuinely unsure.' },
    { id: 'distance', cost: 0, clue: 10, text: (p) => `${p} has gone distant. Family first, always, and you are not quite family yet.`, askText: 'You ask what is wrong. "My family arranged a lot of this. I did not choose everything."' },
    { id: 'school', cost: 4000, clue: 8, text: (p) => `The family expects you to pay a nephew's school fees. ${p} says it is simply what one does.`, askText: 'You ask whose idea it was. The mother\'s. It is always the mother\'s.' },
  ],
  'secret-past': [
    { id: 'calls', cost: 0, clue: 10, text: (p) => `${p} takes phone calls in the yard and comes back quiet.`, askText: 'You ask who it was. "Nobody. {secretTown}." Then silence.' },
    { id: 'bahir-dar', cost: 1500, clue: 15, text: (p) => `${p} needs money for "family in {secretTown}." You didn't know there was family in {secretTown}.`, askText: 'You ask who exactly. The story changes twice.' },
    { id: 'photo', cost: 0, clue: 20, text: (p) => `You find a photo in ${p}'s things: ${p}, a woman, and a child who looks a lot like ${p}.`, askText: 'You ask. They sit down, and tell you everything. Some of it, anyway.' },
  ],
  sincere: [
    { id: 'wedding-help', cost: 1000, clue: 4, text: (p) => `${p}'s cousin is getting married and the family is chipping in. ${p} asks if you can help.`, askText: 'You ask how much everyone is giving. ${p} shows you the list. It is all very normal.' },
    { id: 'clinic', cost: 600, clue: 3, text: (p) => `${p}'s grandfather needs a clinic visit. ${p} asks, embarrassed, if you can cover it.`, askText: 'You ask about the clinic. ${p} shows you the bill, and thanks you three times.' },
    { id: 'idir', cost: 200, clue: 2, text: (p) => `${p} asks you to join {community}. Monthly dues.`, askText: 'You ask how it works. It is the most wholesome thing you have ever heard of.' },
  ],
};

/** The next ask, or null if there's nothing this week (or you aren't married yet). */
export function nextScheme(st: GameState): SchemeEvent | null {
  if (!st.flags.married || st.flags.exposed) return null;
  const done = Number(st.flags.schemeStep ?? 0);
  const trail = TRAILS[st.partner.motive];
  const ev = trail[done % trail.length];
  if (!ev) return null;
  const p = packOf(st);
  return { ...ev, text: (name) => fill(ev.text(name), p), askText: fill(ev.askText, p) }; // in this country's words
}

export function applySchemeChoice(st: GameState, ev: SchemeEvent, choice: SchemeChoice): string {
  const p = st.partner.name;
  const sincere = st.partner.motive === 'sincere';
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  st.flags.schemeStep = Number(st.flags.schemeStep ?? 0) + 1;
  let text: string;
  if (choice === 'comply') {
    st.player.money = Math.max(0, st.player.money - ev.cost);
    if (!sincere) st.flags.drained = Number(st.flags.drained ?? 0) + ev.cost;
    st.meters.loveThem = clamp(st.meters.loveThem + 3);
    text = ev.cost ? `You agree. $${ev.cost.toLocaleString()} leaves your account. ${p} is very affectionate this week.` : `You let it go. ${p} seems relieved.`;
  } else if (choice === 'ask') {
    // A schemer sometimes has a very good answer ready.
    const cover = !sincere && makeRng(st.seed * 11 + Number(st.flags.schemeStep)).next() < BALANCE.coverStory;
    st.meters.suspicion = clamp(st.meters.suspicion + (cover ? Math.round(ev.clue / 3) : ev.clue));
    st.meters.loveThem = clamp(st.meters.loveThem - (sincere ? 1 : 3));
    if (cover) st.meters.loveYou = clamp(st.meters.loveYou + 3);
    text = cover
      ? `You ask. ${p} has an answer for everything, with documents, and a hurt look that makes you feel terrible for asking.`
      : ev.askText.replace(/\$\{p\}/g, p);
  } else {
    st.meters.loveThem = clamp(st.meters.loveThem - (sincere ? 8 : 4));
    st.meters.suspicion = clamp(st.meters.suspicion + Math.round(ev.clue / 2));
    text = sincere ? `You say no. ${p} is hurt. It was a fair thing to ask.` : `You say no. ${p} drops it, a little too quickly.`;
  }
  st.log.push({ week: st.week, kind: 'scheme', text: `${ev.id}: ${choice}${choice === 'comply' && ev.cost ? ` ($${ev.cost})` : ''}`, weight: ev.clue >= 15 ? 8 : 5 });
  return text;
}
