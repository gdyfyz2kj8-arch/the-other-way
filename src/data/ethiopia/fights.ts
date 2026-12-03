import type { Value } from '../../core/characters';

/**
 * What a big fight is about. Each topic touches values, so giving in can cost you,
 * and rests on a WVS gap between Ethiopia and the US (the widest come up first).
 */
export const ETHIOPIA_FIGHTS = {
  money: {
    title: 'The money for the shop',
    setup: (partner: string) => `${partner}’s brother needs money to open a shop, and ${partner} already said yes. With your money. Tonight it is only the two of you, and the money is not really the question; trust is. Back home, “my money” means mine. Here, family duty runs wide, and ${partner} may not have seen it as a choice. Ask, and you both come out whole. Win the argument, and you may lose the evening.`,
    value: ['Independence', 'Generosity', 'Family'] as Value[],
    basis: 'family' as const, // supporting relatives: family duty (Q27, Q38)
  },
  home: {
    title: 'Where we will live',
    setup: (partner: string) => `${partner} wants to live with the family after the wedding, “for a few years.” You assumed you would get your own place. It is only the two of you tonight, and the question is where home begins. Back home, a grown-up has their own door. Here, living with parents is likelier, and nobody calls it failure. Listen first and you can still bargain. Shout, and you win the lease and lose the evening.`,
    value: ['Independence', 'Freedom', 'Family'] as Value[],
    basis: 'family' as const, // living with parents (Q271), duty to parents (Q38)
  },
  church: {
    title: 'The baptism',
    setup: (partner: string) => `${partner} expects you to be baptized Orthodox before the wedding. You were not expecting that. Tonight is about what ${partner} holds sacred, and whether you can honor it without pretending. Back home, faith is often a side note. Here most people call it very important, and most worship every week. You have a speech about freedom ready. It is a good speech, and the wrong first sentence. Ask what it means to ${partner}, and you may find a way through.`,
    value: ['Faith', 'Tradition', 'Honesty'] as Value[],
    basis: 'faith' as const, // religion very important (Q6), weekly attendance (Q171)
  },
  children: {
    title: 'When are the babies coming?',
    setup: (partner: string) => `${partner}’s mother has started knitting. She has not said what. ${partner} says it is time to talk about children. Now. Tonight. This is about the shape of your future, and how soon it is expected. Back home, children are a personal choice. Here, most people call them a duty to society, and you are already drafting a spreadsheet. Listen first and you may agree on the timing. Flinch, and you will agree on nothing.`,
    value: ['Family', 'Freedom', 'Independence'] as Value[],
    basis: 'children' as const, // 79% in Ethiopia call children a duty to society, 10% in the US (Q37)
  },
};
