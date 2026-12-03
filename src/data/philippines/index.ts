import type { CountryPack } from '../pack';
import type { Word } from '../../core/language';
import type { Value } from '../../core/characters';
import { spec, fightScene, confrontationScene, mapFrom, holiday } from '../shared';
import { cutsFor } from '../cuts';

/*
 * The Philippines, from WVS Wave 7 (2019, n = 1,200):
 * - 77.9% Roman Catholic in the sample (Q289): the family is Catholic; Lent is its fast
 * - religion very important for 89% (Q6)
 * - "it is a duty towards society to have children": 82% agree (Q37), US 10%:
 *   the widest gap here, so children are the Philippines' first big fight
 *   (97% also want to make their parents proud, Q27, but so do 81% of Americans: no gap)
 * - caring for an ill parent a child's duty: 83% (Q38): remittances and the family fund
 * - 30% trust people of another nationality (Q63), more than most packs: a warmer welcome
 * - only 17% never discuss politics (Q200); 16% would not want an unmarried couple as neighbors (Q25)
 */

const words: Word[] = [
  { id: 'po', am: 'po / opo', roman: 'po / opo', means: 'the respect word: add it to anything said to an elder', fits: ['elder', 'mother', 'shimagle'], land: '“Salamat po.” Lola’s eyebrows go up. The foreigner says po!', blunder: 'You add “po” to everything, including talking to the dog. The dog seems flattered.' },
  { id: 'salamat', am: 'salamat', roman: 'salamat', means: 'thank you', fits: ['market', 'vendor', 'stranger', 'dinner'], land: '“Salamat!” The tindera laughs and adds a free mango.', blunder: 'You say “salamat” before she has given you anything. She is unsure what you are thanking her for.' },
  { id: 'mano', am: 'mano po', roman: 'mano po', means: 'asking for an elder’s hand to touch to your forehead, as a blessing', fits: ['elder', 'mother', 'noche-buena', 'shimagle'], land: '“Mano po, Lola.” You take her hand to your forehead. She blesses you, and is completely won over.', blunder: 'You attempt the mano and kiss her hand instead. Lola is delighted, but it was not the mano.' },
  { id: 'kain-tayo', am: 'kain tayo', roman: 'kain tayo!', means: 'let’s eat! (said as an invitation to anyone nearby)', fits: ['dinner', 'stranger', 'brother', 'noche-buena'], land: '“Kain tayo!” you call to the neighbor. He laughs, says “sige,” and actually sits down.', blunder: 'You say “kain tayo” to a stranger on the jeepney while eating chips. He takes some.' },
  { id: 'busog', am: 'busog na ako', roman: 'busog na ako', means: 'I’m full (nobody will believe you)', fits: ['dinner', 'mother', 'noche-buena'], land: '“Busog na po ako.” Tita accepts it, for once. You have learned the magic word.', blunder: '“Busog na ako,” you say, and they serve you more, because they did not believe you.' },
  { id: 'sige', am: 'sige', roman: 'sige', means: 'okay / go ahead / sure', fits: ['partner', 'brother', 'market'], land: '“Sige, sige.” You sound like a tito now.', blunder: '“Sige,” you agree. You have agreed to sing at the videoke. First.' },
  { id: 'ingat', am: 'ingat', roman: 'ingat!', means: 'take care! (the goodbye)', fits: ['stranger', 'vendor', 'partner'], land: '“Ingat!” “Ingat din!” A goodbye that feels like a hug.', blunder: 'You say “ingat” as a hello. It sounds like a warning.' },
  { id: 'mahal-kita', am: 'mahal kita', roman: 'mahal kita', means: 'I love you (and “mahal” also means expensive)', fits: ['partner'], land: '“Mahal kita.” Your partner covers their face, then looks at you for a long time.', blunder: 'You tell the market vendor his mangoes are “mahal kita.” You have just told him you love him. Expensively.' },
  { id: 'kumusta', am: 'kumusta?', roman: 'kumusta?', means: 'how are you?', fits: ['stranger', 'brother', 'vendor', 'mother'], land: '“Kumusta po?” Ten minutes later you know her whole family history.', blunder: '“Kumusta?” you ask, and then cannot understand a single word of the answer.' },
  { id: 'bahala-na', am: 'bahala na', roman: 'bahala na', means: 'come what may; it’s in God’s hands', fits: ['fight', 'confrontation', 'after-offend', 'partner'], land: '“Bahala na.” Your partner laughs, despite everything: you get it.', blunder: '“Bahala na,” you say about the wedding budget. Your partner does not laugh.' },
  { id: 'nakakahiya', am: 'nakakahiya', roman: 'nakakahiya', means: 'how embarrassing; I’m ashamed (hiya: the social shame everyone avoids)', fits: ['after-offend', 'mother', 'elder'], land: '“Nakakahiya po.” You named your own hiya. Tita softens: you understand the most important word.', blunder: 'You say “nakakahiya” about Tita’s cooking. It meant the cooking is embarrassing.', rude: true },
  { id: 'maligayang-pasko', am: 'Maligayang Pasko', roman: 'Maligayang Pasko', means: 'Merry Christmas', fits: ['noche-buena', 'simbang-gabi', 'mother', 'elder'], land: '“Maligayang Pasko po!” Hugs, and someone puts a parol in your hands.', blunder: 'You say it in September. Actually, here, in September, that is fine.' },
];

