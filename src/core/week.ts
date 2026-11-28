import { makeRng } from './rng';
import type { GameState } from './state';
import { weekOfSecret, exposedThisWeek, revealSecret, SECRETS } from './secrets';
import { CULTURES } from '../data/cultures';
import { friendWarning } from './friends';
import { weeklyDrift, BALANCE } from './balance';
import { makeRng as rng2 } from './rng';
import { coldWarTick } from './pride';
import { airEpisode } from './confessional';
import { learnWord } from './language';
import { isFasting, isRainy, seasonNote } from '../data/ethiopia/seasons';

const clamp = (v: number) => Math.max(0, Math.min(100, v));

/** Everything that happens when a week ends. Returns lines to show the player. */
export function endWeek(st: GameState): string[] {
  const out: string[] = [];
  const r = makeRng(st.seed * 7 + st.week * 131);
  // The honeymoon fades a little every week; faster from the top, and faster still apart.
  const together = st.flags.togetherWeek === st.week;
  const coldWithPartner = st.coldWars.some((c) => c.with === 'partner') ? 1 : 0;
  st.meters.loveYou = clamp(st.meters.loveYou - weeklyDrift(st.meters.loveYou, together, !!st.flags.married) - coldWithPartner);
  st.meters.loveThem = clamp(st.meters.loveThem - weeklyDrift(st.meters.loveThem, together, !!st.flags.married) - coldWithPartner);

  // The episode airs, and everyone watches your confessionals.
  const ep = airEpisode(st);
  if (ep.lines.length) {
    st.meters.loveThem = clamp(st.meters.loveThem + ep.deltas.loveThem);
    st.meters.spirit = clamp(st.meters.spirit + ep.deltas.spirit);
    for (const id of Object.keys(st.standing)) st.standing[id] = clamp(st.standing[id] + ep.deltas.family);
    out.push(...ep.lines);
  }

  // Cold wars wear down on their own, slowly.
  for (const id of coldWarTick(st)) {
    const who = id === 'partner' ? st.partner.name : st.relatives.find((r) => r.id === id)?.name ?? id;
    out.push(`${who} says good morning to you, as if nothing happened. The cold war is over. Nobody won.`);
    st.log.push({ week: st.week, kind: 'cold-war-ended', text: `The cold war with ${who} wore itself out`, weight: 5 });
  }

  // The calendar: fasting season and the long rains.
  if (isFasting(st.week)) {
    const elders = ['mother', 'elder'].filter((id) => id in st.standing);
    if (st.flags.fasting) {
      st.meters.spirit = clamp(st.meters.spirit - 1);
      for (const id of elders) st.standing[id] = clamp(st.standing[id] + 1);
      st.flags.fastWeeks = Number(st.flags.fastWeeks ?? 0) + 1;
      if (Number(st.flags.fastWeeks) >= 6) st.flags.fasted = true;
    } else if (st.flags.fasting === false) {
      for (const id of elders) st.standing[id] = clamp(st.standing[id] - 1);
    }
    if (st.secret.id === 'mukbang' && st.secret.active && !st.secret.revealed) {
      st.secret.risk += 3; // eating on camera, in fasting season, in THIS house
      out.push('Filming eating videos during the fast feels… riskier than usual.');
    }
  }
  if (isRainy(st.week) && !st.friends.length) {
    st.meters.spirit = clamp(st.meters.spirit - 1);
    if (st.week % 3 === 0) out.push('Rain on the tin roof, all day. You have nobody to call.');
  }
  st.week += 1;
  const note = seasonNote(st.week);
  if (note) out.push(note);

  // Lingering effects (e.g. weeks after giving in on something big).
  for (const l of st.lingering) { st.meters.spirit = clamp(st.meters.spirit + l.spirit); l.weeksLeft -= 1; }
  st.lingering = st.lingering.filter((l) => l.weeksLeft > 0);

  // Resilience: a hard stretch passes, and friends help it pass faster.
  if (st.meters.spirit < BALANCE.resilientBelow && !st.lingering.length) st.meters.spirit = clamp(st.meters.spirit + 1);
  const friendLift = Math.min(BALANCE.friendsCap, st.friends.length);
  if (friendLift) {
    st.meters.spirit = clamp(st.meters.spirit + friendLift);
    if (st.meters.spirit < 40) out.push(`${st.friends[0].name} drags you out for macchiato. It helps more than you expected.`);
  }
  // Doubts fade when nothing feeds them.
  if (st.meters.suspicion > 10) st.meters.suspicion = clamp(st.meters.suspicion - BALANCE.suspicionCool);
  // Families hold grudges, but not forever.
  for (const id of Object.keys(st.standing)) if (st.standing[id] < BALANCE.forgiveBelow) st.standing[id] += 1;

  // The secret.
  const wk = weekOfSecret(st.secret, { honestyValue: st.player.values.includes('Honesty') });
  st.secret = wk.secret;
  st.player.money += wk.income;
  st.meters.spirit = clamp(st.meters.spirit + wk.spirit);
  if (wk.income) out.push(`+$${wk.income} from ${SECRETS[st.secret.id].label.toLowerCase()} this week.`);
  if (wk.spirit < 0) out.push('Keeping it from them weighs on you.');
  if (exposedThisWeek(st.secret, r.next())) out.push(...reveal(st, 'caught', r.next()));

  // A friend from the language exchange teaches you a word now and then,
  // and may catch something your partner translated… creatively.
  const tutor = st.friends.find((f) => /language/i.test(f.metThrough));
  if (tutor && st.week % 3 === 0) {
    const w = learnWord(st);
    if (w) out.push(`${tutor.name} teaches you a new word: ${w.am} (${w.roman}), "${w.means}."`);
  }
  const slip = tutor && st.mistranslations.find((m) => !m.caught);
  if (tutor && slip && r.next() < 0.5) {
    slip.caught = true;
    st.meters.suspicion = clamp(st.meters.suspicion + 10);
    out.push(`Over macchiato, ${tutor.name} asks what your partner told you the family said at dinner. You tell them. ${tutor.name} goes quiet. "That's not what was said. ${slip.said}"`);
    st.log.push({ week: st.week, kind: 'mistranslation-caught', text: `${st.partner.name} translated "${slip.said}" as "${slip.told}"`, weight: 8 });
  }

  // Friends notice what you can't.
  if (st.week > 6 && !st.flags.exposed) {
    for (const f of st.friends) {
      const w = friendWarning(f, st.partner.motive, r);
      if (w) { st.meters.suspicion = clamp(st.meters.suspicion + w.suspicion); out.push(w.text); break; }
    }
  }
  return out;
}

