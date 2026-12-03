import type { CountryPack } from '../pack';
import type { Word } from '../../core/language';
import type { Value } from '../../core/characters';
import { spec, fightScene, confrontationScene, mapFrom, holiday } from '../shared';
import { cutsFor } from '../cuts';

/*
 * Egypt, from WVS Wave 7 (2018, n = 1,200):
 * - 96.9% Muslim in the sample (Q289): the family is Muslim, and Ramadan is its fast
 * - religion very important for 97% (Q6); importance of God 9.96 / 10 (Q164)
 * - family very important for 99.7% (Q1); caring for an ill parent a child's duty: 98% (Q38)
 * - when jobs are scarce, men should have more right to a job: 89% agree (Q33), US 5%:
 *   the widest gender gap in the game, so it is Egypt's first big fight
 * - 54% never discuss politics with friends (Q200); 19% trust people of another nationality (Q63)
 * - not asked in Egypt: premarital sex, unmarried couples, homosexuality (Q25, Q182, Q186)
 */

const words: Word[] = [
  { id: 'ahlan', am: 'أهلاً', roman: 'ahlan', means: 'hello; welcome', fits: ['market', 'stranger', 'vendor', 'partner'], land: '“Ahlan!” “Ahlan wa sahlan!” comes back, twice as warm.', blunder: 'You say “ahlan” to someone leaving. They wave, kindly confused.' },
  { id: 'shukran', am: 'شكراً', roman: 'shukran', means: 'thank you (careful: said to an offer of food, it means “no thanks”)', fits: ['market', 'vendor', 'stranger'], land: '“Shukran!” The vendor puts a hand on his heart.', blunder: 'The mother offers more food. “Shukran,” you say, meaning thank you. She hears “no thank you,” and takes the plate away. You were still hungry.' },
  { id: 'inshallah', am: 'إن شاء الله', roman: 'insha’allah', means: 'God willing (for anything in the future)', fits: ['elder', 'mother', 'shimagle', 'wedding'], land: '“Insha’allah,” you say about the wedding date. The grandfather nods, satisfied: you understand how things work.', blunder: 'You say “insha’allah” to the waiter who asks if you want water. He brings water. Probably.' },
  { id: 'mashallah', am: 'ما شاء الله', roman: 'ma sha’ allah', means: 'what God has willed (praising something beautiful, without envy)', fits: ['mother', 'wedding', 'dinner', 'brother'], land: '“Ma sha’ allah!” you say about the niece’s drawing. The mother glows: praise said the right way.', blunder: 'You say “ma sha’ allah” about the traffic. Everyone looks at the traffic.' },
  { id: 'alhamdulillah', am: 'الحمد لله', roman: 'el-hamdulillah', means: 'praise be to God (after eating, and “how are you?” “fine, thank God”)', fits: ['dinner', 'elder', 'iftar'], land: 'You push back your plate: “El-hamdulillah.” The grandfather smiles. Exactly right.', blunder: 'You say “el-hamdulillah” when you stub your toe. It is… also technically right.' },
  { id: 'habibi', am: 'حبيبي', roman: 'habibi / habibti', means: 'my dear (said to everyone, constantly)', fits: ['partner', 'vendor', 'brother', 'market'], land: '“Ya habibi!” The vendor laughs and drops the price: you speak Egyptian now.', blunder: 'You call the grandfather “habibi.” He allows it, with an expression you will see in your dreams.' },
  { id: 'mashi', am: 'ماشي', roman: 'mashi', means: 'okay', fits: ['partner', 'brother', 'fight'], land: '“Mashi, mashi.” Two words, and somehow you sound like you live here.', blunder: '“Mashi,” you agree, to something you did not understand. You have apparently agreed to host the whole family for Eid.' },
  { id: 'yalla', am: 'يلا', roman: 'yalla', means: 'come on! let’s go!', fits: ['market', 'brother', 'sham-el-nessim'], land: '“Yalla!” you tell the brother, already halfway out the door. He grins: finally, someone with energy.', blunder: '“Yalla, yalla,” you hurry the grandfather through his prayers. Oh no.' },
  { id: 'maalesh', am: 'معلش', roman: 'ma’lesh', means: 'never mind; sorry; it happens', fits: ['after-offend', 'fight', 'confrontation'], land: '“Ma’lesh.” The magic word: sorry, it happens, let it go. It lands, softly.', blunder: 'You say “ma’lesh” about something that was definitely your fault. It does not work like that.' },
  { id: 'khalas', am: 'خلاص', roman: 'khalas', means: 'enough! / done!', fits: ['market', 'vendor'], land: '“Khalas!” you tell the vendor, and walk. He calls you back with a real price.', blunder: '“Khalas!” you tell the mother as she serves you more. The table goes silent. You have told your mother-in-law “ENOUGH.”', rude: true },
  { id: 'ramadan-kareem', am: 'رمضان كريم', roman: 'Ramadan kareem', means: 'generous Ramadan (the Ramadan greeting)', fits: ['iftar', 'mother', 'elder'], land: '“Ramadan kareem.” “Allahu akram!” comes back from the whole table. You knew the greeting. You belong a little more.', blunder: 'You wish everyone “Ramadan kareem.” It is October.' },
  { id: 'eid-mubarak', am: 'عيد مبارك', roman: 'Eid mubarak', means: 'blessed Eid', fits: ['eid-fitr', 'eid-adha', 'mother', 'elder'], land: '“Eid mubarak!” Hugs, kisses on both cheeks, and someone presses sweets into your hand.', blunder: 'You say “Eid mubarak” on an ordinary Tuesday. The doorman thanks you, suspicious.' },
];