const core: CountryPack['scenes'] = {
  dinner: {
    id: 'dinner', archetype: 'family-meal', spec: spec('dinner', 'Sunday lunch at Lola’s', 6, 'everyday', true), setting: 'dinner', props: { label: 'adobo · sinigang · pancit · lechon' },
    endLine: 'Lunch is over. The leftovers are being packed for you in a stack of reused ice-cream tubs.',
    cast: ['partner', 'mother', 'elder', 'brother'],
    intro: 'Sunday lunch at Lola’s house, after Mass: every tita, tito and cousin, and questions that never run out. Sandals line up by the door she mopped this morning. The mother wants you fed, and Lola wants a good look at you. You expect your life to be your own business; here caring for family is called a duty by most, so no question is idle. Answer warmly and the table pulls up a chair. Answer coldly and it pulls up another course.',
    pool: {},
    reward: { etiquette: 'Paggalang', needHonored: 2 },
  },
  coffee: {
    id: 'coffee', archetype: 'hospitality-ritual', spec: spec('coffee', 'The videoke night', 7, 'everyday', true), setting: 'courtyard', props: { label: 'videoke · San Miguel · pulutan' },
    endLine: 'The videoke machine gives you a score of 98. The whole street cheers. You will never know why.',
    cast: ['partner', 'mother', 'brother'],
    intro: 'Videoke on the carport: a rented machine, plastic chairs, a mic that has never been cleaned, and a song book the size of a Bible. Everyone sings. Everyone. The mother wants a duet, the brother wants a rival, and your partner wants you to commit. Tonight is the one place where being good is optional and being brave is required. Pick a song you can survive and sing it with your whole chest. Hide behind the book and the mic will find you anyway. You need not be good; you need only be kind, and loud.',
    pool: {
      family: false,
      challenges: [
        { by: 'brother', id: 'mic', text: 'The brother hands you the mic. The whole family has gone quiet. They have chosen your song.', expects: ['show-off', 'joke', 'defer'], bonus: { standing: { brother: 9, mother: 5 } }, penalty: { standing: { brother: -4 } }, goodText: 'You sing. Terribly. With total commitment. You score a 96 and the carport erupts.', badText: 'You pass the mic. A small, collective sigh.' },
        { by: 'mother', id: 'my-way', text: 'Tita hands you the mic and a song you have never heard. You announce, “I know this one.”', expects: ['ask-theirs', 'defer', 'joke'], bonus: { standing: { mother: 7 } }, penalty: { standing: { mother: -3 } }, goodText: 'You ask her to start it with you. You are still terrible. She is not. The carport lets you finish.', badText: 'You belt it alone, sure of every word. You know about half of them. The carport studies the floor.' },
        { by: 'mother', id: 'pulutan', text: 'Tita brings out sisig and chicharon, and watches you eat between songs.', expects: ['compliment', 'speak', 'defer'], bonus: { standing: { mother: 6 } }, penalty: { standing: { mother: -3 } }, goodText: '“Sarap!” you say. That is the word. She brings more.', badText: 'You ask what part of the pig sisig is. She tells you.' },
      ],
      ambient: [
        { by: 'brother', text: 'sings a ballad with his whole soul and his eyes closed. It is genuinely moving.', deltas: { spirit: 1 } },
        { by: 'partner', text: 'pulls you up for a duet of a song you do not know. You make up the words.', deltas: { loveYou: 3 } },
        { by: 'mother', text: 'films everything for the family group chat.', deltas: {} },
      ],
    },
    hidden: ['inside-joke', 'hold-hands'],
    reward: { etiquette: 'Pakikisama', needHonored: 2 },
  },
  market: {
    id: 'market', archetype: 'market', spec: spec('market', 'The palengke', 7, 'everyday', true), setting: 'market', props: { label: 'Quiapo palengke' },
    endLine: 'You leave the palengke with mangoes, a fish you cannot name, and a suki of your own.',
    cast: ['partner', 'vendor', 'stranger'],
    intro: 'The palengke: wet market, dry goods, a thousand stalls under tin roofs. Every vendor calls you “ma’am” or “sir” or “beautiful” or “boss.” They want a sale, your partner wants you at ease, and a stranger or two may stop to help. How you treat people who owe you nothing says a great deal. Back home you trust a smile on sight; here trust is earned, so a vendor who calls you “boss” is making an offer of friendship. Smile, ask, and you may earn a suki. Haggle with a scowl and you earn only the mango.',
    pool: {
      family: false,
      challenges: [
        { by: 'vendor', id: 'suki', text: 'The fruit vendor offers you a price for mangoes. You could become her suki, her regular. That takes loyalty.', expects: ['joke', 'speak', 'ask-theirs'], bonus: { standing: { vendor: 8 }, language: 2 }, penalty: { standing: { vendor: -2 } }, goodText: 'You promise to come back. She calls you “suki” and slips in two extra mangoes.', badText: 'You walk off to compare prices. She shrugs. There are other foreigners.' },
        { by: 'stranger', id: 'jeepney', text: 'Your hands are full and a student offers to help you work out which jeepney goes home.', expects: ['share-true', 'ask-theirs', 'joke'], bonus: { standing: { stranger: 10 } }, penalty: { standing: { stranger: -2 } }, goodText: 'You admit you are lost. They ride with you two stops out of their way.', badText: 'You say you are fine. You are on a jeepney to Cubao.' },
        { by: 'stranger', id: 'church-choir', text: '“You sing at the videoke, right? I saw. Our parish choir needs voices. Join us?”', expects: ['share-true', 'ask-theirs', 'compliment', 'joke'], bonus: { standing: { stranger: 12 }, language: 3 }, penalty: { standing: { stranger: -5 } }, goodText: 'You say yes. A choir: a world of your own here.', badText: 'You say “maybe next time.” They smile. Next time does not come.' },
      ],
      ambient: [
        { by: 'partner', text: 'haggles over dried fish in rapid Tagalog. You catch “ate” and “sige.”', deltas: { language: 1 } },
        { by: 'vendor', text: 'calls you “Joe.” Every foreigner is Joe. You are Joe now.', deltas: { spirit: -1 } },
        { by: 'partner', text: 'buys you a cup of taho from a man with two buckets on a pole.', deltas: { loveYou: 2 } },
      ],
    },
    hidden: ['inside-joke', 'hold-hands'],
    reward: { friend: 'the parish choir', needHonored: 2 },
  },
  shimagle: {
    id: 'shimagle', archetype: 'elders-negotiation', spec: spec('shimagle', 'The pamamanhikan', 8, 'tense', true), setting: 'dinner',
    endLine: 'Whatever was agreed, you have been fed twice, and Lola blesses the plan anyway.',
    cast: ['advocate', 'elder', 'mother', 'brother'],
    intro: 'The pamamanhikan: your side formally visits the family to ask for the hand, bringing food, and both families agree the wedding plans. Your stand-in tito speaks for your family. The mother wants a sign that you will be kind, Lola wants to approve, and the brother wants to see the food. Tonight the two families decide whether they are strangers or kin. Let your tito speak and eat what you are given, and the date is set. Interrupt, and the plan waits. You are among people who already want it to work.',
    forbidden: { moves: ['joke', 'flirt', 'show-off', 'share-yours', 'hold-hands', 'inside-joke'], except: ['advocate'], text: 'You speak over Lola. Your stand-in tito clears his throat at you, loudly, twice.' },
    pool: {
      family: false,
      challenges: [
        { by: 'elder', id: 'mano', text: 'You arrive. Lola is seated in the place of honor. She holds out her hand, and waits.', expects: ['defer', 'speak'], bonus: { standing: { elder: 10, mother: 4 } }, penalty: { standing: { elder: -8 } }, goodText: 'You bow and take her hand to your forehead: mano po. She beams. It has started well.', badText: 'You shake her hand. Firmly. Like a business deal. The room notices.' },
        { by: 'mother', id: 'church', text: 'Tita asks, warmly and immediately, which parish the wedding will be in.', expects: ['defer', 'ask-theirs'], bonus: { standing: { mother: 9 } }, penalty: { standing: { mother: -8 } }, goodText: 'You ask which church she was married in. That one, then. She cries a little.', badText: 'You say you were thinking of a beach wedding. Lola makes the sign of the cross.' },
        { by: 'brother', id: 'abroad', text: 'The brother asks whether you will live here or take his sibling abroad. He is really asking who will help the family.', expects: ['share-true', 'defer'], bonus: { standing: { brother: 8 }, suspicion: -2 }, penalty: { standing: { brother: -6 } }, goodText: 'You answer honestly, and say the family stays family wherever you live. He relaxes.', badText: 'You say you have not thought about it. He has. A lot.' },
        { by: 'advocate', id: 'brief', text: 'Your stand-in tito whispers: “Give me one true thing about why you love their child. I’ll make it sound like a homily.”', expects: ['share-true', 'compliment'], bonus: { standing: { advocate: 10, elder: 4, mother: 4 } }, penalty: { standing: { advocate: -4 } }, goodText: 'You tell him. He makes it a homily. Tita reaches for a tissue.', badText: 'You shrug. He tells a long story about your excellent appetite.' },
      ],
      ambient: [
        { by: 'elder', text: 'tells the story of how she met Lolo, during the war. Everyone has heard it. Everyone listens.', deltas: {} },
        { by: 'mother', text: 'opens the boxes of food your side brought, one by one, assessing.', deltas: {} },
        { by: 'advocate', text: 'and the brother discover they went to rival schools. A friendly war breaks out.', deltas: { language: 1 } },
      ],
    },
    hidden: ['inside-joke', 'hold-hands', 'flirt'],
    reward: { approval: true, needHonored: 3, needFamily: 50 },
  },
  fight: fightScene('Tagalog', ['goes quiet, and then texts their sister in the next room.', 'says “okay lang” in a voice that is not okay lang.']),
  wedding: {
    id: 'wedding', archetype: 'wedding', spec: spec('wedding', 'The church wedding', 10, 'high', true), setting: 'wedding', sets: 'married',
    endLine: 'Married. Covered in pinned money from the money dance. The lechon is gone. You are family now.',
    cast: ['partner', 'mother', 'elder', 'brother'],
    intro: 'A Catholic wedding: the veil and the cord laid over you both, thirteen coins (the arrhae) for a shared life, and then the reception, where guests pin money on you for the money dance. The mother wants you steady, Lola wants you blessed, the brother wants you dancing, and your partner wants you close. Today two families become one. Back home a church wedding is one choice among many; here religion is very important to most people, so the vows are the heart of the day. Say them plainly and the party is yours. Rush them, and the pews notice. Ten actions.',
    pool: {
      family: false,
      challenges: [
        { by: 'elder', id: 'cord', text: 'Lola and Lolo’s generation are the sponsors: she lays the cord over your shoulders, a loop around you both.', expects: ['defer', 'share-true'], bonus: { standing: { elder: 10, mother: 6 }, loveThem: 4 }, penalty: { standing: { elder: -8 } }, goodText: 'You bow so she can reach. She pats your cheek afterward. Bound, and blessed.', badText: 'You stand up straight. She cannot reach. Someone finds her a chair.' },
        { by: 'brother', id: 'money-dance', text: 'The money dance. The brother pins a bill on you, then grins and pins ten more. The cousins line up.', expects: ['show-off', 'joke', 'defer'], bonus: { standing: { brother: 8, mother: 5 }, loveThem: 4 }, penalty: { standing: { brother: -4 } }, goodText: 'You dance with every tita in the line. You end up looking like a money tree.', badText: 'You stop after one song. The line of titas is still there.' },
        { by: 'partner', id: 'video-call', text: 'Your family back home is on a video call, asking why people are pinning money on you.', expects: ['share-yours', 'ask-theirs', 'share-true'], bonus: { loveThem: 4, standing: { mother: 4 } }, penalty: { spirit: -4 }, goodText: 'You turn the phone around. Both families wave. Tita invites your whole family to Christmas.', badText: 'You hang up “to explain later.” You do not explain later.' },
        { by: 'mother', id: 'arrhae', text: 'At the altar, you pour the thirteen coins into your partner’s hands. Tita is watching from the front pew, already crying.', expects: ['defer', 'share-true', 'speak'], bonus: { standing: { mother: 10 }, loveThem: 3 }, penalty: { standing: { mother: -10 } }, goodText: 'You do it slowly, with a promise. Not a single coin drops. Tita sobs openly.', badText: 'You drop two coins. They roll under the pews. The ring bearer chases them.' },
      ],
      ambient: [
        { by: 'mother', text: 'cries from the moment the music starts and does not stop.', deltas: {} },
        { by: 'elder', text: 'tells you to have babies soon. Before the cake.', deltas: {} },
        { by: 'partner', text: 'squeezes your hand. “We did it,” they whisper.', deltas: { loveYou: 3 } },
        { by: 'brother', text: 'gives a speech. Everyone laughs. Later you learn it was about you, and the videoke.', deltas: {} },
      ],
    },
    hidden: ['inside-joke', 'hold-hands'],
  },
  confrontation: confrontationScene(),
};

