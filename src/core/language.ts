import type { GameState } from './state';
import type { Rng } from './rng';

/**
 * The phrasebook. You earn Amharic words by asking, listening and making
 * friends; then you try them out. The right word in the right place is magic.
 * The right word in the wrong place is the funniest thing that happened all week.
 * (Native-speaker review pending, like the voice lines.)
 */
export interface Word {
  id: string;
  am: string; // Ge'ez script
  roman: string;
  means: string;
  /** Where it fits: scene ids, or a target role (partner, mother, elder, brother, vendor), or 'after-offend'. */
  fits: string[];
  land: string;
  blunder: string;
  /** A blunder that actually offends rather than just amusing everyone. */
  rude?: boolean;
}

export const WORDS: Word[] = [
  { id: 'selam', am: 'ሰላም', roman: 'selam', means: 'hello; peace', fits: ['market', 'stranger', 'vendor', 'partner'], land: '"Selam!" Their whole face changes. A foreigner, trying.', blunder: '"Selam," you say, for the fourth time today. They nod patiently.' },
  { id: 'ameseginalehu', am: 'አመሰግናለሁ', roman: 'ameseginalehu', means: 'thank you', fits: ['dinner', 'coffee', 'mother', 'genna', 'fasika'], land: 'You get all five syllables of "ameseginalehu" out in order. Applause, nearly.', blunder: 'You attempt "ameseginalehu" and land somewhere near a sneeze.' },
  { id: 'tena-yistilign', am: 'ጤና ይስጥልኝ', roman: 'tena yistilign', means: 'a respectful greeting ("may God give you health")', fits: ['elder', 'shimagle', 'meskel', 'timkat'], land: 'You greet the grandfather the old, respectful way. He sits up straighter. So does everyone.', blunder: 'You give the full formal blessing to someone half your age. They look around for the elder you must be talking to.' },
  { id: 'betam-konjo', am: 'በጣም ቆንጆ', roman: 'betam konjo', means: 'very beautiful', fits: ['partner', 'wedding'], land: '"Betam konjo." They pretend to be annoyed that you said it in front of everyone.', blunder: 'You tell the grandfather he is "betam konjo." He thanks you, gravely, and will be telling this story for years.' },
  { id: 'buna', am: 'ቡና', roman: 'buna', means: 'coffee', fits: ['coffee', 'enkutatash'], land: '"Buna?" you offer, pouring for the elder first. That is exactly right.', blunder: 'You say "buna" hopefully, at a time when there is no coffee. Someone starts making some out of pity.' },
  { id: 'tafach', am: 'ጣፋጭ', roman: 'tafach', means: 'delicious', fits: ['dinner', 'mother', 'genna', 'fasika'], land: '"Tafach!" The mother serves you a second helping before you can stop her. Worth it.', blunder: 'You call the coffee "tafach." Delicious? Fine. They\'ll allow it.' },
  { id: 'beqa', am: 'በቃ', roman: 'beqa', means: 'enough!', fits: ['market', 'vendor'], land: '"Beqa!" you tell the vendor, walking away. He calls you back with a real price. You are a natural.', blunder: '"Beqa!" you tell the mother as she offers more food. The table goes silent. You have just told your mother-in-law "ENOUGH."', rude: true },
  { id: 'yiqirta', am: 'ይቅርታ', roman: 'yiqirta', means: 'sorry; excuse me', fits: ['after-offend', 'fight', 'confrontation'], land: '"Yiqirta." Just that, quietly, in their language. It lands harder than any speech.', blunder: 'You apologize in Amharic for something nobody minded. Now they wonder what you did.' },
  { id: 'enkuan-aderesachihu', am: 'እንኳን አደረሳችሁ', roman: 'enkuan aderesachihu', means: 'happy holiday (glad we reached it together)', fits: ['enkutatash', 'meskel', 'genna', 'timkat', 'fasika', 'wedding'], land: 'You wish everyone "enkuan aderesachihu." The aunties repeat it back to you, delighted.', blunder: 'You wish everyone a happy holiday. It is a Tuesday in October.' },
  { id: 'qes-beqes', am: 'ቀስ በቀስ', roman: 'qes beqes', means: 'slowly, slowly ("little by little, an egg walks on its own legs")', fits: ['elder', 'shimagle', 'fight'], land: 'You quote the proverb about the egg. The grandfather laughs so hard he has to put down his cup.', blunder: 'You quote the egg proverb at the market. The vendor agrees, then raises the price slowly, slowly.' },
  { id: 'ishi', am: 'እሺ', roman: 'ishi', means: 'okay', fits: ['partner', 'mother', 'fight'], land: '"Ishi," you say, the way they say it. Something about it makes them smile.', blunder: '"Ishi," you agree, to something you did not understand. You have apparently agreed to host Easter.' },
  { id: 'wey-gud', am: 'ወይ ጉድ', roman: 'wey gud', means: 'oh my goodness!', fits: ['market', 'brother', 'dinner'], land: '"Wey gud!" you exclaim at the brother\'s story. Perfect timing. He tells you a second story.', blunder: '"Wey gud!" you gasp, at the wrong moment, during a prayer.' },
];
export const word = (id: string) => WORDS.find((w) => w.id === id)!;

/** Learn the next word you don't know yet (they come in a sensible order). */
export function learnWord(st: Pick<GameState, 'phrasebook'>): Word | null {
  const next = WORDS.find((w) => !st.phrasebook.includes(w.id));
  if (!next) return null;
  st.phrasebook.push(next.id);
  return next;
}

export function pickWord(st: Pick<GameState, 'phrasebook'>, rng: Rng): Word | null {
  return st.phrasebook.length ? word(rng.pick(st.phrasebook)) : null;
}

export function wordFits(w: Word, o: { sceneId: string; target: string; afterOffend: boolean }): boolean {
  return w.fits.includes(o.sceneId) || w.fits.includes(o.target) || (o.afterOffend && w.fits.includes('after-offend'));
}

/**
 * The partner translates for you while your Amharic is weak. A scheming partner
 * translates… selectively. A friend from the language exchange may catch it.
 */
export const MISTRANSLATIONS = [
  { said: 'She asked when you will pay for the new roof.', told: 'She says you are very welcome here.' },
  { said: 'He asked how much money you have in America, exactly.', told: 'He says the weather in America must be nice.' },
  { said: 'She asked whether the papers are signed yet.', told: 'She asks if you like the injera.' },
  { said: 'He said, "Does your foreigner know about the land yet?"', told: 'He says you are a good dancer.' },
];
/** A sincere partner softens things too, but only to be kind. */
export const SOFTENINGS = [
  'Your partner translates: "She says you look… healthy." She did not say healthy.',
  'Your partner translates: "He says welcome." It was a four-minute speech about your shoes.',
];
