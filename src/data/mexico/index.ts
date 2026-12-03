import type { CountryPack } from '../pack';
import type { Word } from '../../core/language';
import type { Value } from '../../core/characters';
import { spec, fightScene, confrontationScene, mapFrom, holiday } from '../shared';
import { cutsFor } from '../cuts';

/*
 * Mexico, from WVS Wave 7 (2018, n = 1,741):
 * - family very important for 97% (Q1); 93% want to make their parents proud (Q27)
 * - religion very important for 51% (Q6); importance of God 8.6 / 10 (Q164)
 * - 53% say it is a problem if a wife earns more than her husband (Q35), US 10%: the earning fight
 * - 48% never discuss politics with friends (Q200): politics is a risky joke
 * - 24% trust people of another nationality (Q63): the family starts wary
 * - children a duty to society: 33% (Q37), US 10%
 */

const words: Word[] = [
  { id: 'hola', am: '¡Hola!', roman: 'hola', means: 'hello', fits: ['market', 'stranger', 'vendor', 'partner'], land: '“¡Hola!” They answer in a burst of Spanish you only half catch, delighted.', blunder: 'Your fifth “¡hola!” of the evening. They nod. They have heard it.' },
  { id: 'gracias', am: 'Gracias', roman: 'gracias', means: 'thank you', fits: ['dinner', 'coffee', 'mother', 'posadas'], land: '“Muchas gracias,” you say, and mean it. The abuela pats your arm.', blunder: 'You say “gracias” to the dog. The cousins will remember this.' },
  { id: 'provecho', am: '¡Provecho!', roman: 'provecho', means: 'enjoy your meal (said to anyone eating)', fits: ['dinner', 'reyes', 'mother'], land: 'You say “¡provecho!” to the whole table as you sit. Everyone answers “¡gracias!” You belong a little more.', blunder: 'You say “¡provecho!” to a man eating alone at the next stall. He thanks you, puzzled but pleased.' },
  { id: 'mande', am: '¿Mande?', roman: 'mande', means: 'pardon? (the polite Mexican way)', fits: ['elder', 'mother', 'shimagle'], land: 'You answer the abuelo with “¿mande?” instead of “¿qué?”. His eyebrows go up. Someone taught you well.', blunder: 'You say “¿mande?” to a parrot. The parrot does not repeat itself.' },
  { id: 'con-permiso', am: 'Con permiso', roman: 'con permiso', means: 'excuse me (passing, leaving the table)', fits: ['coffee', 'elder', 'wedding'], land: '“Con permiso,” you murmur as you leave the table. The tías approve in unison.', blunder: 'You say “con permiso” and then don’t go anywhere. Everyone waits.' },
  { id: 'rico', am: '¡Está bien rico!', roman: 'está bien rico', means: 'it’s delicious', fits: ['dinner', 'mother', 'reyes', 'posadas', 'market', 'vendor'], land: '“¡Está bien rico!” The abuela serves you a second plate before you can stop her. Worth it.', blunder: 'You call the coffee “bien rico” three times. They start to worry about you.' },
  { id: 'que-padre', am: '¡Qué padre!', roman: 'qué padre', means: 'how cool!', fits: ['brother', 'market', 'grito'], land: '“¡Qué padre!” The cousin grins: you talk like a local now.', blunder: 'You say “¡qué padre!” at a funeral mass. Literally “how father.” Nobody laughs. Yet.' },
  { id: 'salud', am: '¡Salud!', roman: 'salud', means: 'cheers! (and bless you)', fits: ['wedding', 'grito', 'posadas'], land: '“¡Salud!” Glasses clink all the way down the table.', blunder: 'You shout “¡salud!” during grace. It was not a toast.' },
  { id: 'andale', am: '¡Ándale!', roman: 'ándale', means: 'come on! / that’s it!', fits: ['market', 'brother', 'vendor'], land: '“¡Ándale!” you tell the vendor, counting out a fair price. He laughs and wraps it up.', blunder: '“¡Ándale!” you urge the abuelo up the church steps. He is ninety-one.' },
  { id: 'te-quiero', am: 'Te quiero', roman: 'te quiero', means: 'I love you (the everyday kind)', fits: ['partner'], land: '“Te quiero,” you whisper. They pretend to be annoyed you said it in front of the tías.', blunder: 'You tell your suegra “te amo” instead of “te quiero.” Wrong kind of love. The tías will be talking about this for weeks.' },
  { id: 'ya', am: '¡Ya!', roman: 'ya', means: 'enough! / stop!', fits: ['market', 'vendor'], land: '“¡Ya, ya!” you tell the vendor, walking away. He calls you back with a real price.', blunder: '“¡Ya!” you tell the abuela as she serves you more. The table goes silent. Nobody tells the abuela “ya.”', rude: true },
  { id: 'perdon', am: 'Perdón', roman: 'perdón', means: 'sorry', fits: ['after-offend', 'fight', 'confrontation'], land: '“Perdón.” Just that, quietly, in their language. It lands harder than any speech.', blunder: 'You apologize for something nobody minded. Now they wonder what you did.' },
];

