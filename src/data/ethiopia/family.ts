import type { FamilyPool, Challenge } from '../../core/counter';

const GURSHA: Challenge = {
  id: 'gursha',
  text: 'She holds out a bite of injera wrapped around doro wat, straight to your mouth. Gursha.',
  expects: ['defer', 'compliment'],
  bonus: { standing: { mother: 8 }, loveThem: 3 },
  penalty: { standing: { mother: -8 } },
  goodText: 'You take it. The table erupts. You are, briefly, family.',
  badText: 'You hesitate. Her hand stays out a second too long. The table goes quiet.',
};

const SHEBA: Challenge = {
  id: 'sheba',
  text: 'The grandfather begins the story of the Queen of Sheba, slowly, watching to see if you care.',
  expects: ['ask-theirs'],
  bonus: { standing: { elder: 7 }, language: 3 },
  penalty: { standing: { elder: -3 } },
  goodText: 'You ask about Menelik. His eyes light up. The story gets longer, and better.',
  badText: 'You drift. He notices, and finishes the story for the others.',
};

const MONEY_Q: Challenge = {
  id: 'money-question',
  text: '"So," says the brother, "in America, how much does a house cost? Roughly."',
  expects: ['share-true', 'ask-theirs'],
  bonus: { suspicion: -2, standing: { brother: 4 } },
  penalty: { suspicion: 4 },
  goodText: 'You answer honestly and turn it back: what does he dream of? The tension eases.',
  badText: 'You dodge it. He smiles like he learned something anyway.',
};

export const ETHIOPIA_FAMILY: FamilyPool = {
  feed: GURSHA,
  story: SHEBA,
  moneyQ: MONEY_Q,
  translate: 'says something long and warm in Amharic. Your partner translates: "She says welcome." It was much longer than "welcome."',
};