export const PHILIPPINES: CountryPack = {
  id: 'philippines',
  name: 'the Philippines',
  city: 'Manila',
  airport: 'NAIA',
  colors: [0x0038a8, 0xce1126, 0xfcd116],
  roles: { mother: 'tita', elder: 'lola', brother: 'kuya' },
  advocate: { title: (n) => `Tito ${n}`, label: 'your stand-in tito' },
  lang: {
    name: 'Tagalog',
    move: 'Try Tagalog',
    words,
    mistranslations: [
      { said: 'She asked when you will start sending money home, like the cousins do.', told: 'She says you are very handsome.' },
      { said: 'He asked if you were married before, in your country.', told: 'He asks how the flight was.' },
      { said: 'She asked if your parents are paying for the wedding.', told: 'She asks if you like the lechon.' },
    ],
    softenings: ['Your partner translates: “She says you look… healthy.” She said fat. It is a compliment here.', 'Your partner translates: “He says welcome.” He said several things about your height.'],
    insidePhrases: ['the song I knew', 'Joe, for short', 'a Lola-sized portion', 'okay lang, love', 'bahala na, babe'],
  },
  flavor: {
    foreigner: 'Kano', staple: 'rice', secretTown: 'Cebu', exportBiz: 'dried mango export business',
    community: 'the parish', wiseFigure: 'Tandang Sora', papers: 'Tagalog',
  },
  arrival: (p) => `Week 1. You landed at NAIA this morning into a wall of heat. ${p} met you with a sign, a hug, and nine members of the family who all wanted to come.`,
  family: {
    feed: { id: 'plate', text: 'Tita piles your plate with rice and three kinds of meat. “Kain pa!” Eat more. Everyone watches you.', expects: ['defer', 'compliment', 'speak'], bonus: { standing: { mother: 8 }, loveThem: 3 }, penalty: { standing: { mother: -8 } }, goodText: 'You eat all of it, with a spoon and fork, the right way. Tita announces you are “one of us.”', badText: 'You leave rice on your plate. Lola looks at the rice. The rice looks at you.' },
    story: { id: 'tandang-sora', text: 'Lola starts the story of Tandang Sora, the old woman who hid and fed the revolutionaries, watching to see if you care.', expects: ['ask-theirs'], bonus: { standing: { elder: 7 }, language: 3 }, penalty: { standing: { elder: -3 } }, goodText: 'You ask how old she was. Eighty-four. Lola’s eyes light up: she is seventy-nine, so there is time.', badText: 'You check your phone. Lola finishes the story for the grandchildren instead.' },
    moneyQ: { id: 'money-question', text: '“So,” says the kuya, “in America, how much do nurses make? Just asking. For a friend.”', expects: ['share-true', 'ask-theirs'], bonus: { suspicion: -2, standing: { brother: 4 } }, penalty: { suspicion: 4 }, goodText: 'You answer honestly and ask about his own plans. It becomes a real talk.', badText: 'You change the subject. He smiles. He will ask again.' },
    translate: 'says something long and warm in Tagalog. Your partner translates: “She says welcome.” Everyone laughs. It was not just welcome.',
  },
  cuts: cutsFor('philippines'),
  scenes: core,
  holidays: [
    { id: 'undas', name: 'Undas', week: 10, when: 'November 1–2, 2026', blurb: 'All Saints’ and All Souls’: families spend the night at the cemetery with their dead: candles, food, cards, even music.', scene: holiday('undas', 'Undas', 7, 'altar', ['partner', 'mother', 'elder', 'brother'],
      'Undas. The whole family camps at Lolo’s grave overnight: candles, a picnic, card games, and stories about him. It is not sad. It is a reunion that includes the dead. The mother wants you at the table, the brother wants you in the card game, and Lola wants you to know Lolo. Tonight shows whether you can be glad in a place most visitors whisper. Back home a cemetery is quiet; here religion is very important to most people, and the night is a family gathering with a longer guest list. Tell a story of your own and you are in. Whisper at the edge and they will wave you over.', 'The candles burn down. You know Lolo now, a little: his jokes, his temper, his adobo.',
      [
        { by: 'elder', id: 'lolo', text: 'Lola lights a candle for Lolo, and asks if you want to light one too.', expects: ['defer', 'ask-theirs', 'share-true'], bonus: { standing: { elder: 10 }, spirit: 2 }, penalty: { standing: { elder: -5 } }, goodText: 'You light it, and ask what he was like. She talks until midnight.', badText: 'You say you didn’t know him. She lights it herself.' },
        { by: 'brother', id: 'pusoy', text: 'The cousins are playing cards on top of a neighbor’s tomb. They deal you in.', expects: ['joke', 'show-off', 'defer'], bonus: { standing: { brother: 8 } }, penalty: { playerPride: 3 }, goodText: 'You lose every hand, cheerfully. They decide you are lucky to have around.', badText: 'You say playing cards in a cemetery feels wrong. The cousins pause, puzzled.' },
      ]) },
    { id: 'simbang-gabi', name: 'Simbang Gabi', week: 17, when: 'December 16–24, 2026', blurb: 'Nine dawn Masses before Christmas. Complete all nine, the saying goes, and your wish comes true. Afterward: bibingka and puto bumbong.', scene: holiday('simbang-gabi', 'Simbang Gabi', 7, 'street', ['partner', 'mother', 'stranger'],
      'Simbang Gabi: Mass at 4:30 in the morning, for nine days. The church is full, parols glow in every window, and outside the vendors are already cooking bibingka. The mother wants a companion, a stranger wants to share the wish, and your partner wants you to see why. Showing up before dawn tells a family you mean it. Back home you might hit snooze; here most people attend services every week, so a dawn Mass is only an early one. Come, and the bibingka is your reward. Sleep through it, and the wish waits for you.', 'Nine dawns. You made a wish. You are not saying what it was.',
      [
        { by: 'mother', id: 'nine', text: 'Tita asks, at the fourth dawn, if you will complete all nine. Her wish depends on it, somehow.', expects: ['defer', 'share-true'], bonus: { standing: { mother: 9 } }, penalty: { standing: { mother: -4 } }, goodText: 'You promise all nine, and keep it. She holds your arm walking out each morning.', badText: 'You say you might sleep in. She takes it as information.' },
        { by: 'stranger', id: 'bibingka', text: 'The bibingka vendor sees you shivering at dawn and hands you one, hot, before you have even paid.', expects: ['compliment', 'speak', 'ask-theirs'], bonus: { standing: { stranger: 10 }, language: 2 }, penalty: {}, goodText: 'You thank her in Tagalog. She saves you one every morning after.', badText: 'You pay quickly and leave. She waves anyway.' },
      ]) },
    { id: 'noche-buena', name: 'Noche Buena', week: 18, when: 'December 24, 2026', blurb: 'The Christmas Eve feast after midnight Mass: ham, queso de bola, lechon, and every relative in the country.', scene: holiday('noche-buena', 'Noche Buena', 8, 'feast', ['partner', 'mother', 'elder', 'brother'],
      'Noche Buena, after midnight Mass. The table holds a whole ham, a red ball of Edam cheese, lechon, spaghetti with hot dogs in it, and forty relatives. Christmas here started in September. This is the peak. The mother wants you eating, the elder wants you introduced, and the brother wants you in the family photograph. Tonight the question is not whether you will be fed. Eat what you are given, ask who everyone is, and be photographed in terrible light. Skip a dish and the dish will follow you. You are family by now; the ham simply agrees.', 'Maligayang Pasko. It is three in the morning and nobody is going to bed.',
      [
        { by: 'elder', id: 'mano-pasko', text: 'The little cousins line up to mano Lola, and get a crisp bill each. Then they turn and line up in front of you.', expects: ['joke', 'defer', 'speak'], bonus: { standing: { elder: 8, brother: 4 } }, penalty: { standing: { elder: -4 } }, goodText: 'You bless each of them and hand out new bills. You are a ninong now. To everyone.', badText: 'You have no cash. Twelve small faces register this.' },
        { by: 'mother', id: 'spaghetti', text: 'Tita serves the Filipino spaghetti: sweet sauce, hot dogs, cheese. She watches your face.', expects: ['compliment', 'speak', 'defer'], bonus: { standing: { mother: 8 } }, penalty: { standing: { mother: -4 } }, goodText: 'You have seconds. It is honestly great. She was ready to be offended and now cannot be.', badText: 'You ask why there is sugar in it. A culinary war almost begins.' },
      ], { props: { label: 'hamon · queso de bola · lechon · spaghetti' }, ambient: ['partner|gives you a little parol they made as a kid. “For our first Christmas.”|love'] }) },
    { id: 'new-year', name: 'Bagong Taon', week: 19, when: 'December 31, 2026', blurb: 'New Year’s Eve: twelve round fruits for luck, polka dots, coins in your pockets, and jumping at midnight to grow taller.', scene: holiday('new-year', 'Bagong Taon', 7, 'courtyard', ['partner', 'mother', 'brother'],
      'New Year’s Eve. Twelve round fruits on the table, for twelve months of money. Everyone is in polka dots. At midnight, you jump: it makes you taller, apparently. The mother wants you in polka dots, the brother wants you jumping highest, and your partner wants a midnight with you in it. Tonight asks only that you believe in luck, even briefly. Jump with the crowd and the year starts tall. Stand still and it starts as it was. Nobody checks your height.', 'Happy New Year. You jumped. You are, the brother insists, a centimeter taller.',
      [
        { by: 'brother', id: 'jump', text: 'Midnight. The kuya grabs your arm: “JUMP!”', expects: ['show-off', 'joke', 'defer'], bonus: { standing: { brother: 8 }, loveThem: 2 }, penalty: { playerPride: 3 }, goodText: 'You jump higher than anyone. The kids decide you are now a giant.', badText: 'You are too slow. The kids are concerned for your height.' },
        { by: 'mother', id: 'fruits', text: 'Tita asks you to count the twelve round fruits. There are eleven. Someone has to go out and find one more.', expects: ['defer', 'ask-theirs', 'joke'], bonus: { standing: { mother: 8 } }, penalty: { standing: { mother: -3 } }, goodText: 'You go, at 11:40 pm, and come back with a grape. A whole bunch, to be safe. A hero.', badText: 'You say eleven months of luck is still pretty good. She does not agree.' },
      ]) },
    { id: 'holy-week', name: 'Semana Santa', week: 31, when: 'March 21–28, 2027', blurb: 'Holy Week: the country stops. Families read the Pasyon aloud, visit seven churches on Thursday, and keep the Friday fast.', scene: holiday('holy-week', 'Semana Santa', 7, 'altar', ['partner', 'mother', 'elder'],
      'Holy Week. The malls close, the streets go quiet, and on Thursday the family visits seven churches, the Visita Iglesia. Lola is chanting the Pasyon at home, in a rhythm you will hear in your sleep. The mother wants you walking, Lola wants you listening, and your partner wants you to feel what stillness means here. Back home a quiet week is a vacation; here God is far more important in daily life, so the quiet is the point. Walk the seven churches, and Lola remembers. Skip them for the beach, and she remembers that too, kindly.', 'Easter morning. The family is at the salubong at dawn. Lent is over, and so is your diet of fish.',
      [
        { by: 'elder', id: 'pasyon', text: 'Lola is chanting the Pasyon, the passion story, and holds out the book for you to read a verse.', expects: ['defer', 'speak'], bonus: { standing: { elder: 10 } }, penalty: { standing: { elder: -4 } }, goodText: 'You read it, slowly, mangling every vowel. She corrects you, gently, and lets you read another.', badText: 'You decline. She keeps chanting. You listen, at least.' },
        { by: 'mother', id: 'visita', text: 'Tita asks if you will come for the Visita Iglesia: seven churches, in one long hot evening.', expects: ['defer', 'ask-theirs'], bonus: { standing: { mother: 9 } }, penalty: { standing: { mother: -4 } }, goodText: 'You walk all seven. She prays in each one. At the seventh, she prays for you.', badText: 'You say four is enough. Tita does three more alone.' },
      ], { reward: { etiquette: 'Kuwaresma', needHonored: 1, needFlag: 'fasted' } }) },
  ],
  tabooEtiquettes: ['Paggalang', 'Pakikisama'],
  fast: {
    from: 25, to: 31, name: 'Lent', etiquette: 'Kuwaresma',
    prompt: (p) => `Lent: ${p}’s family gives up meat on Fridays and fasts on Good Friday. Lola keeps it strictly. Nobody expects the foreigner to. Lola will notice if you do. You may think of it as a diet. Here religion is very important to most people, and the fast is part of it.`,
    yes: 'You give up meat on Fridays with them. Lola notices, and serves you the best fish.',
    no: 'You won’t, but you keep the meat out of Lola’s sight on Fridays. She appreciates the effort.',
  },
  season: { from: 44, to: 52, arrives: 'Typhoon season. Rain for days, brownouts, and everyone indoors together. A good time to have friends.', lonely: 'A typhoon closes the city for three days. You have nobody to text.' },
  notes: { 2: 'It is September: the “ber months.” Christmas songs are already playing in every mall. Christmas here lasts four months.', 24: 'Lent is coming. Lola is already planning the Holy Week.', 52: 'A whole year in Manila. The cameras are setting up for the Tell-All.' },
  fights: {
    children: { title: 'A big family, soon', setup: (p) => `${p} wants four children. Starting right after the wedding. Lola has already blessed the nursery, which is currently your office. It is only the two of you, and what is at stake is the shape of your life. You had a five-year plan; it had no nursery in it. Here, most people call children a duty to society, so ${p} is not hinting; ${p} is asking. Listen first, and you may agree on the timing. Flinch, and you will agree on nothing.`, value: ['Family', 'Freedom', 'Independence'] as Value[], basis: 'children' }, // 82% vs US 10%: having children is a duty to society (Q37)
    money: { title: 'The padala', setup: (p) => `${p} has been sending a third of their salary home every month. To Tita. Since before you met. It never came up. Tonight it is only the two of you, and trust is the question, not cash. You assumed “what is mine is yours” also covered Tita. Here, most people call caring for family a duty, and ${p} may not have seen the padala as news. Ask what it means, and you can plan together. Accuse, and you will have only the argument.`, value: ['Independence', 'Generosity', 'Family'] as Value[], basis: 'family' }, // child's duty to care for parents 83% (Q38)
    faith: { title: 'The Church', setup: (p) => `${p} says you need to be baptized Catholic before the wedding. Tita has already spoken to the priest. Tonight is about what ${p} holds sacred, and whether you can honor it without pretending. Back home, faith is easy to leave at the door. Here, religion is very important to most people, and most attend services every week. You have a speech about freedom ready. It is a good speech, and the wrong first sentence. Ask what the baptism means to ${p}, and you may find a way through.`, value: ['Faith', 'Tradition', 'Honesty'] as Value[], basis: 'faith' },
    home: { title: 'Living with Lola', setup: (p) => `${p} says you will live in Lola’s house after the wedding, with Tita and the cousins, “just until we save.” Nobody has said how long that is. It is only the two of you tonight, and the question is where home begins. You assumed a grown-up gets their own door. Here, most people call caring for family a duty, so the door is shared. Ask what “until we save” means in months, and the plan can have an end. Shout, and you win the argument and lose the evening.`, value: ['Independence', 'Family', 'Respect'] as Value[], basis: 'family' },
  },
  wise: { title: 'Brave as Tandang Sora', verdicts: ['You saw clearly, fed everyone anyway, and walked away with your head up. Tandang Sora would approve.', 'Not the love story you came for. The one you needed.'] },
  tellall: { welcome: 'fifty-two weeks in Manila', flightHome: 'Some love stories end at NAIA. This one did.', holiday: 'The videoke score of 98. We still don’t know how.' },
  map: mapFrom('Lola’s barangay, Manila', [
    '111111111111',
    '1Y000000D001',
    '1000110000H1',
    '1C001100P001',
    '100000000001',
    '144000000S01',
    '144001110001',
    '10F001110001',
    '1000W000X001',
    '100000000441',
    '11111M111111',
  ], { 0: 0xc9b98a, 2: 0x3a7d44, 3: 0x2b6cb0, 4: 0x4c9a3f, 5: 0xb5835a }),
  stings: {
    mother: ['“My niece married a doctor from Australia. He sends money every month.”'],
    brother: ['“The Kano always cry at the airport the first time.”'],
  },
};