const core: CountryPack['scenes'] = {
  dinner: {
    id: 'dinner', archetype: 'family-meal', spec: spec('dinner', 'Sunday comida', 6, 'everyday', true), setting: 'dinner', props: { label: 'mole · arroz · tortillas · agua de jamaica' },
    endLine: 'The comida is over. The sobremesa will go on for hours without you.',
    cast: ['partner', 'mother', 'elder', 'brother'],
    intro: 'Sunday comida at the abuelo’s house: three generations, one table, and a mole that took two days. Everyone will answer back.',
    pool: {
      challenges: [
        // Reversal on purpose. Mexico News Daily 2019: about 8 in 10 Mexicans drink bottled water, and Mexico leads per-capita consumption. The joke is the player reaching for the tap. Not a WVS claim. No shoes hook: Cultural Atlas lists no shoes-off custom.
        { id: 'purified-water', by: 'mother',
          text: 'The mother pours you a glass from the big jug of purified water. You, out of habit, are already holding a glass under the kitchen tap.',
          expects: ['defer', 'joke'],
          bonus: { standing: { mother: 6 } },
          penalty: { standing: { mother: -3 } },
          goodText: 'You put the glass down, say “gracias,” and take hers. She pats your arm. A glass of water, and you already belong a little more.',
          badText: 'You fill the glass from the tap, “just like home.” Everyone watches the glass. Everyone watches you. For a long time.' },
      ],
      ambient: [
        // US fact: Health & Fitness Association, grade C, gym membership. The brother is curious. No host-country claim. Comida, because the market cast has no brother.
        { by: 'brother', text: 'asks what a treadmill is, then why you pay for it, then why you walk on it indoors, then looks out the window at the street.', deltas: {} },
      ],
    },
    reward: { etiquette: 'Respeto', needHonored: 2 },
  },
  coffee: {
    id: 'coffee', archetype: 'hospitality-ritual', spec: spec('coffee', 'The sobremesa', 7, 'everyday', true), setting: 'courtyard', props: { label: 'café de olla · pan dulce' },
    endLine: 'The café de olla is gone. The sobremesa is not over. It is never over.',
    cast: ['partner', 'mother', 'elder'],
    intro: 'The sobremesa: after the meal, nobody leaves the table. Coffee with cinnamon, pan dulce, and talk for hours. Getting up early is the rude part.',
    pool: {
      family: false,
      challenges: [
        { by: 'mother', id: 'concha', text: 'She pushes the basket of pan dulce toward you and waits to see which you choose.', expects: ['ask-theirs', 'compliment'], bonus: { standing: { mother: 7 } }, penalty: { standing: { mother: -3 } }, goodText: 'You ask which one she likes. A concha, obviously. You take a concha. You have chosen correctly.', badText: 'You say you are not hungry. She takes this personally.' },
        { by: 'elder', id: 'stay', text: 'An hour in, you glance at the door. The abuelo notices, and starts a new story.', expects: ['ask-theirs', 'defer'], bonus: { standing: { elder: 8, mother: 4 } }, penalty: { standing: { elder: -8 } }, goodText: 'You settle back in. The story is long, and wonderful, and involves a horse.', badText: 'You make your excuses. The story stops halfway. It will not be told to you again.' },
        { by: 'mother', id: 'cafe', text: '“Another café de olla?” It is your third. Refusing is an option, technically.', expects: ['defer', 'compliment', 'speak'], bonus: { standing: { mother: 5 } }, penalty: { standing: { mother: -2 } }, goodText: 'You accept. Your heart is racing. She is delighted.', badText: 'You decline. She pours it anyway, for later.' },
      ],
      ambient: [
        { by: 'elder', text: 'tells the story of the earthquake of ’85 again. Everyone knows the ending. Everyone listens.', deltas: {} },
        { by: 'partner', text: 'squeezes your knee under the table: you are doing great.', deltas: { loveYou: 2 } },
        { by: 'mother', text: 'refills cups that are not empty.', deltas: {} },
        // US fact: EPA WaterSense, outdoor use is about 30% of household water, up to 60% in arid regions (grade A). No comparison with Mexico. The question is only about the player's grass.
        { by: 'elder', text: 'asks how much of your family’s land in America is grass nobody eats. You start counting. You stop counting.', deltas: {} },
      ],
    },
    hidden: ['inside-joke'],
    reward: { etiquette: 'Sobremesa', needHonored: 2 },
  },
  market: {
    id: 'market', archetype: 'market', spec: spec('market', 'The tianguis', 7, 'everyday', true), setting: 'market', props: { label: 'Tianguis' },
    endLine: 'You come home from the tianguis with a molcajete, a sunburn, and a story.',
    cast: ['partner', 'vendor', 'stranger'],
    intro: 'The Tuesday tianguis: a street market that appears out of nowhere, sells everything, and is gone by evening. Every vendor has already spotted you.',
    pool: {
      family: false,
      challenges: [
        { by: 'vendor', id: 'price', text: 'The vendor names a price for a hand-carved molcajete. It is roughly the gringo price. He waits, smiling.', expects: ['joke', 'ask-theirs', 'speak'], bonus: { standing: { vendor: 8 }, language: 2 }, penalty: { standing: { vendor: -2 } }, goodText: 'You laugh, counter, laugh again. He throws in a wooden spoon. You are both very pleased.', badText: 'You pay it. He looks almost disappointed. The whole row now knows your face.' },
        { by: 'stranger', id: 'directions', text: 'You are lost between the chiles and a wall of phone cases, and you tell yourself this is a shortcut. A stranger asks, in careful English, where you are going.', expects: ['share-true', 'ask-theirs', 'joke'], bonus: { standing: { stranger: 10 } }, penalty: { standing: { stranger: -2 } }, goodText: 'You admit you are completely lost. They walk you there themselves, chatting the whole way.', badText: 'You insist you know where you are going. You do not.' },
        { by: 'stranger', id: 'exchange', text: '“I want to practice my English. You want to learn Spanish, yes? Intercambio, every Thursday?”', expects: ['share-true', 'ask-theirs', 'compliment', 'joke'], bonus: { standing: { stranger: 12 }, language: 3 }, penalty: { standing: { stranger: -5 } }, goodText: 'You trade numbers. A language exchange: your first friendship here that is yours, not your partner’s.', badText: 'You say “maybe.” They nod politely. The moment passes.' },
        // Custom: Cultural Atlas (Mexican etiquette). Street food is eaten at the stand where you bought it. Grade B, not a WVS claim.
        // REVIEW(native): está bien rico — “this is delicious.” Already in the phrasebook. Confirm regional use. Here it is the food, not a flirt.
        { id: 'taco-stool', by: 'vendor',
          text: 'The taco man slides your plate across and nods at the plastic stool beside his stand. Here, you eat where you bought it, and you eat it now.',
          expects: ['defer', 'speak'],
          bonus: { standing: { vendor: 6 } },
          penalty: { standing: { vendor: -3 } },
          goodText: 'You take the stool and eat, and you say “está bien rico.” The stand’s regulars nod at you.',
          badText: 'You try to carry the plate down the street. He waits, polite and very still, until you walk back.' },
      ],
      ambient: [
        { by: 'partner', text: 'haggles for avocados in rapid Spanish and wins. You understood one word: “no.”', deltas: { language: 1 } },
        { by: 'vendor', text: 'calls “¡Güero! ¡Pásele, pásele!” down the whole aisle.', deltas: { spirit: -1 } },
        { by: 'partner', text: 'buys you an elote with chile and lime without asking. Correctly.', deltas: { loveYou: 2 } },
      ],
    },
    hidden: ['inside-joke', 'hold-hands'],
    reward: { friend: 'an intercambio at the tianguis', needHonored: 2 },
  },
  shimagle: {
    id: 'shimagle', archetype: 'elders-negotiation', spec: spec('shimagle', 'The pedida de mano', 8, 'tense', true), setting: 'courtyard',
    endLine: 'The fathers shake hands. Someone opens the tequila. The mother cries, which is a good sign, probably.',
    cast: ['advocate', 'elder', 'mother', 'brother'],
    intro: 'The pedida de mano: your side formally asks the family for their child’s hand. Your padrino speaks for you. Be respectful, let him lead, and do not make jokes about the abuelo.',
    forbidden: { moves: ['joke', 'flirt', 'show-off', 'share-yours', 'hold-hands', 'inside-joke'], except: ['advocate'], text: 'You interrupt the padrino. The abuelo stares at him as if to ask: did you not explain anything to this person?' },
    pool: {
      family: false,
      challenges: [
        { by: 'brother', id: 'intentions', text: 'The brother asks, very politely, what exactly your intentions are, and how you will support a family.', expects: ['defer', 'share-true'], bonus: { standing: { brother: 8, mother: 4 } }, penalty: { standing: { brother: -8 }, suspicion: 2 }, goodText: 'You answer plainly and let your padrino fill in the rest. The brother nods, slowly.', badText: 'You make a joke about it. Nobody laughs. The brother writes something down. Mentally.' },
        { by: 'elder', id: 'church', text: 'The abuelo asks whether the wedding will be in the church, with padrinos, the lazo and the arras.', expects: ['share-true', 'defer', 'ask-theirs'], bonus: { standing: { elder: 9, mother: 4 } }, penalty: { standing: { elder: -8 } }, goodText: 'You say yes, and ask what the lazo means to him. He explains for ten minutes. He is moved.', badText: 'You hesitate. In this house, that hesitation is loud.' },
        { by: 'mother', id: 'tequila', text: 'The mother pours a toast and watches whether you drink it like a gringo.', expects: ['defer', 'compliment', 'speak'], bonus: { standing: { mother: 7 } }, penalty: { standing: { mother: -4 } }, goodText: 'You sip it slowly and say “¡salud!” to the abuelo first. Perfect.', badText: 'You shoot it and wince. The brother hides a smile.' },
        { by: 'advocate', id: 'brief', text: 'Your padrino leans over: “Tell me one true thing about why you love this family’s child. I will say it better.”', expects: ['share-true', 'compliment'], bonus: { standing: { advocate: 10, elder: 4, mother: 4 } }, penalty: { standing: { advocate: -4 } }, goodText: 'You tell him. He stands and says it in Spanish, slower and grander. The mother reaches for a tissue.', badText: 'You shrug. He sighs and improvises something about your “excellent teeth.”' },
      ],
      ambient: [
        { by: 'elder', text: 'shows your padrino the family photos. All of them. Back to 1952.', deltas: {} },
        { by: 'mother', text: 'brings out a plate of tamales “just in case anyone is hungry.” Everyone is.', deltas: {} },
        { by: 'advocate', text: 'tells a story that makes the abuelo laugh until he coughs. A very good sign.', deltas: { language: 1 } },
      ],
    },
    hidden: ['inside-joke', 'hold-hands', 'flirt'],
    reward: { approval: true, needHonored: 3, needFamily: 50 },
  },
  fight: fightScene('Spanish', ['says “ay, no” at the ceiling, as if the ceiling understands.', 'laughs once, despite themselves, then remembers they are angry.']),
  wedding: {
    id: 'wedding', archetype: 'wedding', spec: spec('wedding', 'The boda', 10, 'high', true), setting: 'wedding', sets: 'married',
    endLine: 'Married. Exhausted. Somebody’s tía has your shoes. The mariachi is still playing.',
    cast: ['partner', 'mother', 'elder', 'brother'],
    intro: 'Your boda: a church mass, then a party with three hundred guests, a mariachi and a DJ, and it will end at dawn. Ten actions. Make them count.',
    pool: {
      family: false,
      challenges: [
        { by: 'elder', id: 'lazo', text: 'At the altar, the padrinos loop the lazo, a rosary cord, around both your shoulders. You are not supposed to move.', expects: ['defer', 'share-true'], bonus: { standing: { elder: 9, mother: 6 }, loveThem: 4 }, penalty: { standing: { elder: -8 } }, goodText: 'You stand perfectly still, bound together, and somehow it means more than you expected.', badText: 'You fidget. The lazo slips. A gasp from the front pew.' },
        { by: 'brother', id: 'vibora', text: 'The víbora de la mar: everyone links hands and runs a chain under you two, standing on chairs. The brother is leading it, fast.', expects: ['joke', 'show-off', 'defer'], bonus: { standing: { brother: 8 }, loveThem: 3 }, penalty: { playerPride: 4 }, goodText: 'You hold on, wobble, survive, and the crowd roars.', badText: 'You climb down. The chain stops. The brother looks thrilled.' },
        { by: 'partner', id: 'video-call', text: 'Your family back home is on a video call, frozen mid-sentence, asking what is going on.', expects: ['share-yours', 'ask-theirs', 'share-true'], bonus: { loveThem: 4, standing: { mother: 4 } }, penalty: { spirit: -4 }, goodText: 'You turn the phone around. Both families wave at each other across a border.', badText: 'You hang up “to call back later.” You do not call back later.' },
        { by: 'mother', id: 'arras', text: 'The thirteen arras coins: you give them to your partner as a promise to provide. The mother watches how you hand them over.', expects: ['compliment', 'share-true', 'defer'], bonus: { standing: { mother: 10 }, loveThem: 3 }, penalty: { standing: { mother: -8 } }, goodText: 'You place them in your partner’s hands like they are made of glass. The mother cries.', badText: 'You drop two. They roll under the altar. The altar boy dives.' },
      ],
      ambient: [
        { by: 'mother', text: 'dances with every single guest, in order of importance.', deltas: {} },
        { by: 'elder', text: 'requests the same song from the mariachi four times. It gets better each time.', deltas: {} },
        { by: 'partner', text: 'squeezes your hand under the table. “We did it,” they whisper.', deltas: { loveYou: 3 } },
        { by: 'brother', text: 'gives a toast. Everyone laughs. You laugh too. Later you learn it was about you.', deltas: {} },
      ],
    },
    hidden: ['inside-joke'],
  },
  confrontation: confrontationScene(),
};