const core: CountryPack['scenes'] = {
  dinner: {
    id: 'dinner', archetype: 'family-meal', spec: spec('dinner', 'Friday lunch', 6, 'everyday', true), setting: 'dinner', props: { label: 'molokhia · mahshi · rice · bread' },
    endLine: 'Lunch is over. Nobody has moved from the sofa in an hour. This is the plan.',
    cast: ['partner', 'mother', 'elder', 'brother'],
    intro: 'Friday lunch at the family flat: after prayers, everyone comes, and your plate will never, ever be empty. Shoes come off at the door. The mother wants you fed, the elder wants you listening, and the brother wants to see you keep up. Back home, a family lunch is a visit; here almost everyone calls caring for family a duty, and nobody calls it a chore. Eat what you are given and the table warms. Refuse everything and it insists, lovingly. You are already counted.',
    pool: {},
    reward: { etiquette: 'Adab', needHonored: 2 },
  },
  coffee: {
    id: 'coffee', archetype: 'hospitality-ritual', spec: spec('coffee', 'Tea with the family', 7, 'everyday', true), setting: 'courtyard', props: { label: 'shai bel ne’na’ · ka’k' },
    endLine: 'The fourth glass of tea is drunk. The visit is over, after several attempts to leave.',
    cast: ['partner', 'mother', 'elder'],
    intro: 'The family visit: mint tea in small glasses, very sweet, and a plate of biscuits that refills itself. The mother pours, the elder tests your patience, and your partner watches you try to leave. A long visit tells the family you came to stay, not to pass by. Back home, “no thanks” ends it. Here, good manners are taught first, and refusing once is only the opening line. Accept the glass and the visit warms. Rush for the door and the door moves farther away. You will be offered more; that is a compliment.',
    pool: {
      family: false,
      challenges: [
        { by: 'mother', id: 'sugar', text: '“Sugar?” She is already holding three spoons over your glass.', expects: ['defer', 'compliment', 'speak'], bonus: { standing: { mother: 7 } }, penalty: { standing: { mother: -3 } }, goodText: 'You accept all three. It is syrup. You say it is perfect. She refills it.', badText: 'You ask for no sugar. She makes it anyway “a little bit” sweet. It is not a little bit.' },
        { by: 'elder', id: 'insist', text: 'You try to leave. The grandfather insists you stay for one more glass. You are supposed to refuse, and then accept.', expects: ['defer', 'ask-theirs'], bonus: { standing: { elder: 8, mother: 4 } }, penalty: { standing: { elder: -8 } }, goodText: 'You refuse once, politely, then sit back down. He laughs: you know the dance.', badText: 'You actually leave. They are still at the door, waving, confused.' },
        { by: 'mother', id: 'kahk', text: 'A plate of ka’k, powdered with sugar, is pushed toward you with a look that says it is not optional.', expects: ['defer', 'compliment', 'joke'], bonus: { standing: { mother: 5 } }, penalty: { standing: { mother: -3 } }, goodText: 'You eat one. Then another. You are now wearing powdered sugar. She is delighted.', badText: 'You wave it away. The plate stays exactly where it is.' },
      ],
      ambient: [
        { by: 'elder', text: 'tells you about the Cairo of his youth, when the trams ran on time. Allegedly.', deltas: {} },
        { by: 'partner', text: 'quietly shows you how to hold the hot glass: by the rim, not the middle.', deltas: { loveYou: 2, language: 1 } },
        { by: 'mother', text: 'refills a glass that was not empty.', deltas: {} },
      ],
    },
    hidden: ['inside-joke', 'hold-hands'],
    reward: { etiquette: 'Diyafa', needHonored: 2 },
  },
  market: {
    id: 'market', archetype: 'market', spec: spec('market', 'Khan el-Khalili', 7, 'everyday', true), setting: 'market', props: { label: 'Khan el-Khalili' },
    endLine: 'You come home from Khan el-Khalili with a lantern, a scarf, and a story.',
    cast: ['partner', 'vendor', 'stranger'],
    intro: 'Khan el-Khalili: six hundred years of bazaar, lanterns, spices and perfume, and every shopkeeper has already spotted you. They want a sale, your partner wants you at ease, and a stranger or two may want to practice English. How you treat people who owe you nothing says a great deal. Back home you take a stranger at his word and call it friendliness; here trust comes slowly, so a stranger’s help is a small gift. Laugh, counter, and you win a friend. Pay the first price and you win only the lantern.',
    pool: {
      family: false,
      challenges: [
        { by: 'vendor', id: 'price', text: 'The shopkeeper offers you tea, a seat, and a price for a brass lantern. It is roughly the khawaga price. He waits, smiling.', expects: ['joke', 'ask-theirs', 'speak'], bonus: { standing: { vendor: 8 }, language: 2 }, penalty: { standing: { vendor: -2 } }, goodText: 'You drink the tea, laugh, counter, laugh again. He calls you his brother. The price halves.', badText: 'You pay it. He looks almost disappointed. The whole alley now knows your face.' },
        { by: 'stranger', id: 'directions', text: 'You are lost somewhere between the spice market and the gold street. A student asks, in careful English, where you are trying to go.', expects: ['share-true', 'ask-theirs', 'joke'], bonus: { standing: { stranger: 10 } }, penalty: { standing: { stranger: -2 } }, goodText: 'You admit you are completely lost. They walk you there themselves, chatting the whole way.', badText: 'You insist you know where you are going. You do not.' },
        { by: 'stranger', id: 'exchange', text: '“I want to practice my English. You want to learn Arabic, yes? Same time next week, at the ahwa?”', expects: ['share-true', 'ask-theirs', 'compliment', 'joke'], bonus: { standing: { stranger: 12 }, language: 3 }, penalty: { standing: { stranger: -5 } }, goodText: 'You trade numbers. A language exchange: your first friendship here that is yours, not your partner’s.', badText: 'You say “maybe.” They nod politely. The moment passes.' },
      ],
      ambient: [
        { by: 'partner', text: 'haggles for saffron in rapid Arabic and wins. You understood one word: “la,” no.', deltas: { language: 1 } },
        { by: 'vendor', text: 'calls “Welcome to Alaska!” at you, for reasons nobody can explain.', deltas: { spirit: -1 } },
        { by: 'partner', text: 'steers you by the elbow away from a “guide” you never asked for.', deltas: { loveYou: 2 } },
      ],
    },
    hidden: ['inside-joke', 'hold-hands'],
    reward: { friend: 'a language exchange at the ahwa', needHonored: 2 },
  },
  shimagle: {
    id: 'shimagle', archetype: 'elders-negotiation', spec: spec('shimagle', 'Reading the Fatiha', 8, 'tense', true), setting: 'courtyard',
    endLine: 'The men read the Fatiha together, hands open. The mother ululates from the kitchen. Whatever was said, it sounds like a family beginning.',
    cast: ['advocate', 'elder', 'mother', 'brother'],
    intro: 'The formal visit to ask for the hand: the families agree the shabka (the gold), the mahr, and the apartment, then read the Fatiha together to seal it. Your stand-in elder speaks for you. The elder wants respect, the mother wants calm, the brother wants the apartment settled, and the room wants to hear you listen. Back home you would say the match is your business. Here, making their parents proud is the goal of nearly everyone, so the match is the family’s pride too. Let your elder speak and the room warms. Interrupt, and the Fatiha waits. You are being welcomed, not examined.',
    forbidden: { moves: ['joke', 'flirt', 'show-off', 'share-yours', 'hold-hands', 'inside-joke'], except: ['advocate'], text: 'You speak out of turn. The grandfather looks at your stand-in elder as if to ask: did you not explain anything to this person?' },
    pool: {
      family: false,
      challenges: [
        { by: 'brother', id: 'shaqqa', text: 'The brother asks about the apartment: where it is, who owns it, and whether it is furnished. In Egypt, the apartment comes first.', expects: ['defer', 'share-true'], bonus: { standing: { brother: 8, mother: 4 } }, penalty: { standing: { brother: -8 }, suspicion: 2 }, goodText: 'You answer honestly and let your elder handle the details. The brother seems satisfied. For now.', badText: 'You say you will “figure it out.” The brother writes something down. Mentally.' },
        { by: 'mother', id: 'shabka', text: 'The mother mentions, very casually, what her sister’s daughter received as shabka. The number is in grams of gold.', expects: ['defer', 'ask-theirs'], bonus: { standing: { mother: 9 } }, penalty: { standing: { mother: -8 } }, goodText: 'You ask what the shabka means to her, and let your elder talk grams. She approves of the question.', badText: 'You ask if it has to be gold. A very long silence.' },
        { by: 'elder', id: 'faith', text: 'The grandfather asks, gently and directly, about your faith, and how your children will be raised.', expects: ['share-true', 'defer'], bonus: { standing: { elder: 9 } }, penalty: { standing: { elder: -8 } }, goodText: 'You answer him honestly and respectfully, without pretending. He respects the honesty more than he expected to.', badText: 'You give a vague answer. He hears it as an answer.' },
        { by: 'advocate', id: 'brief', text: 'Your stand-in elder leans over: “Tell me one true thing about why you love this family’s child. I will say it better.”', expects: ['share-true', 'compliment'], bonus: { standing: { advocate: 10, elder: 4, mother: 4 } }, penalty: { standing: { advocate: -4 } }, goodText: 'You tell him. He says it in Arabic, slower and grander. The mother presses a hand to her heart.', badText: 'You shrug. He improvises something about your “excellent teeth.”' },
      ],
      ambient: [
        { by: 'elder', text: 'offers your stand-in elder a cigarette. A good sign, apparently.', deltas: {} },
        { by: 'mother', text: 'brings out a tray of sherbet, which is not sorbet, which you learn the hard way.', deltas: {} },
        { by: 'advocate', text: 'tells a joke that makes the whole room laugh. You laugh too, a second late.', deltas: { language: 1 } },
      ],
    },
    hidden: ['inside-joke', 'hold-hands', 'flirt'],
    reward: { approval: true, needHonored: 3, needFamily: 50 },
  },
  fight: fightScene('Arabic', ['calls their mother mid-fight, “just to ask something.”', 'says “ma’lesh” in a tone that does not mean ma’lesh.']),
  wedding: {
    id: 'wedding', archetype: 'wedding', spec: spec('wedding', 'The katb el-kitab and the zaffa', 10, 'high', true), setting: 'wedding', sets: 'married',
    endLine: 'Married. Deafened by drums. Covered in someone else’s perfume. The DJ has just started.',
    cast: ['partner', 'mother', 'elder', 'brother'],
    intro: 'The katb el-kitab, the signing of the marriage contract, then the zaffa: a procession with drums, horns and dancers that walks you both into the hall. Then four hundred guests. The elder wants the contract right, the brother wants you dancing, the mother wants you fed, and your partner wants you beside them. Today two families become one, and the drums say so. Back home a wedding is the finish line; here most people call children a duty to society, so the first question after the congratulations is babies. Dance, and they cheer. Hide, and they find you. You are the reason for the noise. Ten actions.',
    pool: {
      family: false,
      challenges: [
        { by: 'elder', id: 'kitab', text: 'At the signing, the sheikh asks the questions, and the grandfather, as witness, watches you answer.', expects: ['defer', 'share-true'], bonus: { standing: { elder: 10, mother: 6 }, loveThem: 4 }, penalty: { standing: { elder: -8 } }, goodText: 'You answer clearly and sign. The grandfather shakes your hand, then pulls you into a hug.', badText: 'You sign before he finishes reading. The sheikh starts again.' },
        { by: 'brother', id: 'zaffa', text: 'The zaffa drums start. The brother pulls you into the middle of the procession and the dancers circle you.', expects: ['show-off', 'joke', 'defer'], bonus: { standing: { brother: 8, mother: 5 }, loveThem: 4 }, penalty: { standing: { brother: -4 } }, goodText: 'You dance. Badly, wholeheartedly. The drummers speed up just for you. The hall goes wild.', badText: 'You shuffle at the edge. Someone kindly pulls you in, then lets you go again.' },
        { by: 'partner', id: 'video-call', text: 'Your family back home is on a video call, frozen mid-sentence, asking what is going on.', expects: ['share-yours', 'ask-theirs', 'share-true'], bonus: { loveThem: 4, standing: { mother: 4 } }, penalty: { spirit: -4 }, goodText: 'You turn the phone around. Both families wave at each other across a sea.', badText: 'You hang up “to call back later.” You do not call back later.' },
        { by: 'mother', id: 'sharbat', text: 'Your new mother-in-law offers you the first glass of sharbat, the wedding drink, in front of everyone.', expects: ['defer', 'compliment', 'speak'], bonus: { standing: { mother: 10 }, loveThem: 3 }, penalty: { standing: { mother: -10 } }, goodText: 'You take it with your right hand and thank her. The aunts ululate.', badText: 'You take it with your left hand. Six hundred people see your left hand.' },
      ],
      ambient: [
        { by: 'mother', text: 'ululates so loudly the band stops for a second.', deltas: {} },
        { by: 'elder', text: 'gives a blessing that goes on for some time. You catch “God” and your own name.', deltas: { language: 1 } },
        { by: 'partner', text: 'squeezes your hand under the table. “We did it,” they whisper.', deltas: { loveYou: 3 } },
        { by: 'brother', text: 'gives a toast. Everyone laughs. You laugh too. Later you learn it was about you.', deltas: {} },
      ],
    },
    hidden: ['inside-joke', 'hold-hands'],
  },
  confrontation: confrontationScene(),
};