/**
 * Curtain call: a secret you never confessed comes out on the Tell-All couch,
 * in front of everyone. Run this before computing the ending.
 */
export function curtainCall(st: GameState): string[] {
  if (st.secret.revealed) return [];
  const lines = reveal(st, 'caught', rng2(st.seed * 5 + 52).next());
  st.log.push({ week: st.week, kind: 'tellall-bombshell', text: `The host reveals ${SECRETS[st.secret.id].label.toLowerCase()} on live TV`, weight: 10 });
  return lines;
}

export function reveal(st: GameState, how: 'confess' | 'caught', roll: number): string[] {
  const def = SECRETS[st.secret.id];
  const res = revealSecret(st.secret.id, {
    how, culture: CULTURES[st.country], partnerMotive: st.partner.motive,
    closeness: (st.meters.loveYou + st.meters.loveThem) / 2, roll,
  });
  st.secret = { ...st.secret, revealed: true };
  const d = res.deltas;
  st.meters.loveThem = clamp(st.meters.loveThem + (d.loveThem ?? 0));
  st.meters.loveYou = clamp(st.meters.loveYou + (d.loveYou ?? 0));
  st.meters.spirit = clamp(st.meters.spirit + (d.spirit ?? 0));
  st.meters.suspicion = clamp(st.meters.suspicion + (d.suspicion ?? 0));
  st.suspicionOfYou = clamp(st.suspicionOfYou + (d.suspicionOfYou ?? 0));
  for (const id of Object.keys(st.standing)) st.standing[id] = clamp(st.standing[id] + (res.familyStanding ?? 0));
  st.log.push({ week: st.week, kind: how === 'confess' ? 'secret-confessed' : 'secret-caught', text: `${def.label}: ${how === 'confess' ? 'confessed' : 'got caught'} (${res.outcome})`, weight: 10 });
  const lead = how === 'caught' ? r0(def.exposure, roll) : `You sit ${st.partner.name} down and tell them about ${def.label.toLowerCase()}.`;
  return [lead, res.text];
}

const r0 = (a: string[], roll: number) => a[Math.floor(roll * a.length) % a.length];