export const MEXICO: CountryPack = {
  id: 'mexico',
  name: 'Mexico',
  city: 'Mexico City',
  airport: 'Benito Juárez',
  colors: [0x006847, 0xf3e6cf, 0xce1126],
  roles: { mother: 'mother', elder: 'abuelo', brother: 'brother' },
  advocate: { title: (n) => `Don ${n}`, label: 'your padrino' },
  lang: {
    name: 'Spanish',
    move: 'Try Spanish',
    words,
    mistranslations: [
      { said: 'She asked when you are going to buy the house next door, for the two of you.', told: 'She says the mole is her mother’s recipe.' },
      { said: 'He asked how much you earn. In dollars. Per month.', told: 'He says you look very healthy.' },
      { said: 'She asked if your parents are paying for the wedding.', told: 'She asks if you like spicy food.' },
    ],
    softenings: ['Your partner translates: “She says you’re very… tall.” She did not say tall.', 'Your partner translates: “He says welcome.” It was a four-minute speech about your haircut.'],
    insidePhrases: ['mi gordo/a', 'the mole emergency', 'a ver, babe', 'güerito/a', 'the tía look', 'the murder podcast'], // player's true-crime habit; see HABIT_STINGS in pride.ts
  },
  flavor: {
    foreigner: 'gringo', staple: 'tortillas', secretTown: 'Guadalajara', exportBiz: 'mezcal export business',
    community: 'the parish fiesta committee', wiseFigure: 'Sor Juana', papers: 'legal Spanish',
  },
  arrival: (p) => `Week 1. You landed at Benito Juárez this morning. ${p} met you with flowers… and the whole family, holding a banner with your name spelled wrong.`,
  family: {
    feed: { id: 'abuela-plate', text: 'The mother puts a second plate of mole in front of you before you have finished the first. “Come, come. You are too thin.”', expects: ['defer', 'compliment', 'speak'], bonus: { standing: { mother: 8 }, loveThem: 3 }, penalty: { standing: { mother: -8 } }, goodText: 'You eat it. All of it. The table cheers. You are, briefly, family.', badText: 'You push it away, proud of how polite you were. The table goes quiet. Your manners were the only ones impressed.' },
    story: { id: 'revolution', text: 'The abuelo begins the story of his grandfather, who rode with Villa. Or near Villa. The details shift. He watches to see if you care.', expects: ['ask-theirs'], bonus: { standing: { elder: 7 }, language: 3 }, penalty: { standing: { elder: -3 } }, goodText: 'You ask about the horse. His eyes light up. The story gets longer, and better.', badText: 'You check your phone. He finishes the story for the others.' },
    moneyQ: { id: 'money-question', text: '“So,” says the brother, “in Gringolandia, how much do you make? Roughly. In dollars.”', expects: ['share-true', 'ask-theirs'], bonus: { suspicion: -2, standing: { brother: 4 } }, penalty: { suspicion: 4 }, goodText: 'You answer honestly and turn it back: what does he dream of? The tension eases.', badText: 'You dodge it. He smiles like he learned something anyway.' },
    translate: 'says something long and warm in Spanish. Your partner translates: “She says welcome.” It was much longer than “welcome.”',
  },
  cuts: cutsFor('mexico'),
  scenes: core,
  holidays: [
    { id: 'grito', name: 'El Grito', week: 4, when: 'September 15–16', blurb: 'Independence night: at 11 p.m. the whole country shouts “¡Viva México!” and the party goes until morning.', scene: holiday('grito', 'El Grito, Independence night', 7, 'street', ['partner', 'brother', 'stranger'],
      'September 15, eleven at night. The plaza is packed, the bells ring, and everyone waits for the Grito: “¡Viva México!” You are expected to shout back.', 'The fireworks are over. Your voice is gone. ¡Viva México!',
      [
        { by: 'brother', id: 'viva', text: 'The Grito comes: “¡Viva México!” Ten thousand people shout back. The brother turns to see if you did.', expects: ['joke', 'speak', 'defer'], bonus: { standing: { brother: 8 }, spirit: 2 }, penalty: { standing: { brother: -4 } }, goodText: 'You yell “¡VIVA!” louder than anyone. The brother hugs you. He has never hugged you.', badText: 'You mouth it. He notices. He always notices.' },
        { by: 'stranger', id: 'pozole', text: 'A family next to you offers you pozole from their pot. Strangers, sharing, because tonight everyone is family.', expects: ['ask-theirs', 'compliment', 'speak'], bonus: { standing: { stranger: 10 }, language: 2 }, penalty: {}, goodText: 'You eat with them and ask about their town. You leave with a new friend’s number.', badText: 'You say no thank you. They shrug and feed someone else.' },
      ], { ambient: ['partner|paints a tiny flag on your cheek with someone else’s face paint.|love'] }) },
    { id: 'muertos', name: 'Día de Muertos', week: 10, when: 'November 1–2', blurb: 'The Day of the Dead: the family builds an ofrenda for the people they have lost, with marigolds, candles and their favorite foods, and spends the night with them at the cemetery.', scene: holiday('muertos', 'Día de Muertos', 8, 'altar', ['partner', 'mother', 'elder'],
      'Día de Muertos. The family has built an ofrenda for those they have lost: marigolds, candles, sugar skulls, photos, and the abuela’s favorite cigarettes. Tonight, the dead come home.', 'The candles burn down. The marigold path leads the dead back. You feel, strangely, that you met them.',
      [
        { by: 'mother', id: 'ofrenda', text: 'The mother asks if you would like to put something on the ofrenda, for someone of yours.', expects: ['share-true', 'ask-theirs'], bonus: { standing: { mother: 10, elder: 4 }, loveThem: 4 }, penalty: { standing: { mother: -6 } }, goodText: 'You put a photo of your grandmother next to theirs. Nobody says anything. The mother holds your hand.', badText: 'You say it is not really your tradition. It is not. It still lands wrong.' },
        { by: 'elder', id: 'stories', text: 'At the cemetery, the abuelo tells stories about each grave, and laughs. The dead are being remembered, not mourned.', expects: ['ask-theirs', 'joke'], bonus: { standing: { elder: 9 } }, penalty: { standing: { elder: -4 } }, goodText: 'You ask about the uncle with the gold tooth. The abuelo laughs so hard he has to sit on the grave.', badText: 'You stay solemn and quiet. He thinks you are uncomfortable. You are.' },
      ], { props: { colors: [0xf2a541, 0xe5484d] } }) },
    { id: 'posadas', name: 'Las Posadas', week: 17, when: 'December 16–24', blurb: 'Nine nights of processions re-enacting Mary and Joseph looking for shelter, with songs at each door, ponche, and a piñata.', scene: holiday('posadas', 'Las Posadas', 8, 'street', ['partner', 'mother', 'brother', 'stranger'],
      'Las Posadas: the neighborhood walks with candles from door to door, singing, asking for shelter, until one house lets everyone in. Then there is ponche, tamales and a piñata.', 'The piñata is in pieces. Your hands smell of ponche and candle wax. Feliz Navidad.',
      [
        { by: 'mother', id: 'song', text: 'At each door the pilgrims sing the verses, and the house sings back. The mother hands you the song sheet.', expects: ['defer', 'speak', 'joke'], bonus: { standing: { mother: 8 }, language: 3 }, penalty: { standing: { mother: -3 } }, goodText: 'You sing, terribly, in Spanish. The neighbors applaud the effort louder than the singing.', badText: 'You hum. You are fooling nobody.' },
        { by: 'brother', id: 'pinata', text: 'Your turn at the piñata, blindfolded, while the brother yanks the rope up and down and everyone sings.', expects: ['joke', 'show-off', 'defer'], bonus: { standing: { brother: 7 }, loveThem: 2 }, penalty: { playerPride: 4 }, goodText: 'You swing, miss, swing, and on the fourth try the candy rains down. The kids mob you.', badText: 'You hit the brother. Gently. Mostly.' },
      ]) },
    { id: 'reyes', name: 'Día de Reyes', week: 20, when: 'January 6', blurb: 'Three Kings’ Day: the family shares a rosca de reyes, and whoever finds the little baby Jesus figure in their slice owes everyone tamales on February 2.', scene: holiday('reyes', 'Día de Reyes', 7, 'feast', ['partner', 'mother', 'elder', 'brother'],
      'Día de Reyes: the rosca de reyes, a ring-shaped sweet bread hiding tiny baby Jesus figures. Whoever finds one hosts the tamales on February 2. Everyone is cutting very carefully.', 'The rosca is gone. Somebody owes everyone tamales. Hopefully not you.',
      [
        { by: 'brother', id: 'nino', text: 'You bite down on something hard. The brother sees it first. “¡Tamales! ¡Le tocan los tamales!”', expects: ['joke', 'defer', 'speak'], bonus: { standing: { brother: 8, mother: 5 } }, penalty: { playerPride: 4 }, goodText: 'You hold it up in triumph and promise the best tamales of their lives. You have no idea how to make tamales.', badText: 'You try to hide it in your napkin. Six people saw.' },
        { by: 'mother', id: 'chocolate', text: 'The mother serves thick hot chocolate and asks about Three Kings’ Day where you are from.', expects: ['share-yours', 'ask-theirs'], bonus: { standing: { mother: 6 } }, penalty: {}, goodText: 'You admit you had never heard of it, and ask everything. She is thrilled to explain.', badText: 'You explain American Christmas instead. At length.' },
      ], { props: { label: 'rosca de reyes · chocolate caliente' } }) },
    { id: 'semana-santa', name: 'Semana Santa', week: 31, when: 'Holy Week, March 21–28', blurb: 'Holy Week: processions, the Passion played out in the streets, and fish instead of meat on Good Friday.', scene: holiday('semana-santa', 'Semana Santa', 8, 'street', ['partner', 'mother', 'elder'],
      'Semana Santa. The neighborhood re-enacts the Passion through the streets, and half of Mexico is on the road to the beach. The abuelo wants to walk the procession.', 'The procession ends at the church. Then everybody goes for seafood.',
      [
        { by: 'elder', id: 'procession', text: 'The abuelo, slower these days, takes your arm for the procession, which is long.', expects: ['defer', 'ask-theirs'], bonus: { standing: { elder: 10 }, spirit: 2 }, penalty: { standing: { elder: -6 } }, goodText: 'You walk the whole way at his pace. At the end he tells everyone you are family.', badText: 'You hand him to the brother halfway. He notices who carried him.' },
        { by: 'mother', id: 'viernes', text: 'Good Friday lunch: no meat. The mother watches whether you remember.', expects: ['defer', 'compliment', 'speak'], bonus: { standing: { mother: 7 } }, penalty: { standing: { mother: -6 } }, goodText: 'You praise the fish, and the capirotada. She glows.', badText: 'You ask if there’s any chicken. There is not. There will never be.' },
      ], { reward: { etiquette: 'Cuaresma', needHonored: 1, needFlag: 'fasted' } }) },
  ],
  tabooEtiquettes: ['Respeto', 'Sobremesa'],
  fast: {
    from: 25, to: 31, name: 'Cuaresma, Lent', etiquette: 'Cuaresma',
    prompt: (p) => `Forty days of Lent, with no meat on Fridays, ending at Semana Santa. ${p}’s family keeps the Fridays. Nobody says you have to. The abuela will be cooking fish either way.`,
    yes: 'Fish on Fridays, capirotada, and a lot of chiles rellenos de queso. The abuela approves, quietly.',
    no: 'You’ll eat as usual. The abuela says nothing, and makes you a separate plate, which is worse.',
  },
  season: { from: 41, to: 52, arrives: 'The rainy season arrives: every afternoon at four, the sky opens. Every evening at seven, it stops. A good time to have friends.', lonely: 'Rain hammering the roof at four o’clock, again. You have nobody to call.' },
  // Week 8. Cultural Atlas: comida is the main meal and cena is smaller. ATUS 2018–2022 (FlowingData): US dinner peaks at 6:19 pm, so this says six o’clock, not five. Not a WVS claim.
  notes: { 2: 'Everybody keeps asking whether you are ready for September. September is the month of the fatherland. You are not ready.', 8: 'It is six o’clock and you ask what is for dinner. The mother looks at the clock, then at you, and offers coffee and pan dulce. The big meal was hours ago; dinner is a smaller, later idea here.', 52: 'A whole year in Mexico. The cameras are setting up for the Tell-All.' },
  fights: {
    money: { title: 'The money for the cousin', setup: (p) => `${p}’s cousin needs money for her quinceañera. ${p} already said yes. With your money.`, value: ['Independence', 'Generosity', 'Family'] as Value[], basis: 'family' },
    home: { title: 'The house next to your suegra', setup: (p) => `${p} has found a house to rent. It is next door to the mother. As in, shares a wall.`, value: ['Independence', 'Freedom', 'Family'] as Value[], basis: 'family' },
    earning: { title: 'Who earns more', setup: (p) => `You got a raise. You earn more than ${p} now. You expected a celebration. You did not get one.`, value: ['Ambition', 'Respect', 'Honesty'] as Value[], basis: 'gender' }, // 53% in Mexico say a wife out-earning her husband is a problem (Q35), 10% in the US
    church: { title: 'The church wedding', setup: (p) => `${p}’s family expects a full Catholic mass, with premarital classes, a priest, and you at confession. You were thinking of a beach.`, value: ['Faith', 'Tradition', 'Honesty'] as Value[], basis: 'faith' },
  },
  wise: { title: 'Sharp as Sor Juana', verdicts: ['You saw through it, kept your dignity, and walked away wiser. Sor Juana would approve.', 'Not the love story you came for. The one you needed.'] },
  tellall: { welcome: 'fifty-two weeks in Mexico City', flightHome: 'Some love stories end at Benito Juárez. This one did.', holiday: 'The first Día de Muertos with a gringo. We will not forget it.' },
  map: mapFrom('The family house, Mexico City', [
    '111111111111',
    '1Y0000444411',
    '10D000444401',
    '100000000H01',
    '1C0000110001',
    '100000110S01',
    '14000P000001',
    '14F00000W001',
    '1100000000X1',
    '114000000011',
    '111115M11111',
  ], { 0: 0xc97b5a, 2: 0x8c2f39, 3: 0x2e5fa0, 4: 0x6f9a4a, 5: 0xb5835a }),
  stings: {
    mother: ['“My son’s ex-girlfriend made tortillas by hand. Every day.”'],
    brother: ['“Gringos always say ‘it’s not that spicy.’ Here. Try this.”'],
  },
};
