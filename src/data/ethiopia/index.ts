import { allScenes, type CountryPack } from '../pack';
import compound from './compound.json';
import { ETHIOPIA_CORE, ETHIOPIA_HOLIDAYS } from './scenes';
import { ETHIOPIA_HOLIDAY_INFO, FAST, RAINS, ETHIOPIA_NOTES } from './seasons';
import { ETHIOPIA_WORDS, ETHIOPIA_MISTRANSLATIONS, ETHIOPIA_SOFTENINGS } from './words';
import { ETHIOPIA_FAMILY } from './family';
import { ETHIOPIA_FIGHTS } from './fights';
import { cutsFor } from '../cuts';

/** Ethiopia: the first map, and the one made for Deanna. */
export const ETHIOPIA: CountryPack = {
  id: 'ethiopia',
  name: 'Ethiopia',
  city: 'Addis Ababa',
  airport: 'Bole',
  colors: [0x078930, 0xfcdd09, 0xda121a],
  roles: { mother: 'mother', elder: 'grandfather', brother: 'brother' },
  advocate: { title: (n) => `Ato ${n}`, label: 'your stand-in elder' },
  lang: {
    name: 'Amharic',
    move: 'Try Amharic',
    words: ETHIOPIA_WORDS,
    mistranslations: ETHIOPIA_MISTRANSLATIONS,
    softenings: ETHIOPIA_SOFTENINGS,
    // ቆንጆ = beautiful, እሺ = okay
    insidePhrases: ['ቆንጆ honey', 'ishi, babe', 'betam cute', 'a shiro emergency', 'the coffee look'],
  },
  flavor: {
    foreigner: 'ferenji', staple: 'injera', secretTown: 'Bahir Dar', exportBiz: 'coffee export business',
    community: 'idir, the neighborhood funeral association', wiseFigure: 'the Queen of Sheba', papers: 'Amharic',
  },
  arrival: (p) => `Week 1. You landed at Bole this morning. ${p} met you with flowers… and a handshake. A firm one.`,
  family: ETHIOPIA_FAMILY,
  cuts: cutsFor('ethiopia'),
  scenes: ETHIOPIA_CORE,
  holidays: ETHIOPIA_HOLIDAY_INFO.map((h) => ({ ...h, scene: ETHIOPIA_HOLIDAYS[h.id] })),
  tabooEtiquettes: ['Elder Respect', 'Church'],
  fast: {
    ...FAST, name: 'Abiy Tsom, the great fast', etiquette: 'Fasting',
    prompt: (p) => `Fifty-five days without meat, dairy or eggs, ending at Fasika. ${p}’s family keeps it strictly. Nobody says you have to. Everybody will notice. You may think of it as a diet. Here faith is very important to most people, and the fast is part of it.`,
    yes: 'Shiro, lentils and a great deal of injera for the next two months. The mother approves, quietly.',
    no: 'You\'ll eat as usual. The mother says nothing, which you will hear about later.',
  },
  season: { ...RAINS, arrives: 'Kiremt, the big rains, arrives. Everything is mud and gray sky for weeks. A good time to have friends.', lonely: 'Rain on the tin roof, all day. You have nobody to call.' },
  notes: { ...ETHIOPIA_NOTES, 29: 'Abiy Tsom begins: fifty-five days without meat, dairy or eggs. The family will be watching what you eat.' },
  fights: ETHIOPIA_FIGHTS,
  wise: {
    title: 'Wise as Sheba',
    verdicts: ['You saw through it, kept your dignity, and walked away richer in wisdom. The Queen of Sheba would approve.', 'Not the love story you came for. The one you needed.'],
  },
  tellall: {
    welcome: 'fifty-two weeks in Addis Ababa',
    flightHome: 'Some love stories end at Bole Airport. This one did.',
    holiday: 'The first holiday with a ferenji. We will not forget it.',
  },
  map: {
    name: 'The family compound, Addis Ababa',
    grid: compound.grid,
    hotspots: compound.hotspots.map((h) => ({ tile: h.tile as [number, number], scene: (h.kind === 'holiday' ? 'holiday' : h.scene) as CountryPack['map']['hotspots'][number]['scene'] })),
    palette: { 0: 0xc9a27a, 2: 0x8c2f39, 3: 0x7fa65a, 4: 0x6f9a4a, 5: 0xb5835a },
    start: [2, 8],
    partnerTile: [6, 4],
  },
};

/** All of Ethiopia's scenes by id (core slots and holidays). */
export const ETHIOPIA_SCENES = allScenes(ETHIOPIA);
