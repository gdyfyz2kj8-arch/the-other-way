import type { CountryId } from '../core/country';
import type { CutLine } from '../core/interrupt';

/**
 * What the partner says when they cut in, one set per country.
 *
 * The question you answer, and the three ways it can land, are shared
 * (`CUT_ASK` and the reply lines in interrupt.ts), so the wheel feels the
 * same in every country. Only their words, and the little joke after, change.
 *
 * Voice id: `<country>.interrupt.partner.<key>`. Keys are fixed names.
 * Append a new key; do not rename one.
 *
 * No new phrasebook words. Dish names, place names and kinship titles below
 * are already in the game. Native-speaker review of the phrasebook is still
 * the separate pass; nothing new here needs a script or a romanisation.
 */
const LINES: Record<CountryId, CutLine[]> = {
  ethiopia: [
    { key: 'rescue', kind: 'rescue', say: 'They meant the weather.', gloss: 'You did not mean the weather.' },
    { key: 'save-face', kind: 'save-face', say: 'They’re just tired from the flight.', gloss: 'You landed weeks ago.' },
    { key: 'pile-on', kind: 'pile-on', say: 'They also called the injera a pancake.', gloss: 'You did. In the car.' },
    { key: 'spotlight', kind: 'spotlight', say: 'They learned that from me.', gloss: 'It took you four tries. They are happy to count them.' },
    { key: 'cover-visa', kind: 'cover', say: 'They’ve been wonderful about the papers.', gloss: 'You have not seen the papers.' },
    { key: 'cover-money', kind: 'cover', say: 'Of course they’ll look at my cousin’s coffee business.', gloss: 'You did not offer.' },
    { key: 'cover-secret', kind: 'cover', say: 'We don’t really talk about Bahir Dar.', gloss: 'You had only asked if the drive was nice.' },
  ],
  mexico: [
    { key: 'rescue', kind: 'rescue', say: 'They meant the mole was spicy.', gloss: 'You meant it was a lot of mole.' },
    { key: 'save-face', kind: 'save-face', say: 'They’re shy, that’s all.', gloss: 'You were not shy. You were loud.' },
    { key: 'pile-on', kind: 'pile-on', say: 'They got lost between the house and the corner.', gloss: 'It is one block. You have done it twice.' },
    { key: 'spotlight', kind: 'spotlight', say: 'I taught them that toast.', gloss: 'You practiced it alone. They include that part.' },
    { key: 'cover-visa', kind: 'cover', say: 'The papers are basically done.', gloss: 'You have not seen a paper. You nod as if you have.' },
    { key: 'cover-money', kind: 'cover', say: 'They’re excited about the mezcal business.', gloss: 'You said the mezcal was tasty. That was all.' },
    { key: 'cover-secret', kind: 'cover', say: 'We don’t really talk about Guadalajara.', gloss: 'You had only asked if the bus was nice.' },
  ],
  japan: [
    { key: 'rescue', kind: 'rescue', say: 'They were joking.', gloss: 'You were not joking.' },
    { key: 'save-face', kind: 'save-face', say: 'They’re still learning the bow.', gloss: 'You bowed at the cat.' },
    { key: 'pile-on', kind: 'pile-on', say: 'They told the train story again.', gloss: 'You have told it three times. Today.' },
    { key: 'spotlight', kind: 'spotlight', say: 'Their Japanese is my doing.', gloss: 'You know four words. They list them.' },
    { key: 'cover-visa', kind: 'cover', say: 'The papers are all in hand.', gloss: 'You have not held them. You nod as if you have.' },
    { key: 'cover-money', kind: 'cover', say: 'They’re very interested in the company.', gloss: 'You asked what the company does. Once.' },
    { key: 'cover-secret', kind: 'cover', say: 'Osaka was a long time ago.', gloss: 'You had asked about last weekend.' },
  ],
  egypt: [
    { key: 'rescue', kind: 'rescue', say: 'They meant the molokhia was wonderful.', gloss: 'You meant it was unexpected.' },
    { key: 'save-face', kind: 'save-face', say: 'They’re overwhelmed, that’s all.', gloss: 'You were not overwhelmed. You were certain.' },
    { key: 'pile-on', kind: 'pile-on', say: 'They tried to pay grandfather for dinner.', gloss: 'You did. You are still explaining it.' },
    { key: 'spotlight', kind: 'spotlight', say: 'I told them to say that.', gloss: 'You thought of it yourself. That part is skipped.' },
    { key: 'cover-visa', kind: 'cover', say: 'The papers are all ready, don’t worry.', gloss: 'You have not seen a paper. You were not worrying about the right thing.' },
    { key: 'cover-money', kind: 'cover', say: 'They love the cotton business.', gloss: 'You said the word cotton. That was the whole speech.' },
    { key: 'cover-secret', kind: 'cover', say: 'Alexandria is just Alexandria.', gloss: 'Someone had asked a very small question.' },
  ],
  philippines: [
    { key: 'rescue', kind: 'rescue', say: 'They meant the lechon was amazing.', gloss: 'You meant you were full. An hour ago.' },
    { key: 'save-face', kind: 'save-face', say: 'Don’t mind them. Jet lag.', gloss: 'The flight was two months ago.' },
    { key: 'pile-on', kind: 'pile-on', say: 'They sang the whole song at videoke.', gloss: 'You did the high note sitting down. They demonstrate, as evidence.' },
    { key: 'spotlight', kind: 'spotlight', say: 'I coached them. You’re welcome.', gloss: 'You said one kind thing. They accept the applause.' },
    { key: 'cover-visa', kind: 'cover', say: 'The papers are moving along.', gloss: 'This is the first you have heard of the papers. You nod like a person who has seen them.' },
    { key: 'cover-money', kind: 'cover', say: 'They want in on the dried mango business.', gloss: 'You said you liked the mango.' },
    { key: 'cover-secret', kind: 'cover', say: 'Cebu was just a trip.', gloss: 'You had asked if the beach was nice.' },
  ],
  vietnam: [
    { key: 'rescue', kind: 'rescue', say: 'They meant the fish was delicious.', gloss: 'You meant you could not eat another piece.' },
    { key: 'save-face', kind: 'save-face', say: 'They’re still learning where to sit.', gloss: 'You sat down before grandmother. You are still sitting there.' },
    { key: 'pile-on', kind: 'pile-on', say: 'They clapped for their own toast.', gloss: 'You did. It is still in the room.' },
    { key: 'spotlight', kind: 'spotlight', say: 'Their tones are my fault. I am a patient teacher.', gloss: 'You have one reliable tone. They perform it.' },
    { key: 'cover-visa', kind: 'cover', say: 'The papers are with the office. It’s handled.', gloss: 'You have not seen an office, or a paper. You almost said “good.”' },
    { key: 'cover-money', kind: 'cover', say: 'They’ll invest. They said so.', gloss: 'You said the coffee was strong.' },
    { key: 'cover-secret', kind: 'cover', say: 'Đà Nẵng was just a trip.', gloss: 'You had asked what they did last year.' },
  ],
};

export const cutsFor = (id: CountryId): CutLine[] => LINES[id];
