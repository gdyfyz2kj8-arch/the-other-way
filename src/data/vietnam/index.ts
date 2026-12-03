import type { CountryPack } from '../pack';
import type { Word } from '../../core/language';
import type { Value } from '../../core/characters';
import { spec, fightScene, confrontationScene, mapFrom, holiday } from '../shared';
import { cutsFor } from '../cuts';

/*
 * Vietnam, from WVS Wave 7 (2020, n = 1,200):
 * - 72.1% no religious denomination, 22.4% Buddhist (Q289); religion very important for only 12% (Q6)
 *   but the family keeps an ancestor altar: faith here is duty to the dead, not doctrine
 * - having children is a duty to society: 73% agree (Q37), US 10%: Vietnam's first big fight
 * - caring for an ill parent a child's duty: 92% (Q38): living with the in-laws
 * - 46% never discuss politics with friends (Q200): politics is a taboo topic
 * - 65% would not want an unmarried couple as neighbors (Q25); divorce justifiable 5.2 / 10 (Q185)
 * - no fasting season in the pack: Buddhist vegetarian days on the 1st and 15th are flavor only
 */

const words: Word[] = [
  { id: 'xin-chao', am: 'xin chào', roman: 'xin chào', means: 'hello (polite)', fits: ['market', 'stranger', 'vendor'], land: '“Xin chào!” The vendor giggles at your tones, then beams.', blunder: 'You get the tones wrong. You have said something about a pot of porridge.' },
  { id: 'cam-on', am: 'cảm ơn', roman: 'cảm ơn', means: 'thank you', fits: ['market', 'vendor', 'stranger', 'dinner'], land: '“Cảm ơn!” She waves it away, delighted.', blunder: 'You say “cảm ơn” to the mother for every dish, all twelve. She starts to wonder if you are being formal on purpose.' },
  { id: 'a', am: 'ạ', roman: 'ạ', means: 'the politeness particle: put it at the end of anything said to an elder', fits: ['elder', 'mother', 'shimagle'], land: '“Cảm ơn bà ạ.” Grandmother pats your hand: the foreigner knows ạ!', blunder: 'You put “ạ” at the end of a sentence to the dog. The dog is honored.' },
  { id: 'chao-ba', am: 'cháu chào bà', roman: 'cháu chào bà', means: '“your grandchild greets you, grandmother”: the correct greeting', fits: ['elder', 'tet', 'shimagle'], land: '“Cháu chào bà ạ.” You called yourself her grandchild. Grandmother has to sit down, she is so pleased.', blunder: 'You say “chào em” to grandmother. You have called her your little sister.', rude: true },
  { id: 'moi', am: 'mời', roman: 'mời', means: 'please (inviting someone to eat first)', fits: ['dinner', 'elder', 'tet'], land: 'Before you eat, you say “mời bà, mời bác.” You invited the elders to start first. The table goes quiet with approval.', blunder: 'You say “mời” and then start eating yourself.' },
  { id: 'ngon', am: 'ngon quá', roman: 'ngon quá!', means: 'so delicious!', fits: ['dinner', 'mother', 'market', 'tet'], land: '“Ngon quá!” The mother refills your bowl before you can blink.', blunder: 'You say “ngon quá” about the fish sauce. Straight. She looks impressed and worried.' },
  { id: 'khong-sao', am: 'không sao', roman: 'không sao', means: 'no problem; it’s nothing', fits: ['after-offend', 'fight', 'partner'], land: '“Không sao.” It lands softly: let it go.', blunder: 'You say “không sao” about something that was very much a problem.' },
  { id: 'mot-hai-ba-yo', am: 'một, hai, ba, dzô!', roman: 'một, hai, ba, dzô!', means: 'one, two, three, cheers! (and drink)', fits: ['brother', 'wedding', 'tet'], land: '“Một, hai, ba, DZÔ!” The uncles roar. You are one of the men now. You will regret this tomorrow.', blunder: 'You shout it and do not drink. The uncles look betrayed.' },
  { id: 'anh-yeu-em', am: 'anh yêu em / em yêu anh', roman: 'yêu', means: 'I love you (the pronouns depend on who is older)', fits: ['partner'], land: 'You get the pronouns right. Your partner looks at you for a long, long time.', blunder: 'You get the pronouns backward. You have declared love as their younger sibling.' },
  { id: 'bao-nhieu', am: 'bao nhiêu?', roman: 'bao nhiêu?', means: 'how much?', fits: ['market', 'vendor'], land: '“Bao nhiêu?” She answers in Vietnamese. She answered you as a person, not a tourist.', blunder: 'You ask “bao nhiêu” and cannot understand the number. You pay with a large note. You get change in rambutans.' },
  { id: 'chuc-mung-nam-moi', am: 'chúc mừng năm mới', roman: 'chúc mừng năm mới', means: 'Happy New Year (for Tết)', fits: ['tet', 'mother', 'elder', 'kitchen-gods'], land: '“Chúc mừng năm mới!” A red envelope appears in your hand. You are, apparently, still a child.', blunder: 'You say it in June. Everyone laughs, kindly.' },
  { id: 'troi-oi', am: 'trời ơi', roman: 'trời ơi!', means: 'oh heavens! (for everything)', fits: ['market', 'brother', 'partner', 'mid-autumn'], land: '“Trời ơi!” you say at the traffic. A whole café laughs: the foreigner gets it.', blunder: '“Trời ơi,” you say to grandmother’s news that she is ill. Too much drama for the moment.' },
];

