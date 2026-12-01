import { makeRng, type Rng } from './rng';
import { generateCharacter, type Character, type Motive } from './characters';

/**
 * Friends outside the relationship (Rawlins' friendship dimensions).
 * They restore spirit and are independent eyes on your partner; an isolated
 * player is easier to scam.
 */
export interface Friend extends Character {
  id: string;
  metThrough: string; // the shared task that started it
  purpose: 'task' | 'maintenance';
  obligation: 'unknown' | 'low' | 'high';
  closeness: number; // 0–100
  timesTogether: number;
  disclosures: number;
}

export function meetFriend(seed: number, metThrough: string, country = 'ethiopia'): Friend {
  const c = generateCharacter(seed, makeRng(seed).next() < 0.5 ? 'f' : 'm', country);
  return { ...c, id: `friend-${seed}`, metThrough, purpose: 'task', obligation: 'unknown', closeness: 10, timesTogether: 0, disclosures: 0 };
}

/** One week's shared activity. Task friendships deepen with time plus honesty. */
export function doTogether(f: Friend, o: { disclosed: boolean }): { friend: Friend; spirit: number } {
  const next = {
    ...f,
    timesTogether: f.timesTogether + 1,
    disclosures: f.disclosures + (o.disclosed ? 1 : 0),
    closeness: Math.min(100, f.closeness + (o.disclosed ? 14 : 8)),
  };
  if (next.purpose === 'task' && next.timesTogether >= 4 && next.disclosures >= 1) next.purpose = 'maintenance';
  return { friend: next, spirit: next.purpose === 'maintenance' ? 6 : 3 };
}

/** "Can you help me move on Saturday?" Your answer sets the obligation level. */
export function askToHelpMove(f: Friend, answer: 'yes' | 'hesitate' | 'no'): { friend: Friend; spirit: number } {
  if (answer === 'yes') return { friend: { ...f, obligation: 'high', closeness: Math.min(100, f.closeness + 15) }, spirit: -2 };
  if (answer === 'hesitate') return { friend: { ...f, obligation: 'low', closeness: f.closeness + 2 }, spirit: 0 };
  return { friend: { ...f, obligation: 'low', closeness: Math.max(0, f.closeness - 10) }, spirit: 1 };
}

const WARNINGS: Record<Exclude<Motive, 'sincere'>, string> = {
  money: 'mentions, carefully, that your partner\'s cousin has been asking around about "investors."',
  visa: 'asks why your partner keeps talking about embassy appointments.',
  'family-pressured': 'says your partner\'s mother has been telling the neighbors the wedding is "already arranged."',
  'secret-past': 'goes quiet when you mention your partner\'s name, then says, "Ask about {secretTown}."',
};

/** Close friends notice what you can't. Returns a clue, or null. */
export function friendWarning(f: Friend, partnerMotive: Motive, rng: Rng): { text: string; suspicion: number } | null {
  if (partnerMotive === 'sincere' || f.closeness < 50) return null;
  if (rng.next() > 0.4 + f.closeness / 250) return null;
  return { text: `${f.name} ${WARNINGS[partnerMotive]}`, suspicion: f.obligation === 'high' ? 10 : 6 };
}
