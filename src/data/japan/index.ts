import type { CountryPack } from '../pack';
import type { Word } from '../../core/language';
import type { Value } from '../../core/characters';
import { spec, fightScene, confrontationScene, mapFrom, holiday } from '../shared';
import { cutsFor } from '../cuts';

/*
 * Japan, from WVS Wave 7 (2019, n = 1,353, by mail):
 * - religion very important for only 5% (Q6), importance of God 4.5 / 10 (Q164), less than the US:
 *   here YOU may be the religious one, so the faith fight runs the other way
 * - caring for an ill parent is a child's duty: 27% agree, but 45% are neutral (Q38)
 * - 47% never discuss politics with friends (Q200): politics is a risky joke
 * - 26% trust people of another nationality (Q63): polite, and reserved
 * - the intimacy-openness proxy scores Japan high (Q186 6.9 / 10), but WVS never asks about
 *   public affection, and public reserve in Japan is real: scenes are written for that reserve
 */

const words: Word[] = [
  { id: 'konnichiwa', am: 'こんにちは', roman: 'konnichiwa', means: 'hello', fits: ['market', 'stranger', 'vendor'], land: '“Konnichiwa.” A small bow comes back, and a surprised smile.', blunder: 'You say “konnichiwa” at eleven at night. It is a daytime word. They are too polite to say so.' },
  { id: 'arigatou', am: 'ありがとうございます', roman: 'arigatō gozaimasu', means: 'thank you (polite)', fits: ['dinner', 'coffee', 'mother', 'elder'], land: '“Arigatō gozaimasu,” with a small bow. The mother bows back, a little lower. You are doing it right.', blunder: 'You bow so low saying “arigatō” that you bump the table. Everyone pretends not to see.' },
  { id: 'itadakimasu', am: 'いただきます', roman: 'itadakimasu', means: 'said before eating: “I humbly receive”', fits: ['dinner', 'oshogatsu', 'mother'], land: 'You put your hands together and say “itadakimasu” before the first bite. The grandfather nods once.', blunder: 'You say “itadakimasu” over a cup of tea. It is fine. It is just a lot.' },
  { id: 'gochisousama', am: 'ごちそうさまでした', roman: 'gochisōsama deshita', means: 'said after a meal: “thank you for the feast”', fits: ['dinner', 'coffee', 'mother'], land: '“Gochisōsama deshita.” The mother looks genuinely touched. Nobody told you to say it. That is the point.', blunder: 'You say “gochisōsama” halfway through. Everyone stops eating, confused.' },
  { id: 'yoroshiku', am: 'よろしくお願いします', roman: 'yoroshiku onegaishimasu', means: '“please treat me well”: said when meeting, and at beginnings', fits: ['shimagle', 'elder', 'mother', 'wedding'], land: '“Yoroshiku onegaishimasu,” with a deep bow. The go-between murmurs approval. The family exchanges a look: this one tries.', blunder: 'You say “yoroshiku” to the vendor buying radishes. He is very moved.' },
  { id: 'sumimasen', am: 'すみません', roman: 'sumimasen', means: 'excuse me; sorry; thank you for your trouble', fits: ['market', 'vendor', 'after-offend', 'stranger'], land: '“Sumimasen.” The magic word. Doors open. People help.', blunder: 'You say “sumimasen” nine times in a minute. You are now apologizing for apologizing.' },
  { id: 'oishii', am: 'おいしい', roman: 'oishii', means: 'delicious', fits: ['dinner', 'mother', 'oshogatsu'], land: '“Oishii!” The mother pretends it is nothing special. It is her best dish. She is delighted.', blunder: 'You call the bitter matcha “oishii!” with your face doing something else entirely.' },
  { id: 'kanpai', am: '乾杯', roman: 'kanpai', means: 'cheers!', fits: ['wedding', 'hanami', 'brother'], land: '“Kanpai!” Glasses up. The brother refills yours before it is empty: you are in.', blunder: 'You raise your matcha bowl and say “kanpai!” in the tea room. Total silence. The kettle simmers.' },
  { id: 'otsukaresama', am: 'お疲れ様', roman: 'otsukaresama', means: '“you must be tired”: thanks for working hard', fits: ['partner', 'brother', 'fight'], land: 'You greet them at the door with “otsukaresama.” They laugh, tired, and lean into you for a second.', blunder: 'You say “otsukaresama” to the grandfather, who has been sitting down all day. He takes it graciously.' },
  { id: 'daijoubu', am: '大丈夫', roman: 'daijōbu', means: 'it’s okay; I’m okay', fits: ['partner', 'fight', 'confrontation'], land: '“Daijōbu,” you say softly, and you mean: we’re okay. They understand exactly.', blunder: 'You say “daijōbu!” brightly while clearly not okay. They see right through it.' },
  { id: 'kawaii', am: 'かわいい', roman: 'kawaii', means: 'cute', fits: ['partner', 'shichigosan'], land: '“Kawaii,” you whisper. They go pink and tell you to stop. They do not want you to stop.', blunder: 'You call the grandfather “kawaii.” He thanks you, gravely. The brother has to leave the room.', rude: false },
  { id: 'akeome', am: 'あけましておめでとう', roman: 'akemashite omedetō', means: 'Happy New Year', fits: ['oshogatsu', 'elder'], land: '“Akemashite omedetō gozaimasu.” The whole family bows and says it back. You have started the year right.', blunder: 'You wish everyone a happy new year. It is June.' },
];