const core: CountryPack['scenes'] = {
  dinner: {
    id: 'dinner', archetype: 'family-meal', spec: spec('dinner', 'Dinner on the floor mat', 6, 'everyday', true), setting: 'dinner', props: { label: 'cá kho · canh chua · rau muống · rice' },
    endLine: 'Dinner is over. Grandmother has put the last piece of fish in your bowl. Again.',
    cast: ['partner', 'mother', 'elder', 'brother'],
    intro: 'Dinner at home, on a mat on the floor: rice, braised fish and morning glory. Sandals wait in a row outside the door. You eat in order of age. You are… not the oldest. Grandmother wants your bowl full, and the mother wants you to wait your turn. Back home, the hungriest eats first. Here, obedience is among the first things taught to children, so age sets the order. Wait, and grandmother gives you the best piece. Reach early, and she gives it anyway, with a look.',
    pool: {},
    reward: { etiquette: 'Lễ phép', needHonored: 2 },
  },
  coffee: {
    id: 'coffee', archetype: 'hospitality-ritual', spec: spec('coffee', 'Tea with grandmother', 7, 'everyday', true), setting: 'tea', props: { label: 'trà · hạt dưa · bánh' },
    endLine: 'The tea is cold. Grandmother has told you everything about the family, and nothing about herself.',
    cast: ['partner', 'mother', 'elder'],
    intro: 'Green tea in tiny cups with grandmother, sunflower seeds in a dish, and a slow conversation. The pot is refilled from a thermos. Hurry is the only rude thing here. Grandmother wants company, the mother wants you to pour for her first, and your partner wants you to stay. Tea with grandmother is how a family says it will look after its own. Back home you would phone; here almost everyone calls caring for the old a child’s duty, and a visit is part of it. Pour first and she tells you everything. Check your phone and she tells you less.',
    pool: {
      family: false,
      challenges: [
        { by: 'elder', id: 'pour', text: 'Grandmother’s cup is empty. Your partner’s eyes flick from the teapot to you.', expects: ['defer', 'speak'], bonus: { standing: { elder: 8, mother: 4 } }, penalty: { standing: { elder: -5 } }, goodText: 'You pour for grandmother first, with two hands. She nods, very slightly. You have been noticed.', badText: 'You pour for yourself. Grandmother waits until your partner pours for her.' },
        { by: 'elder', id: 'age', text: 'Grandmother asks how old you are, and how old your parents are. She is working out what to call you.', expects: ['share-true', 'ask-theirs'], bonus: { standing: { elder: 7 } }, penalty: { standing: { elder: -3 } }, goodText: 'You answer and ask what she should call you. She decides: “cháu.” Grandchild.', badText: 'You ask why it matters. In Vietnamese, it is the whole grammar.' },
        { by: 'mother', id: 'seeds', text: 'The mother shows you how to crack watermelon seeds with your teeth. She watches you try.', expects: ['joke', 'defer', 'ask-theirs'], bonus: { standing: { mother: 6 } }, penalty: { standing: { mother: -2 } }, goodText: 'You fail, comically, for ten minutes. She laughs until she cries, and cracks a handful for you.', badText: 'You give up after one. She keeps cracking them, a bit disappointed.' },
      ],
      ambient: [
        { by: 'elder', text: 'says nothing for a full minute, and drinks her tea. This is, you learn, comfortable.', deltas: { spirit: 1 } },
        { by: 'partner', text: 'teaches you the word for “tea” and laughs at your tones.', deltas: { loveYou: 2, language: 1 } },
        { by: 'mother', text: 'refills a cup that was not empty.', deltas: {} },
      ],
    },
    hidden: ['inside-joke', 'hold-hands'],
    reward: { etiquette: 'Mời trà', needHonored: 2 },
  },
  market: {
    id: 'market', archetype: 'market', spec: spec('market', 'The chợ', 7, 'everyday', true), setting: 'market', props: { label: 'chợ Đồng Xuân' },
    endLine: 'You leave the market with dragon fruit, a conical hat, and the vendor’s whole life story.',
    cast: ['partner', 'vendor', 'stranger'],
    intro: 'Đồng Xuân market and the streets around it: motorbikes inside the market somehow, baskets of fruit, and women on tiny plastic stools selling everything. The vendors want a sale, a stranger may stop to invite you to a club, and your partner wants to see you laugh. Today you learn to be a small part of a very busy place. Laugh, ask, and the vendor gives you her whole story. Rush, and she gives you the price. You are a guest in a very large room.',
    pool: {
      family: false,
      challenges: [
        { by: 'vendor', id: 'price', text: 'The fruit seller quotes a price. Her neighbor giggles. It is clearly the tourist price.', expects: ['joke', 'speak', 'ask-theirs'], bonus: { standing: { vendor: 8 }, language: 2 }, penalty: { standing: { vendor: -2 } }, goodText: 'You laugh, ask “bao nhiêu” again, properly. She laughs too and halves it.', badText: 'You pay it. The whole row of stalls now knows your face.' },
        { by: 'stranger', id: 'street', text: 'You are trying to cross the street. Six hundred motorbikes. A student appears beside you.', expects: ['share-true', 'ask-theirs', 'joke'], bonus: { standing: { stranger: 10 } }, penalty: { standing: { stranger: -2 } }, goodText: 'You admit you are terrified. “Walk slowly and never stop,” she says, and walks you across.', badText: 'You run. Every motorbike swerves. The student covers her eyes.' },
        { by: 'stranger', id: 'english-club', text: '“My English club meets at the café on Sundays. You come? We practice, you practice Vietnamese.”', expects: ['share-true', 'ask-theirs', 'compliment', 'joke'], bonus: { standing: { stranger: 12 }, language: 3 }, penalty: { standing: { stranger: -5 } }, goodText: 'You say yes. A whole café of friends, all yours.', badText: 'You say “maybe.” She smiles. The moment passes.' },
      ],
      ambient: [
        { by: 'partner', text: 'haggles over a durian in fast Vietnamese. You catch “trời ơi.” Twice.', deltas: { language: 1 } },
        { by: 'vendor', text: 'pinches your arm and says something that makes the whole row laugh.', deltas: { spirit: -1 } },
        { by: 'partner', text: 'buys you a cà phê trứng, egg coffee, and watches you take the first sip.', deltas: { loveYou: 2 } },
      ],
    },
    hidden: ['inside-joke', 'hold-hands'],
    reward: { friend: 'the Sunday English club', needHonored: 2 },
  },
  shimagle: {
    id: 'shimagle', archetype: 'elders-negotiation', spec: spec('shimagle', 'The ăn hỏi', 8, 'tense', true), setting: 'altar',
    endLine: 'The red trays are set down. The incense is lit. Whatever was said, it was said in front of the ancestors, and they are patient.',
    cast: ['advocate', 'elder', 'mother', 'brother'],
    intro: 'The ăn hỏi, the betrothal: your side arrives with red-lacquered trays of betel, tea, cakes and fruit, carried in procession. The families agree. The ancestors are told. Your stand-in uncle speaks. The elder wants the ancestors honored, the mother wants a sign you are serious, and the brother wants to see the trays carried well. Back home you would call the match your own decision; here making their parents proud is the goal of nearly everyone, so the ancestors are guests at the table too. Let your uncle speak and the incense is lit. Speak over him, and the trays wait.',
    forbidden: { moves: ['joke', 'flirt', 'show-off', 'share-yours', 'hold-hands', 'inside-joke'], except: ['advocate'], text: 'You speak before the eldest. Your stand-in uncle closes his eyes, briefly, in pain.' },
    pool: {
      family: false,
      challenges: [
        { by: 'elder', id: 'incense', text: 'Grandmother lights incense at the ancestor altar and holds out three sticks to you.', expects: ['defer', 'speak'], bonus: { standing: { elder: 10, mother: 4 } }, penalty: { standing: { elder: -8 } }, goodText: 'You bow three times and place them. Grandmother tells the ancestors your name.', badText: 'You place them without bowing. Grandmother bows twice more, to make up for it.' },
        { by: 'mother', id: 'trays', text: 'The mother counts the trays. The number has to be odd. There are… eight.', expects: ['defer', 'ask-theirs'], bonus: { standing: { mother: 9 } }, penalty: { standing: { mother: -8 } }, goodText: 'You ask what is missing. A ninth tray of fruit is found. Disaster averted, by a mango.', badText: 'You say eight is a lucky number in China. This is not China.' },
        { by: 'brother', id: 'live-where', text: 'The brother asks, politely, where you will live. He means: will his sibling still care for their parents?', expects: ['share-true', 'defer'], bonus: { standing: { brother: 8 }, suspicion: -2 }, penalty: { standing: { brother: -6 } }, goodText: 'You say the parents will always have a place with you. He bows his head. That was the answer.', badText: 'You say you will see. He sees.' },
        { by: 'advocate', id: 'brief', text: 'Your stand-in uncle whispers: “One true thing about why you love their child. I will say it properly.”', expects: ['share-true', 'compliment'], bonus: { standing: { advocate: 10, elder: 4, mother: 4 } }, penalty: { standing: { advocate: -4 } }, goodText: 'You tell him. He says it with the perfect pronouns. The mother wipes her eyes.', badText: 'You shrug. He praises your “strong, healthy appetite.”' },
      ],
      ambient: [
        { by: 'elder', text: 'offers your stand-in uncle betel. He accepts. A very good sign.', deltas: {} },
        { by: 'mother', text: 'opens each red tray, inspecting the cakes.', deltas: {} },
        { by: 'advocate', text: 'and the father find out they served in the same province. Rice wine appears.', deltas: { language: 1 } },
      ],
    },
    hidden: ['inside-joke', 'hold-hands', 'flirt'],
    reward: { approval: true, needHonored: 3, needFamily: 50 },
  },
  fight: fightScene('Vietnamese', ['goes very quiet and very polite, which is worse.', 'says “không sao” in a voice that means the opposite.']),
  wedding: {
    id: 'wedding', archetype: 'wedding', spec: spec('wedding', 'The rước dâu and the wedding', 10, 'high', true), setting: 'wedding', sets: 'married',
    endLine: 'Married. Your ears are ringing from the uncles toasting. Four hundred guests, and grandmother cried.',
    cast: ['partner', 'mother', 'elder', 'brother'],
    intro: 'The rước dâu: your procession goes to fetch your partner from their family home. You both bow before the ancestor altar and the parents, then the reception: four hundred guests and a lot of rice wine. The mother wants you respectful, the elder wants the bows right, and your partner wants you close. Today a couple becomes a household in everyone’s eyes. Back home many couples live together first; here most people would not want an unmarried couple next door, so the wedding carries real weight. Bow low and the day is gentle. Rush the bows, and the uncles will help. Ten actions.',
    pool: {
      family: false,
      challenges: [
        { by: 'elder', id: 'altar', text: 'Before you leave the family home, you both kneel before the ancestor altar and then the parents. Grandmother watches your bow.', expects: ['defer', 'share-true'], bonus: { standing: { elder: 10, mother: 6 }, loveThem: 4 }, penalty: { standing: { elder: -8 } }, goodText: 'You bow low, three times, unhurried. Grandmother presses a gold ring into your hand.', badText: 'You bow quickly, like a nod. Grandmother bows again on your behalf.' },
        { by: 'brother', id: 'dzo', text: 'The reception. The uncles’ table. The brother fills your glass with rice wine: “Một, hai, ba…”', expects: ['show-off', 'joke', 'speak'], bonus: { standing: { brother: 8, mother: 5 }, loveThem: 4 }, penalty: { standing: { brother: -4 } }, goodText: '“DZÔ!” You drink. All fourteen uncles toast you. Then again. You are family.', badText: 'You sip. The uncles look personally wounded.' },
        { by: 'partner', id: 'video-call', text: 'Your family back home is on a video call asking why you are kneeling.', expects: ['share-yours', 'ask-theirs', 'share-true'], bonus: { loveThem: 4, standing: { mother: 4 } }, penalty: { spirit: -4 }, goodText: 'You turn the phone to the altar. Both families bow, across an ocean.', badText: 'You hang up “to explain later.” You do not.' },
        { by: 'mother', id: 'rings', text: 'The mother gives you each gold jewelry in red boxes, in front of everyone, and says a few words.', expects: ['defer', 'speak', 'compliment'], bonus: { standing: { mother: 10 }, loveThem: 3 }, penalty: { standing: { mother: -10 } }, goodText: 'You accept with both hands and a bow. “Con cảm ơn mẹ.” She has to stop speaking.', badText: 'You take it with one hand. The guests notice.' },
      ],
      ambient: [
        { by: 'mother', text: 'changes into a second áo dài for the reception. Then a third.', deltas: {} },
        { by: 'elder', text: 'tells the ancestors, quietly, that it went well.', deltas: {} },
        { by: 'partner', text: 'squeezes your hand: “We did it,” they whisper.', deltas: { loveYou: 3 } },
        { by: 'brother', text: 'sings a love song on stage, at full volume. It is dedicated to you both.', deltas: {} },
      ],
    },
    hidden: ['inside-joke', 'hold-hands'],
  },
  confrontation: confrontationScene(),
};

