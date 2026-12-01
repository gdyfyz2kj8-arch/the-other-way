import type { Value } from '../../core/characters';

/**
 * What a big fight is about. Each topic touches values, so giving in can cost you,
 * and rests on a WVS gap between Ethiopia and the US (the widest come up first).
 */
export const ETHIOPIA_FIGHTS = {
  money: {
    title: 'The money for the shop',
    setup: (partner: string) => `${partner}'s brother needs money to open a shop. ${partner} already said yes. With your money.`,
    value: ['Independence', 'Generosity', 'Family'] as Value[],
    basis: 'family' as const, // supporting relatives: family duty (Q27, Q38)
  },
  home: {
    title: 'Where we will live',
    setup: (partner: string) => `${partner} wants to live with the family after the wedding, "for a few years." You assumed you would get your own place.`,
    value: ['Independence', 'Freedom', 'Family'] as Value[],
    basis: 'family' as const, // living with parents (Q271), duty to parents (Q38)
  },
  church: {
    title: 'The baptism',
    setup: (partner: string) => `${partner} expects you to be baptized Orthodox before the wedding. You were not expecting that.`,
    value: ['Faith', 'Tradition', 'Honesty'] as Value[],
    basis: 'faith' as const, // religion very important (Q6), weekly attendance (Q171)
  },
  children: {
    title: 'When are the babies coming?',
    setup: (partner: string) => `${partner}'s mother has started knitting. She has not said what. ${partner} says it is time to talk about children. Now. Tonight.`,
    value: ['Family', 'Freedom', 'Independence'] as Value[],
    basis: 'children' as const, // 78% in Ethiopia call children a duty to society, 10% in the US (Q37)
  },
};
