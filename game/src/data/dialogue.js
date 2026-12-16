/* Story dialogue: the lines of every scene in English and German (SCENES, TEAM_TALK). */
import { Ln } from '../engine/i18n.js';

/* ---------- story data ---------- */
const TH = { check: { en: 'Let\'s see how the hens are doing.', de: 'Mal sehen, wie es den Hühnern geht.' } };
const SCENES = {
  // the intro: Santa calls the studio on 23 December (scenes/cutscenes/intro.js); Santa can't be understood on the line (his bubbles: ...)
  intro: [
    Ln('ari', 'Klangerfinder, Ari speaking.', 'Klangerfinder, hier spricht Ari.'),
    Ln('santa', '...', '...'),
    Ln('ari', 'Oh, hi Santa. What can I do for you?', 'Oh, hi Santa. Was kann ich für dich tun?'),
    Ln('santa', '...', '...'),
    Ln('ari', 'That\'s terrible. Don\'t worry, I\'ll get the guys together right away and we\'ll work on a solution!', 'Das ist ja schlimm. Mach dir keine Sorgen, ich rufe sofort die Jungs zusammen, dann arbeiten wir an einer Lösung!')
  ],
  // the outro: after the studio, Ari calls Santa about the new jingle (scenes/cutscenes/intro.js); Santa: ...
  outro: [
    Ln('ari', 'Hi Santa. We\'ve uploaded the files for the new jingle.', 'Hi Santa. Wir haben dir die Files für den neuen Jingle hochgeladen.'),
    Ln('santa', '...', '...'),
    Ln('ari', 'We\'re so glad you like the new jingle. Merry Christmas, Santa!', 'Das freut uns sehr, dass dir der neue Jingle gefällt. Frohe Weihnachten Santa!')
  ],
  // Dome, smoking in front of the office door until the meeting (scenes/colleagues.js): the office door or talking to him
  dome: [Ln('dome', 'Hi, everyone\'s already here. Let\'s go in.', 'Hi, es sind schon alle da. Lass uns reingehen.')],
  // Swobi at the mixing desk, when you first come into the studio (scenes/colleagues.js)
  swobi: [Ln('swobi', 'You do the arrangement, I\'ll take care of the mix for you.', 'Kümmere du dich um das Arrangement, ich mische dann alles für dich ab.')],
  doorLocked: [Ln(null, 'First the hens. The office can wait.', 'Erst die Hühner. Das Büro kann warten.')],
  pen: [
    Ln(null, '1, 2, 3, 4... where are the others?', '1, 2, 3, 4... wo sind die anderen?'),
    Ln(null, 'Better find them before going to the office.', 'Die suche ich besser, bevor ich ins Büro gehe.')
  ],
  done: [
    Ln(null, 'Good, now everyone is safely back in the pen.', 'Gut, jetzt sind alle wieder sicher im Gehege.'),
    Ln(null, 'Time to see what the team is up to.', 'Mal sehen, was das Team so treibt.')
  ],
  nest: [Ln(null, 'An empty nest. Not a single egg, not a single feather.', 'Ein leeres Nest. Kein einziges Ei, keine einzige Feder.')],
  snowman: [Ln(null, 'A snowman in tiny headphones. He seems to enjoy the music.', 'Ein Schneemann mit winzigen Kopfhörern. Er scheint die Musik zu genießen.')],
  board: [Ln(null, 'The Klangerfinder signet. Every jingle that leaves this office carries it.', 'Das Klangerfinder-Signet. Jeder Jingle, der dieses Büro verlässt, trägt es.')], // (Dec 15) the signet on the back wall (was the whiteboard)
  shelf: [Ln(null, 'A huge picture of a vinyl record. If only there were a turntable big enough.', 'Ein riesiges Bild einer Schallplatte. Wenn es nur einen Plattenspieler gäbe, der groß genug ist.')], // (Dec 15) the vinyl picture (was the record shelf)
  meeting: [
    Ln('ari', 'You\'re finally here! We really need to talk.', 'Da bist du ja endlich! Wir müssen unbedingt was besprechen.'),
    Ln('ari', 'Santa just called us. All his data was erased by a swarm of AI agents!!!', 'Santa hat gerade angerufen. Alle seine Daten wurden von einem Schwarm KI-Agenten gelöscht!!!'),
    Ln('valentin', 'We need to create a brand new X-Mas jingle, but...', 'Wir müssen einen komplett neuen Weihnachtsjingle bauen, aber...'),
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
    Ln('ari', 'I just talked to Santa: he\'s really happy. We saved Christmas!!', 'Ich habe gerade mit Santa gesprochen: Er ist sehr zufrieden. Wir haben Weihnachten gerettet!!'),
    Object.assign(Ln('nico', 'Yeeeeiiii!!', 'Yeeeeiiii!!'), { chorus: ['nico', 'florian', 'valentin', 'jonathan'], chorusAt: { nico: [14, 0], florian: [28, 12], valentin: [-20, 12], jonathan: [-16, 0] } }), // all four at once, each in their own bubble (game/dialog.js); chorusAt moves a bubble sideways and up (game px) so that they don't overlap at the meeting table
    Ln('fabio', 'The old way still works. I told you.', 'Die alte Art funktioniert immer noch. Hab ich doch gesagt.'),
    Ln('joel', 'Four sounds, one jingle. Not bad for a 23rd of December.', 'Vier Klänge, ein Jingle. Nicht schlecht für einen 23. Dezember.')
  ]
};
const TEAM_TALK = {
  florian: Ln('florian', 'Tomorrow is the 24th. Please, no more surprises. Except nice ones.', 'Morgen ist der 24. Bitte keine Überraschungen mehr. Außer nette.'),
  ari: Ln('ari', 'AI agents hacked Santa. I always said the robots had a sense of humor.', 'KI-Agenten haben Santa gehackt. Ich hab immer gesagt, die Roboter haben Humor.'),
  valentin: Ln('valentin', 'Four sounds, one jingle. How hard can it be? Famous last words.', 'Vier Klänge, ein Jingle. Wie schwer kann das sein? Berühmte letzte Worte.'),
  jonathan: Ln('jonathan', 'No time for chatting. Go! The map is in your pocket.', 'Keine Zeit zum Plaudern. Los! Die Karte ist in deiner Tasche.'),
  nico: Ln('nico', 'I tried turning the servers off and on again. Twice. For luck.', 'Ich habe die Server aus- und wieder eingeschaltet. Zweimal. Für das Glück.'),
  joel: Ln('joel', 'There are lots of sounds in Stuttgart. You just have to find the right ones.', 'In Stuttgart gibt es viele Klänge. Du musst nur die passenden finden.'),
  fabio: Ln('fabio', 'Tape recorders are making a comeback. I am very ahead of my time.', 'Tonbandgeräte feiern ein Comeback. Ich bin meiner Zeit weit voraus.')
};

/* the colleagues at the desks (Dec 8; Dec 9: in the studio Dome at his desk and Swobi at the mixing desk). Placeholder lines until their
   descriptions are in; their names are in data/texts.js (NAMES), their look and desk in scenes/office/map.js and scenes/studio/map.js */
const NPC_TALK = {
  marion: Ln('marion', 'There are still receipts missing.', 'Mir fehlen noch Belege.'),                        // (Dec 16: was office1)
  alec: Ln('alec', 'I am so happy to see you again.', 'Ich freu mich so, euch alle wieder zu sehen.'),          // (Dec 16: was office2)
  dome: Ln('dome', 'Shh, I am listening to a mix.', 'Psst, ich höre gerade einen Mix.'), // Dome at his desk in the studio
  swobi: Ln('swobi', 'You do the arrangement, I\'ll take care of the mix for you.', 'Kümmere du dich um das Arrangement, ich mische dann alles für dich ab.')
};

export { NPC_TALK, SCENES, TEAM_TALK, TH };