export const VIETNAM: CountryPack = {
  id: 'vietnam',
  name: 'Vietnam',
  city: 'Hanoi',
  airport: 'Nội Bài',
  colors: [0xda251d, 0xffcd00, 0x2b2b2b],
  roles: { mother: 'mother', elder: 'grandmother', brother: 'brother' },
  advocate: { title: (n) => `Bác ${n}`, label: 'your stand-in uncle' },
  lang: {
    name: 'Vietnamese',
    move: 'Try Vietnamese',
    words,
    mistranslations: [
      { said: 'She asked if you will live with them after the wedding, like a good child.', told: 'She says you are very tall.' },
      { said: 'He asked how much you earn, exactly.', told: 'He asks if you like Vietnamese coffee.' },
      { said: 'She asked when the grandchildren are coming.', told: 'She asks if you are hungry.' },
    ],
    softenings: ['Your partner translates: “She says you look… healthy.” She said you were fat. It was a compliment.', 'Your partner translates: “He says welcome.” He said several things about your tones.'],
    insidePhrases: ['the porridge tones', 'the ninth tray', 'một hai ba, babe', 'grandmother’s last fish', 'không sao, love'],
  },
  flavor: {
    foreigner: 'Tây', staple: 'rice', secretTown: 'Đà Nẵng', exportBiz: 'coffee export business',
    community: 'the neighborhood association', wiseFigure: 'the Trưng Sisters', papers: 'Vietnamese',
  },
  arrival: (p) => `Week 1. You landed at Nội Bài this morning. ${p} met you with flowers and a motorbike. Your luggage is on the motorbike. So are you.`,
  family: {
    feed: { id: 'plate', text: 'Grandmother picks the best piece of fish with her chopsticks and puts it in your bowl. Everyone watches.', expects: ['defer', 'compliment', 'speak'], bonus: { standing: { elder: 8, mother: 4 }, loveThem: 3 }, penalty: { standing: { elder: -8 } }, goodText: 'You thank her, and put a piece in her bowl in return. The table goes quiet with approval.', badText: 'You stick your chopsticks upright in the rice. Like incense for the dead. Grandmother pulls them out, fast.' },
    story: { id: 'trung', text: 'Grandmother starts the story of the Trưng Sisters, who rode elephants against the Han, slowly, watching to see if you care.', expects: ['ask-theirs'], bonus: { standing: { elder: 7 }, language: 3 }, penalty: { standing: { elder: -3 } }, goodText: 'You ask what happened to them. She tells you, and about her own mother in the war.', badText: 'You drift. She notices, and tells the grandchildren instead.' },
    moneyQ: { id: 'money-question', text: '“So,” says the brother, “in America, how much is a house? And how much is your salary?”', expects: ['share-true', 'ask-theirs'], bonus: { suspicion: -2, standing: { brother: 4 } }, penalty: { suspicion: 4 }, goodText: 'You answer honestly and ask about his plans. It becomes a real conversation.', badText: 'You dodge. He smiles like he learned something anyway.' },
    translate: 'says something long and warm in Vietnamese. Your partner translates: “She says welcome.” It was not only welcome.',
  },
  cuts: cutsFor('vietnam'),
  scenes: core,
  holidays: [
    { id: 'mid-autumn', name: 'Tết Trung Thu', week: 5, when: 'September 25, 2026', blurb: 'The Mid-Autumn Festival: lanterns, lion dances in the street, mooncakes, and a full moon for the children.', scene: holiday('mid-autumn', 'Tết Trung Thu', 7, 'street', ['partner', 'mother', 'brother'],
      'Mid-Autumn. The street is full of star lanterns and lion dancers banging drums. The family is cutting mooncakes into careful wedges under the moon. The mother wants you to taste, the brother wants the lantern lit, and your partner wants you to share the evening. Tonight is for children, so be a little childlike. Accept the wedge and take the whole yolk, and you are in. Hesitate, and someone cuts you a smaller one, kindly. You are not just the audience; you are invited.', 'The moon is full. You ate a mooncake with a whole salted egg yolk inside. You lived.',
      [
        { by: 'brother', id: 'lion', text: 'The lion dancers stop in front of you. The brother pushes you forward: you are supposed to feed the lion an envelope.', expects: ['joke', 'show-off', 'defer'], bonus: { standing: { brother: 8 } }, penalty: { playerPride: 3 }, goodText: 'You feed the lion. It bows to you and dances for an extra minute. The kids scream.', badText: 'You back away from the lion. It follows you. It is a long minute.' },
        { by: 'mother', id: 'mooncake', text: 'The mother cuts you a slice of mooncake. Inside: lotus paste, and a whole salted duck egg yolk.', expects: ['compliment', 'speak', 'defer'], bonus: { standing: { mother: 8 } }, penalty: { standing: { mother: -4 } }, goodText: '“Ngon quá!” She cuts you another. Bigger.', badText: 'You pick out the yolk. She watches the yolk leave.' },
      ]) },
    { id: 'womens-day', name: 'Vietnamese Women’s Day', week: 9, when: 'October 20, 2026', blurb: 'October 20: everyone gives flowers to the women in their lives: mothers, grandmothers, partners, teachers.', scene: holiday('womens-day', 'Women’s Day', 7, 'courtyard', ['partner', 'mother', 'elder'],
      'October 20, Vietnamese Women’s Day. Every street corner is selling roses, and the whole family is bringing flowers home to the women in it. The mother has been waiting all day to see what you do. She wants to be remembered, the elder wants it done right, and your partner wants to see you think of others. Today a small thing, done warmly, counts for a great deal. Bring a flower and she chooses the vase. Forget, and a rose will appear anyway; this family covers for its own.', 'Flowers in every vase. Whatever you brought, the mother has put it in the best one.',
      [
        { by: 'mother', id: 'flowers', text: 'You arrive home. The mother, the grandmother and the aunts are all in the living room. Your hands are…?', expects: ['compliment', 'speak', 'share-true'], bonus: { standing: { mother: 9, elder: 5 } }, penalty: { standing: { mother: -6 } }, goodText: 'Flowers, one bunch for each. You remembered grandmother. She makes the whole room look at them.', badText: 'Empty. Your partner quietly hands you their spare bunch.' },
        { by: 'elder', id: 'grandmother', text: 'Grandmother says she is too old for flowers. She is watching the door.', expects: ['compliment', 'ask-theirs', 'defer'], bonus: { standing: { elder: 9 } }, penalty: { standing: { elder: -4 } }, goodText: 'You ask what flowers she got when she was young. Lotus. You go out and find a lotus.', badText: 'You agree she is too old. She was not too old.' },
      ]) },
    { id: 'kitchen-gods', name: 'Ông Táo', week: 23, when: 'January 30, 2027', blurb: 'The Kitchen Gods day, a week before Tết: the family sends the kitchen god to heaven to report on the year, riding a carp released into a lake.', scene: holiday('kitchen-gods', 'The Kitchen Gods', 7, 'river', ['partner', 'mother', 'elder'],
      'A week before Tết. The kitchen god goes to heaven today to report on the family, so the family has fed him well, and tonight releases a live carp, his ride, into West Lake. The mother wants the offering done right, the elder wants the story told, and your partner wants you beside them at the water. Tonight the family wants a good report, and you are part of what he reports. Help with the offering and he hears kind things. Stand apart and he hears about the carp. The god is forgiving, and the carp is just going swimming.', 'The carp is gone. The kitchen god is on his way. He will, you hope, speak well of you.',
      [
        { by: 'elder', id: 'carp', text: 'Grandmother hands you the bag with the carp. You get to release it, for the family.', expects: ['defer', 'ask-theirs', 'share-true'], bonus: { standing: { elder: 10 }, spirit: 2 }, penalty: { standing: { elder: -5 } }, goodText: 'You release it gently, and ask what he will report. “Good things,” she says. “Now.”', badText: 'You drop the bag. The carp makes its own way. Grandmother sighs.' },
        { by: 'mother', id: 'clean', text: 'The mother is cleaning the entire house before Tết. Every corner. She hands you a cloth.', expects: ['defer', 'joke'], bonus: { standing: { mother: 8 } }, penalty: { standing: { mother: -4 } }, goodText: 'You clean all day, cheerfully. She says the kitchen god will be impressed.', badText: 'You clean one shelf and sit down. The kitchen god saw.' },
      ]) },
    { id: 'tet', name: 'Tết', week: 24, when: 'February 6, 2027', blurb: 'Lunar New Year: the biggest holiday of the year. The first visitor of the year decides the family’s luck, red envelopes, bánh chưng, peach blossoms.', scene: holiday('tet', 'Tết Nguyên Đán', 8, 'feast', ['partner', 'mother', 'elder', 'brother'],
      'Tết. The house is full of peach blossoms and kumquat trees, square sticky-rice bánh chưng have been boiling all night, and the family has chosen you to be the first person through the door after midnight. Their whole year’s luck depends on your first step. The mother wants it to be a good step, the elder wants it on time, the brother wants a photograph, and your partner wants you to feel chosen. It is a joke, and also not a joke. Step in with a greeting and the year starts well. Step in with a stumble, and it starts well anyway; the family will say so.', 'Chúc mừng năm mới. You were the first foot through the door. The year, everyone agrees, has started well.',
      [
        { by: 'elder', id: 'xong-nha', text: 'Just after midnight. You step through the door first. Grandmother is waiting, watching what you say.', expects: ['speak', 'compliment', 'defer'], bonus: { standing: { elder: 10, mother: 5 }, spirit: 2 }, penalty: { standing: { elder: -8 } }, goodText: 'You wish her health and a long life, in Vietnamese. She grips your hands. The year is blessed.', badText: 'You trip on the step. Everyone pretends not to have seen. Everyone saw.' },
        { by: 'brother', id: 'li-xi', text: 'The little cousins line up in front of you, hands out: lì xì, lucky money in red envelopes.', expects: ['joke', 'defer', 'speak'], bonus: { standing: { brother: 8, mother: 4 } }, penalty: { standing: { brother: -4 } }, goodText: 'You give crisp new notes, two hands, with a wish for each. The brother is touched.', badText: 'You give money in a white envelope. White is for funerals.' },
      ], { props: { label: 'bánh chưng · giò lụa · dưa hành · mứt' }, ambient: ['partner|hands you a red envelope too. Inside, a note: “Our first Tết.”|love'] }) },
    { id: 'hung-kings', name: 'Giỗ Tổ Hùng Vương', week: 34, when: 'April 16, 2027', blurb: 'The Hùng Kings’ Festival honors the legendary founders of the country: families pilgrimage to the temple and make offerings.', scene: holiday('hung-kings', 'The Hùng Kings’ Festival', 7, 'shrine', ['partner', 'elder', 'stranger'],
      'The Hùng Kings’ Festival. The family drives to the temple at Phú Thọ with an offering of bánh chưng, to honor the kings who, legend says, founded the country. Half the country is on the steps with you. The elder wants you to carry the offering, a stranger wants to talk, and your partner wants to climb with you. Today you are asked to honor something that is not yours, lightly. Carry the offering carefully and the old man smiles. Hurry up the steps and the steps win. You are one of half a country; nobody is watching only you.', 'You climbed every step and brought the bánh chưng. Grandmother says the kings saw.',
      [
        { by: 'elder', id: 'legend', text: 'Grandmother tells you the legend of the dragon father and the fairy mother, whose hundred children were the first Vietnamese.', expects: ['ask-theirs', 'share-true'], bonus: { standing: { elder: 9 }, language: 2 }, penalty: { standing: { elder: -3 } }, goodText: 'You ask which children went to the mountains. She lights up: you were listening.', badText: 'You ask if it is true. She says it is truer than true.' },
        { by: 'stranger', id: 'steps', text: 'An old man is struggling up the temple steps with his offering.', expects: ['ask-theirs', 'share-true', 'speak'], bonus: { standing: { stranger: 10 }, spirit: 2 }, penalty: {}, goodText: 'You carry it for him to the top. He tells grandmother she has chosen well.', badText: 'You pass him. Your partner goes back.' },
      ]) },
  ],
  tabooEtiquettes: ['Lễ phép', 'Mời trà'],
  season: { from: 25, to: 31, arrives: 'The mưa phùn: weeks of cold spring drizzle, the walls sweating, nothing ever dries. A good time to have friends.', lonely: 'The drizzle has not stopped for a week. You have nobody to sit with at the café.' },
  notes: { 2: 'September 2, National Day. Flags on every house. Your partner says to leave politics out of dinner.', 20: 'Tết is coming. The family is already arguing about the bánh chưng.', 52: 'A whole year in Hanoi. The cameras are setting up for the Tell-All.' },
  fights: {
    children: { title: 'A grandchild for the altar', setup: (p) => `${p}’s mother has started lighting incense for a grandchild. ${p} says it is time: someone has to carry on the family line and tend the altar after us. Tonight it is only the two of you, and the question is what the family line means. You had a spreadsheet; it had no altar in it. Here, most people call children a duty to society, so ${p} is not hinting; ${p} is asking. Listen first, and you may agree on the timing. Flinch, and you will agree on nothing.`, value: ['Family', 'Freedom', 'Independence'] as Value[], basis: 'children' }, // 73% vs US 10%: having children is a duty to society (Q37)
    home: { title: 'Living with the parents', setup: (p) => `${p} says that after the wedding, you will live with the parents. All of you. For good. That is what the eldest child does. It is only the two of you tonight, and the question is where home begins. Back home you expected your own door. Here, almost everyone calls caring for parents a child’s duty, so for ${p} this is less a plan than a promise. Ask which parts are fixed and which are open, and you may find room. Refuse all of it, and you refuse ${p}’s promise.`, value: ['Independence', 'Family', 'Respect'] as Value[], basis: 'family' }, // 92% say caring for parents is a child's duty (Q38)
    work: { title: 'Whose career comes first', setup: (p) => `${p}’s father says that when the babies come, someone should stay home, and implies it is obvious who. It is only the two of you tonight, and the question is whose life gets folded. You thought it was a coin toss. Here, about half of people say men should have first claim on scarce jobs, so the answer was settled in the father’s mind before you arrived. Ask ${p} what ${p} wants, and you can answer the father together. Argue with the father, and you will argue with the whole kitchen.`, value: ['Independence', 'Ambition', 'Respect'] as Value[], basis: 'gender' },
    faith: { title: 'The ancestor altar', setup: (p) => `${p} wants your parents’ photos on the family altar, with theirs, when the time comes. And for you to burn incense on the anniversaries. Forever. It is only the two of you tonight, and the question is whether you can belong to a family that includes the dead. Nobody asks you to believe anything. ${p} asks you to remember. Say which parts feel easy and which feel strange, and you may find a shape that holds both. Say it is not your religion, and ${p} hears that the dead are not family.`, value: ['Faith', 'Tradition', 'Honesty'] as Value[], basis: 'faith' },
  },
  wise: { title: 'Fierce as the Trưng Sisters', verdicts: ['You saw it clearly and rode away with your head high. The Trưng Sisters would approve.', 'Not the love story you came for. The one you needed.'] },
  tellall: { welcome: 'fifty-two weeks in Hanoi', flightHome: 'Some love stories end at Nội Bài. This one did.', holiday: 'The first foot through the door at Tết. We will not forget the step.' },
  map: mapFrom('The family’s alley, Hanoi', [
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
  ], { 0: 0xbfb49a, 2: 0x9b2d20, 3: 0x355e3b, 4: 0x5a8f4a, 5: 0xa8763e }),
  stings: {
    mother: ['“The neighbor’s daughter married a doctor. A Vietnamese one.”'],
    brother: ['“Tây always say they love phở on the first day.”'],
  },
};