const core: CountryPack['scenes'] = {
  dinner: {
    id: 'dinner', archetype: 'family-meal', spec: spec('dinner', 'Dinner at the family home', 6, 'everyday', false), setting: 'tea', props: { label: 'nabe · rice · pickles · miso' },
    endLine: 'Dinner is over. The mother refuses all help with the dishes, twice, then lets you dry.',
    cast: ['partner', 'mother', 'elder', 'brother'],
    intro: 'Dinner at the family home in Saitama: a hot pot, everyone kneeling on cushions. Outdoor shoes stop at the step, and slippers are waiting. The mother wants you fed, and your partner wants them all to like you. Politeness here is a way of caring, and tonight you receive it. Back home, good manners are a nicety; here they are taught first, and noticed. Be gentle and the table softens. Rush, and it goes politely quiet. You are already welcome.',
    pool: {},
    reward: { etiquette: 'Reigi', needHonored: 2 },
  },
  coffee: {
    id: 'coffee', archetype: 'hospitality-ritual', spec: spec('coffee', 'The tea ceremony', 7, 'everyday', false), setting: 'tea', props: { label: 'matcha · wagashi' },
    endLine: 'The last bowl is rinsed and set down. Silence, then a bow. Whatever you said, or did not say, the bowl was warm.',
    cast: ['partner', 'mother', 'elder'],
    intro: 'The tea ceremony. The mother has studied it for thirty years, and tonight she is showing it to you. It is quiet, slow and precise, and every gesture means something. The elder watches the scroll, and your partner watches you watching. In this one room, silence is the whole conversation. Notice what you are shown, and you have said a great deal. Chatter, and the bowl waits. You do not have to be good at this; you only have to be there.',
    forbidden: { moves: ['joke', 'show-off', 'share-yours', 'flirt'], except: [], text: 'You talk through the ceremony. The mother’s hands pause over the bowl for one second. It is the loudest second of your life.' },
    pool: {
      family: false,
      challenges: [
        { by: 'mother', id: 'bowl', text: 'She sets the bowl in front of you, its front turned toward you. You are supposed to do something before you drink.', expects: ['ask-theirs', 'defer', 'check'], bonus: { standing: { mother: 8 }, language: 2 }, penalty: { standing: { mother: -4 } }, goodText: 'You turn the bowl so its front faces away from you, a quiet humility, and drink. Her eyes smile.', badText: 'You drink from the front. Technically fine. You can feel her not saying anything.' },
        { by: 'elder', id: 'scroll', text: 'The grandfather glances at the hanging scroll in the alcove. Guests are meant to notice it.', expects: ['ask-theirs', 'compliment'], bonus: { standing: { elder: 8, mother: 4 } }, penalty: { standing: { elder: -4 } }, goodText: 'You ask what it says. “Ichi-go ichi-e: one time, one meeting.” He explains it with great care.', badText: 'You do not notice the scroll. The scroll notices you.' },
        { by: 'mother', id: 'sweet', text: 'A small sweet, shaped like an autumn leaf, before the tea. It is almost too pretty to eat.', expects: ['compliment', 'defer', 'speak'], bonus: { standing: { mother: 6 } }, penalty: { standing: { mother: -2 } }, goodText: 'You admire it quietly, then eat it in small bites. She approves.', badText: 'You eat it in one bite. Fine. Efficient.' },
      ],
      ambient: [
        { by: 'elder', text: 'closes his eyes and listens to the kettle simmer. “Wind in the pines,” he says.', deltas: {} },
        { by: 'partner', text: 'quietly shows you how to sit: knees under, back straight, feet already going numb.', deltas: { loveYou: 2, language: 1 } },
        { by: 'mother', text: 'folds the silk cloth in a way you could never repeat.', deltas: {} },
      ],
    },
    hidden: ['inside-joke', 'hold-hands'],
    reward: { etiquette: 'Sadō', needHonored: 2 },
  },
  market: {
    id: 'market', archetype: 'market', spec: spec('market', 'The shōtengai', 7, 'everyday', true), setting: 'market', props: { label: 'Shōtengai' },
    endLine: 'You come home from the shōtengai with croquettes, a cat figurine, and a story.',
    cast: ['partner', 'vendor', 'stranger'],
    intro: 'The covered shopping street near the station: croquettes, tea shops, a hundred-yen store, and a fishmonger who has decided you are his project. He wants a regular, a stranger or two may stop to help, and your partner wants to see you at home among ordinary people. Small kindnesses are the big ones here, and today is practice at being a neighbor. Be curious and the fishmonger adopts you. Be loud, and he is only polite. You are a visitor who may become a regular.',
    pool: {
      family: false,
      challenges: [
        { by: 'vendor', id: 'fish', text: 'The fishmonger holds up something you cannot name and explains how to cook it, at length, very fast.', expects: ['ask-theirs', 'speak', 'compliment'], bonus: { standing: { vendor: 8 }, language: 2 }, penalty: { standing: { vendor: -2 } }, goodText: 'You ask him to show you. He draws a diagram on the paper wrapping. You buy two.', badText: 'You nod and leave. He watches you go, a little sad.' },
        { by: 'stranger', id: 'directions', text: 'You are lost in the station. A stranger notices, hesitates, and asks in careful English if you need help.', expects: ['share-true', 'ask-theirs', 'speak'], bonus: { standing: { stranger: 10 } }, penalty: { standing: { stranger: -2 } }, goodText: 'You admit you are completely lost. They walk you all the way to the platform, apologizing for the station.', badText: 'You insist you know the way. You get on the wrong train with great confidence.' },
        { by: 'stranger', id: 'exchange', text: '“I am studying English. Maybe… language exchange? Every Saturday? If it is not trouble.”', expects: ['share-true', 'ask-theirs', 'compliment', 'joke'], bonus: { standing: { stranger: 12 }, language: 3 }, penalty: { standing: { stranger: -5 } }, goodText: 'You trade LINE contacts. A language exchange: your first friendship here that is yours, not your partner’s.', badText: 'You say “maybe.” In Japan, that means no. They understand perfectly.' },
      ],
      ambient: [
        { by: 'partner', text: 'buys two croquettes and hands you one without asking. Correctly.', deltas: { loveYou: 2 } },
        { by: 'vendor', text: 'calls “irasshaimase!” at you every time you pass. Every single time.', deltas: {} },
        { by: 'partner', text: 'reads you the signs, and makes up the ones they can’t be bothered to read.', deltas: { language: 1 } },
      ],
    },
    hidden: ['inside-joke', 'hold-hands'],
    reward: { friend: 'a language exchange at the shōtengai', needHonored: 2 },
  },
  shimagle: {
    id: 'shimagle', archetype: 'elders-negotiation', spec: spec('shimagle', 'The yuinō', 8, 'tense', false), setting: 'tea',
    endLine: 'The gifts are accepted, the papers are folded, and everyone bows at once. Then the brother asks if anyone wants a beer.',
    cast: ['partner', 'advocate', 'elder', 'mother', 'brother'],
    intro: 'The yuinō: the formal betrothal. Your side presents gifts wrapped in red and white, each one a wish for the marriage, and a go-between, the nakōdo, speaks for you. The mother wants a sign you will be careful with her child, the elder wants the forms followed, and the brother wants it over so he can have a beer. Tonight the two families put the match in writing. Say little and bow a lot, and the gifts are accepted. Overreach, and the papers wait. Every wrapping is a wish for you.',
    forbidden: { moves: ['joke', 'flirt', 'show-off', 'share-yours', 'hold-hands', 'inside-joke'], except: ['advocate'], text: 'You speak out of turn. The nakōdo smiles very hard. The grandfather looks at the tatami.' },
    pool: {
      family: false,
      challenges: [
        { by: 'elder', id: 'gifts', text: 'The nakōdo presents the gifts one by one: dried kelp for joy, a folded fan for a widening future. The grandfather waits for you to say something.', expects: ['defer', 'speak'], bonus: { standing: { elder: 9, mother: 4 } }, penalty: { standing: { elder: -6 } }, goodText: 'You bow and say only “yoroshiku onegaishimasu.” Exactly enough. The grandfather bows back.', badText: 'You explain what each gift means, from your phone. He already knew.' },
        { by: 'mother', id: 'koseki', text: 'The mother asks, very gently, about your family: what they do, whether they are healthy, whether they will come for the wedding.', expects: ['share-true', 'defer'], bonus: { standing: { mother: 8 } }, penalty: { standing: { mother: -6 } }, goodText: 'You answer simply and honestly, including the parts you are not proud of. She nods slowly. Honesty was the question.', badText: 'You make everyone sound impressive. She smiles. She has met people like you before.' },
        { by: 'brother', id: 'work', text: 'The brother asks where you work, how long you will stay in Japan, and what happens to his sister if you leave.', expects: ['share-true', 'ask-theirs'], bonus: { standing: { brother: 8 } }, penalty: { standing: { brother: -6 }, suspicion: 2 }, goodText: 'You tell him the truth, plans and doubts both. He relaxes for the first time all afternoon.', badText: 'You say “it will be fine.” He has heard that from foreigners before.' },
        { by: 'advocate', id: 'brief', text: 'The nakōdo leans over: “Tell me one true thing about why you love this family’s child. I will say it properly.”', expects: ['share-true', 'compliment'], bonus: { standing: { advocate: 10, elder: 4, mother: 4 } }, penalty: { standing: { advocate: -4 } }, goodText: 'You tell him. He says it in formal Japanese, slow and beautiful. The mother lowers her eyes and smiles.', badText: 'You shrug. He improvises something about your “sincere eyebrows.”' },
      ],
      ambient: [
        { by: 'elder', text: 'pours sake for the nakōdo, then for you. A very good sign.', deltas: {} },
        { by: 'mother', text: 'serves tea in the good cups, the ones from her own wedding.', deltas: {} },
        { by: 'advocate', text: 'tells a story that makes the grandfather laugh behind his hand. You laugh too, a second late.', deltas: { language: 1 } },
      ],
    },
    hidden: ['inside-joke', 'hold-hands', 'flirt'],
    reward: { approval: true, needHonored: 3, needFamily: 50 },
  },
  fight: fightScene('Japanese', ['goes very quiet and very polite, which is worse than shouting.', 'says “mō ii,” never mind, which absolutely means mind.']),
  wedding: {
    id: 'wedding', archetype: 'wedding', spec: spec('wedding', 'The shrine wedding', 10, 'high', true), setting: 'shrine', sets: 'married',
    endLine: 'Married. Your feet hurt. You have bowed roughly four hundred times. The reception speeches are still going.',
    cast: ['partner', 'mother', 'elder', 'brother'],
    intro: 'Your wedding: a Shinto ceremony at the shrine, family only, in silence and white silk. Then the reception: speeches, a cake cut with a sword-sized knife, and envelopes of crisp new bills. The mother wants you steady, the elder wants you solemn, the brother wants you to laugh once, and your partner wants you beside them. Today two families become one, in very few words. Back home a shrine would be a statement of faith; here few people call religion very important, so it is mostly family custom, and you need only bow. Be calm and the day is gentle. Panic, and someone quietly hands you a tissue. Ten actions.',
    pool: {
      family: false,
      challenges: [
        { by: 'elder', id: 'sansankudo', text: 'San-san-kudo: three sips each from three cups of sake, exchanged between you. The shrine is silent. You must not hurry.', expects: ['defer', 'share-true'], bonus: { standing: { elder: 10, mother: 6 }, loveThem: 4 }, penalty: { standing: { elder: -8 } }, goodText: 'You go slowly, exactly, and on the ninth sip something in you goes still. The grandfather nods.', badText: 'You drink the first cup in one gulp. The priest blinks. The cups continue.' },
        { by: 'brother', id: 'speech', text: 'The brother gives a speech about your partner as a child. It is long. It is devastating. Everyone turns to see your reaction.', expects: ['joke', 'compliment', 'defer'], bonus: { standing: { brother: 8 }, loveThem: 3 }, penalty: { playerPride: 4 }, goodText: 'You laugh in the right places and bow to him at the end. He bows back, deeper. Brothers now.', badText: 'You laugh in the wrong places. The guests laugh at you laughing.' },
        { by: 'partner', id: 'video-call', text: 'Your family back home is on a video call, frozen mid-sentence, asking what is going on.', expects: ['share-yours', 'ask-theirs', 'share-true'], bonus: { loveThem: 4, standing: { mother: 4 } }, penalty: { spirit: -4 }, goodText: 'You turn the phone around. Both families bow and wave at each other at the same time.', badText: 'You hang up “to call back later.” You do not call back later.' },
        { by: 'mother', id: 'letter', text: 'The bride’s letter to her parents, read aloud at the reception, is a tradition. Your partner hands it to you: read your part.', expects: ['share-true', 'compliment', 'speak'], bonus: { standing: { mother: 10 }, loveThem: 4 }, penalty: { standing: { mother: -6 } }, goodText: 'You read it in careful Japanese. The mother cries into her handkerchief. Half the room cries.', badText: 'You read it in English, fast. The mother smiles politely through every word.' },
      ],
      ambient: [
        { by: 'mother', text: 'changes outfits for the reception. Twice.', deltas: {} },
        { by: 'elder', text: 'gives a speech about patience, endurance and rice. It is about marriage.', deltas: { language: 1 } },
        { by: 'partner', text: 'squeezes your hand under the table. “We did it,” they whisper.', deltas: { loveYou: 3 } },
        { by: 'brother', text: 'is now karaoke-ing a ballad, very seriously, at the after-party.', deltas: {} },
      ],
    },
    hidden: ['inside-joke', 'hold-hands'],
  },
  confrontation: confrontationScene(),
};

