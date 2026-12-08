/* Story dialogue: the lines of every scene in English and German (SCENES, TEAM_TALK). */
import { Ln } from '../engine/i18n.js';

/* ---------- story data ---------- */
const TH = { check: { en: 'Let\'s see how the hens are doing.', de: 'Mal sehen, wie es den Hühnern geht.' } };
const SCENES = {
  doorLocked: [Ln(null, 'First the hens. The office can wait.', 'Erst die Hühner. Das Büro kann warten.')],
  pen: [
    Ln(null, '1, 2, 3, 4... where are the others?', '1, 2, 3, 4... wo sind die anderen?'),
    Ln(null, 'Better find them before going to the office.', 'Die suche ich besser, bevor ich ins Büro gehe.')
  ],
  done: [
    Ln(null, 'There you are. I wonder why they were acting so weird.', 'Da seid ihr ja. Ich frage mich, warum ihr euch so komisch benommen habt.'),
    Ln(null, 'Time to see what the team is up to.', 'Mal sehen, was das Team so treibt.')
  ],
  nest: [Ln(null, 'An empty nest. Not a single egg, not a single feather.', 'Ein leeres Nest. Kein einziges Ei, keine einzige Feder.')],
  snowman: [Ln(null, 'A snowman in tiny headphones. He seems to enjoy the music.', 'Ein Schneemann mit winzigen Kopfhörern. Er scheint die Musik zu genießen.')],
  board: [Ln(null, 'A whiteboard: seven doodled hens in a row, with seven little notes below them, C to B. Underlined twice: "ALL SEVEN".', 'Ein Whiteboard: sieben gekritzelte Hühner in einer Reihe, darunter sieben kleine Noten, C bis H. Doppelt unterstrichen: "ALLE SIEBEN".')],
  shelf: [Ln(null, 'Golden records, row after row. Every jingle ever made here started with seven cluck notes.', 'Goldene Schallplatten, Reihe um Reihe. Jeder Jingle, der hier je entstand, begann mit sieben Gacker-Tönen.')],
  meeting: [
    Ln(null, 'Hi, everyone! Did anybody notice that it is as dark as midnight out there? And the chickens were acting so weird...', 'Hi zusammen! Hat jemand gemerkt, dass es draußen dunkel ist wie um Mitternacht? Und die Hühner haben sich so komisch benommen...'),
    Ln('jonathan', 'No time for that. We need your help.', 'Dafür ist keine Zeit. Wir brauchen deine Hilfe.'),
    Ln('ari', 'Santa Claus just called us. All his data was erased by a swarm of AI agents!!! So, guess what?', 'Der Weihnachtsmann hat gerade angerufen. Alle seine Daten wurden von einem Schwarm KI-Agenten gelöscht!!! Und jetzt ratet mal?'),
    Ln('valentin', 'We need to create a brand new X-Mas jingle, but...', 'Wir müssen einen komplett neuen Weihnachtsjingle machen, aber...'),
    Ln('nico', 'It seems that our server and infrastructure are down too!', 'Es sieht so aus, als wären auch unser Server und unsere Infrastruktur down!'),
    Ln('florian', 'We have to deliver the jingle tonight. Tomorrow is Christmas.', 'Wir müssen den Jingle heute Abend liefern. Morgen ist Weihnachten.'),
    Ln('fabio', 'It\'s time to do it the old way: tape recorder, microphone and headphones.', 'Es wird Zeit, es auf die alte Art zu machen: Tonbandgerät, Mikrofon und Kopfhörer.'),
    Object.assign(Ln(null, 'You get a portable tape recorder, a microphone and a pair of headphones.', 'Du bekommst ein tragbares Tonbandgerät, ein Mikrofon und ein Paar Kopfhörer.'), { fx: 'gear' }),
    Ln('joel', 'Your job: collect sounds, so we can build a lovely jingle from them.', 'Deine Aufgabe: Sammle Klänge, aus denen wir einen schönen Jingle bauen können.'),
    Ln('joel', 'Take this map. Four places in Stuttgart, one sound each. Off you go!', 'Nimm diese Karte. Vier Orte in Stuttgart, je ein Klang. Los geht\'s!')
  ],
  phone: [
    Ln(null, 'Your phone is ringing. It is Ari.', 'Dein Handy klingelt. Es ist Ari.'),
    Ln('ariV', 'Have you collected all the sounds?', 'Hast du alle Klänge gesammelt?'),
    Ln('ariV', 'Great! Our servers are back! Please come back to the office as fast as you can and finish the song in the studio!', 'Super! Unsere Server laufen wieder! Komm bitte so schnell du kannst zurück ins Büro und mach den Song im Studio fertig!')
  ],
  after: [
    Ln('florian', 'Santa just called me: We saved Christmas!!', 'Der Weihnachtsmann hat mich gerade angerufen: Wir haben Weihnachten gerettet!!'),
    Ln('nico', 'Yeeeeiiii!!', 'Yeeeeiiii!!'), Ln('ari', 'Yeeeeiiii!!', 'Yeeeeiiii!!'), Ln('valentin', 'Yeeeeiiii!!', 'Yeeeeiiii!!'), Ln('jonathan', 'Yeeeeiiii!!', 'Yeeeeiiii!!'),
    Ln('fabio', 'The old way still works. I told you.', 'Die alte Art funktioniert immer noch. Hab ich doch gesagt.'),
    Ln('joel', 'Four sounds, seven hens, one jingle. Not bad for a 23rd of December.', 'Vier Klänge, sieben Hühner, ein Jingle. Nicht schlecht für einen 23. Dezember.'),
    Ln(null, 'Let me go and see the hens. I have a feeling something changed out there.', 'Ich schaue mal nach den Hühnern. Ich habe das Gefühl, da draußen hat sich etwas verändert.')
  ]
};
const TEAM_TALK = {
  florian: Ln('florian', 'Tomorrow is the 24th. Please, no more surprises. Except nice ones.', 'Morgen ist der 24. Bitte keine Überraschungen mehr. Außer nette.'),
  ari: Ln('ari', 'AI agents hacked Santa. I always said the robots had a sense of humor.', 'KI-Agenten haben den Weihnachtsmann gehackt. Ich hab immer gesagt, die Roboter haben Humor.'),
  valentin: Ln('valentin', 'Four sounds, one jingle. How hard can it be? Famous last words.', 'Vier Klänge, ein Jingle. Wie schwer kann das sein? Berühmte letzte Worte.'),
  jonathan: Ln('jonathan', 'No time for chatting. Go! The map is in your pocket.', 'Keine Zeit zum Plaudern. Los! Die Karte ist in deiner Tasche.'),
  nico: Ln('nico', 'I tried turning the servers off and on again. Twice. For luck.', 'Ich habe die Server aus- und wieder eingeschaltet. Zweimal. Für das Glück.'),
  joel: Ln('joel', 'Bells, a trumpet, machines and a bird. Sounds like a band.', 'Glocken, eine Trompete, Maschinen und ein Vogel. Klingt nach einer Band.'),
  fabio: Ln('fabio', 'Tape recorders are making a comeback. I am very ahead of my time.', 'Tonbandgeräte feiern ein Comeback. Ich bin meiner Zeit weit voraus.')
};

/* the four colleagues at the desks (Dec 8): two in the office, two in the studio. Placeholder lines until their
   descriptions are in; their names are in data/texts.js (NAMES), their look and desk in scenes/office/map.js and scenes/studio/map.js */
const NPC_TALK = {
  office1: Ln('office1', 'Sorry, deadline. Talk later?', 'Sorry, Deadline. Später reden?'),
  office2: Ln('office2', 'Almost done with this. Just one more thing.', 'Gleich fertig. Nur noch eine Sache.'),
  studio1: Ln('studio1', 'Shh, I am listening to a mix.', 'Psst, ich höre gerade einen Mix.'),
  studio2: Ln('studio2', 'This take is the one. I can feel it.', 'Dieser Take ist es. Ich spüre das.')
};

export { NPC_TALK, SCENES, TEAM_TALK, TH };
