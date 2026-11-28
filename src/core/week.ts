import { makeRng } from './rng';
import type { GameState } from './state';
import { weekOfSecret, exposedThisWeek, revealSecret, SECRETS } from './secrets';
import { CULTURES } from '../data/cultures';
import { friendWarning } from './friends';

const clamp = (v: number) => Math.max(0, Math.min(100, v));

/** Everything that happens when a week ends. Returns lines to show the player. */
export function endWeek(st: GameState): string[] {
  const out: string[] = [];
  const r = makeRng(st.seed * 7 + st.week * 131);
  st.week += 1;

  // Lingering effects (e.g. weeks after giving in on something big).
  for (const l of st.lingering) { st.meters.spirit = clamp(st.meters.spirit + l.spirit); l.weeksLeft -= 1; }
  st.lingering = st.lingering.filter((l) => l.weeksLeft > 0);

  // The secret.
  const wk = weekOfSecret(st.secret, { honestyValue: st.player.values.includes('Honesty') });
  st.secret = wk.secret;
  st.player.money += wk.income;
  st.meters.spirit = clamp(st.meters.spirit + wk.spirit);
  if (wk.income) out.push(`+$${wk.income} from ${SECRETS[st.secret.id].label.toLowerCase()} this week.`);
  if (wk.spirit < 0) out.push('Keeping it from them weighs on you.');
  if (exposedThisWeek(st.secret, r.next())) out.push(...reveal(st, 'caught', r.next()));

  // Friends notice what you can't.
  if (st.week > 6 && !st.flags.exposed) {
    for (const f of st.friends) {
      const w = friendWarning(f, st.partner.motive, r);
      if (w) { st.meters.suspicion = clamp(st.meters.suspicion + w.suspicion); out.push(w.text); break; }
    }
  }
  return out;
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