export const JAPAN: CountryPack = {
  id: 'japan',
  name: 'Japan',
  city: 'Tokyo',
  airport: 'Narita',
  colors: [0xbc002d, 0xf3e6cf, 0x2b2b2b],
  roles: { mother: 'mother', elder: 'grandfather', brother: 'brother' },
  advocate: { title: (n) => `${n}-san`, label: 'your nakōdo (go-between)' },
  lang: {
    name: 'Japanese',
    move: 'Try Japanese',
    words,
    mistranslations: [
      { said: 'She asked how much your parents are contributing to the new apartment.', told: 'She says the weather is very nice today.' },
      { said: 'He asked whether you plan to stay in Japan, or take his sister to America.', told: 'He asks if you like sushi.' },
      { said: 'She asked if you have signed the family register papers yet.', told: 'She says please, eat more.' },
    ],
    softenings: ['Your partner translates: “She says your Japanese is… very brave.” She did not say brave.', 'Your partner translates: “He says it is fine.” It was not fine. He said it was “interesting.”'],
    insidePhrases: ['daijōbu, babe', 'the polite face', 'konbini date', 'a croquette emergency', 'mō ii, love'],
  },
  flavor: {
    foreigner: 'gaijin', staple: 'rice', secretTown: 'Osaka', exportBiz: 'import-export company',
    community: 'the neighborhood association', wiseFigure: 'Murasaki Shikibu', papers: 'formal Japanese',
  },
  arrival: (p) => `Week 1. You landed at Narita this morning. ${p} met you with a small, perfect bow… and a gift for your mother, wrapped twice.`,
  family: {
    feed: { id: 'serving', text: 'The mother places the best piece from the hot pot in your bowl with her chopsticks. Everyone watches.', expects: ['defer', 'compliment', 'speak'], bonus: { standing: { mother: 8 }, loveThem: 3 }, penalty: { standing: { mother: -8 } }, goodText: 'You bow your head, say thank you, and eat it. The best piece, for the guest: you are, briefly, family.', badText: 'You protest that you couldn’t possibly. You protest once too often.' },
    story: { id: 'kintsugi', text: 'The grandfather shows you a bowl, cracked and mended with gold. Kintsugi. He watches to see if you understand.', expects: ['ask-theirs'], bonus: { standing: { elder: 7 }, language: 3 }, penalty: { standing: { elder: -3 } }, goodText: 'You ask who broke it. His wife, sixty years ago, in their first fight. His eyes go soft. The story goes on.', badText: 'You say “cool” and hand it back. He puts it away.' },
    moneyQ: { id: 'money-question', text: '“So,” says the brother, “in America, people talk about money openly? How much do you make?” He is joking. Mostly.', expects: ['share-true', 'ask-theirs'], bonus: { suspicion: -2, standing: { brother: 4 } }, penalty: { suspicion: 4 }, goodText: 'You answer honestly and turn it back: what does he want from his life? The tension eases.', badText: 'You dodge it. He smiles like he learned something anyway.' },
    translate: 'says something long and courteous in Japanese. Your partner translates: “She says welcome.” It was much longer than “welcome,” and possibly about your shoes.',
  },
  cuts: cutsFor('japan'),
  scenes: core,
  holidays: [
    { id: 'tsukimi', name: 'Tsukimi', week: 5, when: 'September 25 (the harvest moon)', blurb: 'Moon viewing: rice dumplings and pampas grass by the window, and a quiet evening admiring the full moon.', scene: holiday('tsukimi', 'Tsukimi, moon viewing', 7, 'tea', ['partner', 'mother', 'elder'],
      'Tsukimi: the harvest moon. The family sets out rice dumplings and pampas grass by the window, and sits looking at the moon. That is the whole activity. It is surprisingly hard. The mother wants you to sit, the elder wants you to see it, and your partner wants to share the quiet. Tonight is about being still beside people you are still learning. Sit with the moon, and the evening is a gift. Fidget, and the moon waits for you.', 'The moon goes behind a cloud. Everyone agrees it was beautiful. It was.',
      [
        { by: 'elder', id: 'rabbit', text: 'The grandfather points: “Do you see the rabbit? Pounding rice cakes, on the moon.”', expects: ['ask-theirs', 'compliment'], bonus: { standing: { elder: 8 } }, penalty: { standing: { elder: -3 } }, goodText: 'You squint, and ask, and he traces the ears for you. Then you see it. You cannot unsee it.', badText: 'You say Americans see a man in the moon. He looks at the moon again, unconvinced.' },
        { by: 'mother', id: 'quiet', text: 'Long minutes of silence, looking at the moon. The mother glances at you. Can you just… be here?', expects: ['defer', 'share-true'], bonus: { standing: { mother: 8 }, spirit: 3 }, penalty: { standing: { mother: -4 } }, goodText: 'You sit with it. It turns out you can. Something unclenches.', badText: 'You check your phone. The glow lights up your face like a second, worse moon.' },
      ], { props: { label: 'tsukimi dango · susuki grass' }, ambient: ['partner|leans their shoulder on yours, just slightly, in the dark.|love'] }) },
    { id: 'shichigosan', name: 'Shichi-Go-San', week: 12, when: 'November 15', blurb: 'Seven-five-three: children of those ages are dressed up and taken to the shrine to pray for health. Your partner’s little niece is seven.', scene: holiday('shichigosan', 'Shichi-Go-San at the shrine', 7, 'shrine', ['partner', 'mother', 'brother'],
      'Shichi-Go-San: the brother’s daughter is seven, in her first real kimono, and the whole family has come to the shrine to pray for her health. She is not enjoying the kimono. The mother wants the photographs, the brother wants a hero uncle, and your partner wants to see how you are with children. Tonight shows the family what you are like when it is not about you. Be kind to the niece and you are one of them. Make it about yourself, and she will notice first. You are not the star; that is a relief.', 'The niece has a bag of long red “thousand-year” candy and a new favorite foreigner. You.',
      [
        { by: 'brother', id: 'photo', text: 'The brother needs a family photo and his daughter will not stop crying. He looks at you, desperate.', expects: ['joke', 'speak', 'compliment'], bonus: { standing: { brother: 9, mother: 4 } }, penalty: { playerPride: 3 }, goodText: 'You make the face. You know the one. She laughs mid-sob. Click. Perfect photo. The brother bows to you.', badText: 'You try to help. She cries harder. The photo is of everyone looking at you.' },
        { by: 'mother', id: 'shrine', text: 'At the offering box: bow twice, clap twice, bow once. The mother goes first, and steps aside for you.', expects: ['defer', 'ask-theirs', 'check'], bonus: { standing: { mother: 7 } }, penalty: { standing: { mother: -4 } }, goodText: 'Bow, bow, clap, clap, bow. Perfect. She doesn’t say anything. She doesn’t need to.', badText: 'You clap three times, like a seal. A child behind you giggles.' },
      ]) },
    { id: 'oshogatsu', name: 'Oshōgatsu', week: 19, when: 'January 1–3', blurb: 'New Year, the biggest holiday of the year: osechi boxes of symbolic food, the first shrine visit, and the whole family at home.', scene: holiday('oshogatsu', 'Oshōgatsu, New Year', 8, 'feast', ['partner', 'mother', 'elder', 'brother'],
      'Oshōgatsu: New Year at the family home. Lacquered boxes of osechi, each food a wish for long life, prosperity or a good harvest, then the first shrine visit of the year, in the cold. The mother wants you at the table, the elder wants you at the shrine, and the brother wants a better fortune than yours. This is the biggest holiday of the year, and you are inside it. Be present and the year begins warmly. Wander off, and it begins a little cooler. Whatever the fortune says, you are already counted.', 'The osechi boxes are empty. Your New Year fortune says “small blessing.” The brother got “great blessing.” He will mention this.',
      [
        { by: 'mother', id: 'osechi', text: 'The mother points to each food in the osechi box and waits for you to try them all. Even the black beans. Even the herring roe.', expects: ['defer', 'ask-theirs', 'speak'], bonus: { standing: { mother: 9 }, loveThem: 2 }, penalty: { standing: { mother: -5 } }, goodText: 'You ask what each one means and try them all. The herring roe is for many children. She watches you eat it, meaningfully.', badText: 'You skip the herring roe. She notices which one you skipped.' },
        { by: 'elder', id: 'otoshidama', text: 'The grandfather hands out New Year money envelopes to the children, then looks at you, then holds one out.', expects: ['defer', 'joke', 'share-true'], bonus: { standing: { elder: 8, brother: 3 } }, penalty: { standing: { elder: -3 } }, goodText: 'You accept with both hands and a deep bow. Everyone laughs. The envelope contains one five-yen coin, “for good luck.” He winks.', badText: 'You refuse firmly: you are an adult. Everyone is a little embarrassed for you.' },
      ], { props: { label: 'osechi · ozōni · mochi' } }) },
    { id: 'setsubun', name: 'Setsubun', week: 24, when: 'February 3', blurb: 'The end of winter: throw roasted soybeans at a family member wearing a demon mask, shouting “Demons out! Luck in!”', scene: holiday('setsubun', 'Setsubun, demons out', 7, 'tea', ['partner', 'brother', 'mother'],
      'Setsubun. Someone wears a red demon mask, everyone else throws roasted soybeans at them shouting “Oni wa soto! Fuku wa uchi!” Demons out, luck in. The brother has volunteered you as the demon. The mother wants the beans thrown well, and your partner wants to see you be a good sport. Tonight is play, and a family plays only with people it likes. Wear the mask with a straight face and you are in on the joke. Refuse it, and you only watch it. The demon is a role, and the luck comes in either way.', 'The demon is defeated. There are soybeans in your collar. Luck is in.',
      [
        { by: 'brother', id: 'oni', text: 'The brother hands you the demon mask with enormous satisfaction.', expects: ['joke', 'show-off', 'defer'], bonus: { standing: { brother: 9 }, loveThem: 3 }, penalty: { playerPride: 4 }, goodText: 'You commit. You ROAR. The kids scream and pelt you. The brother is crying with laughter.', badText: 'You put the mask on and stand there awkwardly. The beans hurt more when you’re not committing.' },
        { by: 'mother', id: 'beans', text: 'Afterwards, tradition says you eat one soybean for each year of your age, plus one. The mother counts out yours.', expects: ['defer', 'share-true', 'speak'], bonus: { standing: { mother: 7 } }, penalty: { standing: { mother: -3 } }, goodText: 'You tell her your real age and eat every bean. She counts along, delighted.', badText: 'You knock a few years off. She counts. She knows.' },
      ], { props: { label: 'mamemaki · ehōmaki' } }) },
    { id: 'hanami', name: 'Hanami', week: 32, when: 'late March to early April', blurb: 'Cherry blossom viewing: a blue tarp under the trees, a picnic, drinks, and the whole city outdoors for a week.', scene: holiday('hanami', 'Hanami under the cherry trees', 7, 'shrine', ['partner', 'brother', 'stranger'],
      'Hanami. The cherry trees are in full bloom for about a week, and everyone is under them. The brother has been guarding a blue tarp in the park since six this morning. He wants company, your partner wants a picnic, and a stranger or two may share their snacks. Today is about the pleasure of doing nothing together. Bring something to share and you are welcome under the tarp. Arrive with nothing and you are still welcome, though you will hear about the six o’clock part.', 'The petals are falling. Nobody wants to go home. Nobody does, for a while.',
      [
        { by: 'brother', id: 'tarp', text: 'The brother’s coworkers want to know about you. All of them. At once. With beers.', expects: ['joke', 'ask-theirs', 'speak'], bonus: { standing: { brother: 8 }, spirit: 2 }, penalty: { standing: { brother: -3 } }, goodText: 'You trade stories and terrible jokes until the sun goes down. The brother tells everyone you are “not bad.”', badText: 'You sit politely at the edge of the tarp. The brother keeps glancing over.' },
        { by: 'stranger', id: 'petals', text: 'An old man on the next tarp offers you a cup and says the blossoms are beautiful because they don’t last.', expects: ['ask-theirs', 'share-true'], bonus: { standing: { stranger: 10 }, spirit: 2 }, penalty: {}, goodText: 'You ask what he means. He tells you about mono no aware, the beauty of things passing. You think about it for days.', badText: 'You say they would be better if they lasted longer. He smiles, kindly, at a child.' },
      ], { props: { colors: [0xf4b6c2, 0xffffff] }, ambient: ['partner|catches a falling petal and puts it in your hand.|love'] }) },
  ],
  tabooEtiquettes: ['Reigi', 'Sadō'],
  season: { from: 42, to: 48, arrives: 'Tsuyu, the rainy season, arrives: weeks of warm, endless drizzle. Everything is damp. A good time to have friends.', lonely: 'Drizzle on the window, again, all day. You have nobody to call.' },
  notes: { 2: 'The family has sent a formal letter welcoming you. It took them three drafts. Your partner shows you the drafts.', 51: 'Obon: the family returns home to welcome back their ancestors, with lanterns and dancing. The year is almost done.', 52: 'A whole year in Japan. The cameras are setting up for the Tell-All.' },
  fights: {
    // Q271 lives with parents or parents-in-law: Japan 0.2146, US 0.1097. Not familyDuty (Japan 0.554 vs US 0.556). Q38 care for an ill parent runs the other way (Japan 0.2748, US 0.4012), so this is co-residence, not a sickbed.
    parents: { title: 'Moving in with a parent', setup: (p) => `${p} has cleared the spare room in a parent’s house. After the wedding, ${p} says, that is where you live. ${p} thought you would be glad. It is only the two of you tonight, and the room is small, but the question is large. Back home, grown-ups usually move out. Here, living with parents is likelier, and ${p} meant the room as a gift. Say what the room means to you, and you may find a shape that suits you both. Say “no way,” and the gift goes back in the box.`, value: ['Independence', 'Freedom', 'Family'] as Value[], basis: 'family' },
    church: { title: 'Your church wedding', setup: (p) => `You want a church wedding, the way your family always has. ${p}’s family is not religious, and cannot see why it matters to you. It is only the two of you tonight, and what is at stake is whether your tradition has a seat. Back home, a church wedding needs no explaining. Here, very few people call religion very important, so you are the one who explains, kindly. Say why it matters, not that it must, and you may find room for both. Insist, and you will have only the argument.`, value: ['Faith', 'Tradition', 'Honesty'] as Value[], basis: 'faith' }, // Japan: religion very important for 5% (Q6); US 37%
    children: { title: 'When are the babies coming?', setup: (p) => `${p}’s mother has bought a tiny kimono “just in case.” ${p} says it is time to talk about children. Now. Tonight. It is about the shape of your future, and how soon it is expected. Back home, children are a personal choice. Here, more people call them a duty to society, so the kimono is less a hint than a hope. Listen first, and you may agree on the timing. Flinch, and the kimono goes back in its box.`, value: ['Family', 'Freedom', 'Independence'] as Value[], basis: 'children' },
    work: { title: 'Who keeps working', setup: (p) => `${p} says one of you should stop working when the baby comes, and has a clear idea which one. It is only the two of you tonight, and the question is whose life gets folded. You thought it was a coin toss. Here, more people than at home still say men should have first claim on scarce jobs, so ${p}’s idea of “obvious” may be older than ${p} is. Ask who decided it was obvious, and you can rewrite it together. Argue the old idea, and you will be arguing with the grandparents in the kitchen.`, value: ['Ambition', 'Independence', 'Respect'] as Value[], basis: 'gender' },
  },
  wise: { title: 'Wise as Murasaki', verdicts: ['You read the whole story before it finished. Murasaki Shikibu would approve.', 'Not the love story you came for. The one you needed.'] },
  tellall: { welcome: 'fifty-two weeks in Tokyo', flightHome: 'Some love stories end at Narita. This one did.', holiday: 'The first Setsubun with a gaijin demon. We will not forget it.' },
  map: mapFrom('The family home, Saitama', [
    '111111111111',
    '144444444441',
    '14C000000D41',
    '140001110041',
    '140P01110041',
    '1400000000S1',
    '14000H000441',
    '1F4000004441',
    '1400W00000X1',
    '14Y000000441',
    '111111M11111',
  ], { 0: 0xbdb5a6, 2: 0x6b4a2f, 3: 0x7c9a5a, 4: 0x4f7a3a, 5: 0x8a8a8a }),
  stings: {
    mother: ['“Your chopsticks are… very creative.”'],
    brother: ['“You use ‘sumimasen’ like a tourist.”'],
    elder: ['“In my day, a guest brought a gift. In both hands.”'],
  },
};