export const EGYPT: CountryPack = {
  id: 'egypt',
  name: 'Egypt',
  city: 'Cairo',
  airport: 'Cairo International',
  colors: [0xce1126, 0xf3e6cf, 0x2b2b2b],
  roles: { mother: 'mother', elder: 'grandfather', brother: 'brother' },
  advocate: { title: (n) => `Hagg ${n}`, label: 'your stand-in elder' },
  lang: {
    name: 'Arabic',
    move: 'Try Arabic',
    words,
    mistranslations: [
      { said: 'She asked how many grams of gold the shabka will be.', told: 'She says you are very welcome here.' },
      { said: 'He asked who will own the apartment, on paper.', told: 'He says the weather in America must be nice.' },
      { said: 'She asked if the papers for the visa are ready yet.', told: 'She asks if you like the molokhia.' },
    ],
    softenings: ['Your partner translates: “She says you look… healthy.” She did not say healthy.', 'Your partner translates: “He says welcome.” It was a four-minute speech about your shoes.'],
    insidePhrases: ['ya habibi, babe', 'a molokhia emergency', 'mashi, love', 'the insha’allah look', 'khawaga special'],
  },
  flavor: {
    foreigner: 'khawaga', staple: 'bread', secretTown: 'Alexandria', exportBiz: 'cotton export business',
    community: 'the building’s gam’eya, the savings circle', wiseFigure: 'Hatshepsut', papers: 'Arabic',
  },
  arrival: (p) => `Week 1. You landed at Cairo International this morning. ${p} met you with flowers… and a handshake. A firm one. Public affection waits for marriage here.`,
  family: {
    feed: { id: 'plate', text: 'The mother fills your plate again before you have finished. “Kol, kol!” Eat, eat. Everyone watches.', expects: ['defer', 'compliment', 'speak'], bonus: { standing: { mother: 8 }, loveThem: 3 }, penalty: { standing: { mother: -8 } }, goodText: 'You eat it, with your right hand and real enthusiasm. The table erupts. You are, briefly, family.', badText: 'You put your hand over your plate. The table goes quiet.' },
    story: { id: 'hatshepsut', text: 'The grandfather begins the story of Hatshepsut, the queen who ruled as pharaoh, slowly, watching to see if you care.', expects: ['ask-theirs'], bonus: { standing: { elder: 7 }, language: 3 }, penalty: { standing: { elder: -3 } }, goodText: 'You ask why she wore the false beard. His eyes light up. The story gets longer, and better.', badText: 'You drift. He notices, and finishes the story for the others.' },
    moneyQ: { id: 'money-question', text: '“So,” says the brother, “in America, how much is your salary? In dollars. Roughly.”', expects: ['share-true', 'ask-theirs'], bonus: { suspicion: -2, standing: { brother: 4 } }, penalty: { suspicion: 4 }, goodText: 'You answer honestly and turn it back: what does he dream of? The tension eases.', badText: 'You dodge it. He smiles like he learned something anyway.' },
    translate: 'says something long and warm in Arabic. Your partner translates: “She says welcome.” It was much longer than “welcome.”',
  },
  cuts: cutsFor('egypt'),
  scenes: core,
  holidays: [
    { id: 'mawlid', name: 'Mawlid al-Nabi', week: 1, when: 'August 25–26, 2026', blurb: 'The Prophet’s birthday: sweets everywhere, and sugar dolls and horses (aroset el-mawlid) given to children.', scene: holiday('mawlid', 'Mawlid al-Nabi', 7, 'street', ['partner', 'mother', 'brother'],
      'Mawlid al-Nabi, the Prophet’s birthday, the week you arrive. The streets are lined with stalls of sweets, and children carry sugar brides and sugar horsemen. The mother has bought you one. She wants you to take part, the brother wants to see you eat it, and your partner wants you to feel welcome. Back home a birthday is a party; here religion is very important to nearly everyone, so this is a day of joy and devotion together. Accept the sweet and say thank you, and you already belong. Wave it away, and she keeps it for you.', 'The sweets are eaten. The sugar bride is on the shelf. You were welcomed with sugar, which feels right.',
      [
        { by: 'mother', id: 'aroosa', text: 'The mother gives you a sugar doll, a little bride in a paper dress. It is traditionally for children. She watches your face.', expects: ['compliment', 'ask-theirs', 'speak'], bonus: { standing: { mother: 8 }, loveThem: 2 }, penalty: { standing: { mother: -4 } }, goodText: 'You are genuinely delighted, and ask about it. She explains, beaming. You keep it on your nightstand.', badText: 'You thank her and put it in a bag. She sees it go in the bag.' },
        { by: 'brother', id: 'halawa', text: 'The brother dares you to try every kind of sweet on the stall. Every kind.', expects: ['joke', 'show-off', 'defer'], bonus: { standing: { brother: 8 } }, penalty: { playerPride: 3 }, goodText: 'You try all eleven. Your teeth hurt. He is impressed against his will.', badText: 'You stop at three. He finishes the rest, slowly, while looking at you.' },
      ]) },
    { id: 'iftar', name: 'Ramadan iftar', week: 26, when: 'Ramadan, from about February 9, 2027', blurb: 'During Ramadan the family fasts from dawn to sunset, then breaks the fast together at iftar: dates, water, then everything.', scene: holiday('iftar', 'Iftar in Ramadan', 8, 'feast', ['partner', 'mother', 'elder', 'brother'],
      'Ramadan. Lanterns everywhere. The whole family has fasted since dawn. Now everyone sits at the table, food in front of them, waiting for the call to prayer at sunset. Nobody touches anything. The mother wants you patient, the elder wants you seated, the brother wants to see you wait, and your partner wants you to see why. This is the evening the whole day was for. Back home a hungry table is a hurry; here religion is very important to nearly everyone, and the wait is the point. Wait with them and the first dates taste like gratitude. Reach early and the family forgives you, and remembers.', 'The fast is broken, the plates are empty, and the TV serials are starting. Ramadan kareem.',
      [
        { by: 'elder', id: 'maghrib', text: 'The call to prayer starts. The grandfather breaks his fast with a date and water, then offers you a date first.', expects: ['defer', 'speak', 'ask-theirs'], bonus: { standing: { elder: 9 }, spirit: 2 }, penalty: { standing: { elder: -5 } }, goodText: 'You take it with your right hand, wait, and eat it after him. Simple. Exactly right.', badText: 'You were already eating, a little, before the call. He saw.' },
        { by: 'mother', id: 'qatayef', text: 'After the meal, the mother brings out qatayef, the Ramadan pancakes, stuffed with nuts. She made them for you.', expects: ['compliment', 'defer', 'speak'], bonus: { standing: { mother: 8 }, loveThem: 2 }, penalty: { standing: { mother: -4 } }, goodText: 'You eat three. She makes a fourth appear. You eat the fourth.', badText: 'You say you are too full. She is not having it.' },
      ], { props: { label: 'dates · lentil soup · fattah · qatayef' }, ambient: ['partner|hands you a glass of qamar el-din, apricot, the color of the lanterns.|love'], reward: { etiquette: 'Ramadan', needHonored: 1, needFlag: 'fasted' } }) },
    { id: 'eid-fitr', name: 'Eid al-Fitr', week: 29, when: 'about March 10, 2027', blurb: 'The end of Ramadan: new clothes, the Eid prayer, ka’k cookies, visits to every relative, and money for the children.', scene: holiday('eid-fitr', 'Eid al-Fitr', 7, 'courtyard', ['partner', 'mother', 'brother', 'elder'],
      'Eid al-Fitr. Everyone is in new clothes, the ka’k has been baking for days, and today you will visit every relative in Cairo. Children expect eidiya, a little money, from every adult. You are an adult. The mother wants you on every doorstep, the brother wants to count your visits, and the elder wants to see you greet each relative. Back home, that would be a lot of cousins; here almost everyone calls caring for family a duty, and no visit is a chore. Greet everyone and carry small change, and the day is warm. Skip a house, and the house will know.', 'Eid mubarak. You have visited eleven households and eaten ka’k at all of them.',
      [
        { by: 'brother', id: 'eidiya', text: 'The brother’s kids line up in front of you, hands out, grinning. Eidiya.', expects: ['joke', 'defer', 'speak'], bonus: { standing: { brother: 8, mother: 4 } }, penalty: { standing: { brother: -4 } }, goodText: 'You hand out crisp new notes with great ceremony. The kids cheer. The brother pretends not to be touched.', badText: 'You have no small notes. You hand out an IOU. It is not well received.' },
        { by: 'mother', id: 'kahk', text: 'The mother made a hundred ka’k for Eid and wants to know which is your favorite.', expects: ['ask-theirs', 'compliment'], bonus: { standing: { mother: 7 } }, penalty: { standing: { mother: -3 } }, goodText: 'You ask her which is hers. The date-filled ones. Yours too, then. She knew.', badText: 'You say they all taste the same. They are all different. You will learn.' },
      ]) },
    { id: 'sham-el-nessim', name: 'Sham el-Nessim', week: 37, when: 'May 3, 2027', blurb: 'The spring festival, older than the pyramids: everyone goes outdoors for a picnic of salted fish, onions and colored eggs.', scene: holiday('sham-el-nessim', 'Sham el-Nessim', 7, 'river', ['partner', 'brother', 'stranger'],
      'Sham el-Nessim: “smelling the breeze.” All of Cairo is picnicking on the Nile. The menu is fesikh, fermented salted fish. The brother is about to unwrap it with ceremony, a stranger offers you a colored egg, and your partner wants to see you laugh. Today is the lightest day of the year, so be light. Try the fish and you are part of the picnic. Decline, and nobody minds; you will only hear about it. The bravado is yours. The fish is only fish.', 'You smelled the breeze. You smelled a great deal more than the breeze. Happy spring.',
      [
        { by: 'brother', id: 'fesikh', text: 'The brother unwraps the fesikh with ceremony and holds out a piece. Everyone is watching. Everyone.', expects: ['defer', 'joke', 'show-off'], bonus: { standing: { brother: 9 }, loveThem: 2 }, penalty: { playerPride: 4 }, goodText: 'You eat it. You live. The whole picnic cheers. The brother announces you are Egyptian now.', badText: 'You go pale and decline. The brother eats it in front of you, slowly.' },
        { by: 'stranger', id: 'eggs', text: 'A family on the next blanket offers you a colored egg and asks where you are from.', expects: ['ask-theirs', 'share-yours', 'speak'], bonus: { standing: { stranger: 10 }, language: 2 }, penalty: {}, goodText: 'You trade eggs and stories. You leave with a new friend’s number.', badText: 'You smile and look away. They go back to their picnic.' },
      ], { ambient: ['partner|ties a scarf over your nose against the fesikh, laughing.|love'] }) },
    { id: 'eid-adha', name: 'Eid al-Adha', week: 39, when: 'about May 16, 2027', blurb: 'The feast of the sacrifice: the family shares meat with neighbors and the poor, and everyone gathers.', scene: holiday('eid-adha', 'Eid al-Adha', 8, 'feast', ['partner', 'mother', 'elder', 'brother'],
      'Eid al-Adha, the big feast. The family shares the meat three ways: for the family, for friends and neighbors, and for those in need. You are in charge of delivering the neighbors’ share. The mother wants it done properly, the elder wants to see you carry it, and the brother wants to see you find the right doors. Today is about giving rather than being given to. Deliver well and every neighbor learns your name. Get lost in the stairwell and they learn it faster. You were trusted with the neighbors; that is an honor.', 'Eid mubarak. Every neighbor in the building now knows your name.',
      [
        { by: 'elder', id: 'share', text: 'The grandfather explains the three shares, and hands you the bags for the neighbors. He wants to see how you do it.', expects: ['defer', 'ask-theirs'], bonus: { standing: { elder: 10 }, spirit: 3 }, penalty: { standing: { elder: -5 } }, goodText: 'You deliver every bag, stay for tea at three doors, and come back glowing. He nods: that is the point.', badText: 'You leave the bags outside the doors and run. Efficient. Missing the point.' },
        { by: 'mother', id: 'fatta', text: 'The mother serves fatta, the Eid dish, and waits for your verdict.', expects: ['compliment', 'speak'], bonus: { standing: { mother: 8 } }, penalty: { standing: { mother: -4 } }, goodText: '“Ma sha’ allah,” you say, and mean it. She serves you twice as much as anyone else.', badText: 'You ask what is in it. She tells you. All of it.' },
      ], { props: { label: 'fatta · kofta · rice · bread' } }) },
  ],
  tabooEtiquettes: ['Adab', 'Diyafa'],
  fast: {
    from: 25, to: 28, name: 'Ramadan', etiquette: 'Ramadan',
    prompt: (p) => `A month of fasting from dawn to sunset: no food, no water, until iftar. ${p}’s family keeps it strictly. You are not Muslim; nobody expects you to. Everybody will notice if you do. You may think of it as a diet. Here religion is very important to nearly everyone, and the fast is shared, not a test.`,
    yes: 'You fast with them, dawn to dusk. By day three you understand the iftar cheer. The mother is moved, quietly.',
    no: 'You won’t fast, but you’ll eat out of sight during the day. The mother appreciates the discretion.',
  },
  season: { from: 30, to: 38, arrives: 'The khamaseen, the hot spring winds, arrive: days of dust, orange skies and grit in your teeth. A good time to have friends.', lonely: 'The khamaseen blows sand against the windows all day. You have nobody to call.' },
  notes: { 2: 'The building’s doorman, the bawab, has decided he is personally responsible for you.', 24: 'Ramadan is coming. Lanterns are going up on every balcony, and the family is planning the iftars.', 52: 'A whole year in Cairo. The cameras are setting up for the Tell-All.' },
  fights: {
    work: { title: 'Whether you keep working', setup: (p) => `${p} says that after the wedding, the family expects one of you to stop working “to look after the home,” and has a clear idea which one. It is only the two of you tonight, and the question is whose life gets folded. You thought it was a coin toss. Here, most people say men should have first claim on scarce jobs, so the family’s answer was ready before you spoke. Ask ${p} what ${p} wants, not what the family expects, and you may rewrite it together. Argue with the family’s idea, and you will argue with the whole flat.`, value: ['Independence', 'Ambition', 'Respect'] as Value[], basis: 'gender' }, // 89% agree men should get scarce jobs first (Q33), US 5%
    children: { title: 'When are the babies coming?', setup: (p) => `${p}’s mother has started asking every visitor to pray for “good news.” ${p} says it is time to talk about children. Now. Tonight. It is about the shape of your future, and how soon it is expected. Back home, you plan children like a project. Here, most people call them a duty to society, and the visitors are already praying. Listen first and you may agree on the timing. Flinch, and you will agree on nothing.`, value: ['Family', 'Freedom', 'Independence'] as Value[], basis: 'children' },
    faith: { title: 'Faith and the children', setup: (p) => `${p} says the children will be raised Muslim. It is not a question. You realize you never actually discussed it. It is only the two of you tonight, and what is at stake is what the home will teach. You assumed faith was something children pick later. Here, most parents name religious faith as something to teach, so for ${p} this was never a question to ask. Ask what ${p} hopes the children will carry, and you may find room for yours. Argue the choice, and you argue with the whole family.`, value: ['Faith', 'Tradition', 'Honesty'] as Value[], basis: 'faith' },
    money: { title: 'The money for the brother', setup: (p) => `${p}’s brother needs money for his own apartment, so he can marry. ${p} already said yes. With your money. Tonight it is only the two of you, and trust, not cash, is the question. Back home, a loan to a brother-in-law comes with a spreadsheet. Here, almost everyone calls caring for family a duty, and ${p} may not have seen a choice. Ask before you accuse, and you both come out whole. Win the argument, and you may lose the evening.`, value: ['Independence', 'Generosity', 'Family'] as Value[], basis: 'family' },
  },
  wise: { title: 'Wise as Hatshepsut', verdicts: ['You saw through it, kept your dignity, and walked away wiser. Hatshepsut would approve.', 'Not the love story you came for. The one you needed.'] },
  tellall: { welcome: 'fifty-two weeks in Cairo', flightHome: 'Some love stories end at Cairo International. This one did.', holiday: 'The first fesikh with a khawaga. We will not forget it.' },
  map: mapFrom('The family building, Cairo', [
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
  ], { 0: 0xd8c49a, 2: 0x8c2f39, 3: 0x2e6f74, 4: 0x6f9a4a, 5: 0xb5835a }),
  stings: {
    mother: ['“My son could have married his cousin. She is a doctor now.”'],
    brother: ['“Khawagas always say ‘I love Egypt’ on the first day.”'],
  },
};
