/* ==========================================================================================
   THE CREDITS (Dec 15): every role and the names under it, in the order they scroll by
   (the credits scene: game/ui/credits.js, opened from Menu > Settings > Credits and from the end card).

   HOW TO EDIT
   - Names: write them between the quotes in `names`, separated by commas:  names: ['Anna Beispiel', 'Ben Muster'],
   - A new role: copy a whole line  { role: { de: '…', en: '…' }, names: ['…'] },  and paste it where it should appear.
   - Remove a role: delete its whole line.
   - A role with no names yet ( names: [] ) is left out of the credits, so you can keep roles here for later.
   - Order: top to bottom here = top to bottom in the scroll.
   - de / en: the role's name in German and in English (the names themselves are the same in both).
   ========================================================================================== */

const CREDITS_TITLE = { de: 'Das Klangerfinder-Team', en: 'The Klangerfinder Team' }; // the first line of the scroll

const CREDITS = [
  //{ role: { de: 'Hauptcharakter', en: 'Maincharacter'}, names: ['Du']}
  { role: { de: 'Santa', en: 'Santa' }, names: ['Santa'] },
  { role: { de: 'Ari', en: 'Ari' }, names: ['Ari García'] },
  { role: { de: 'Jonathan', en: 'Jonathan' }, names: ['Jonathan Schulze'] },
  { role: { de: 'Valentin', en: 'Valentin' }, names: ['Valentin Schimpf'] },
  { role: { de: 'Nico', en: 'Nico' }, names: ['Nicolas Verspohl'] },
  { role: { de: 'Fabio', en: 'Fabio' }, names: ['Fabio Espejo'] },
  { role: { de: 'Joel', en: 'Joel' }, names: ['Joel Schellhorn'] },
  { role: { de: 'Flo', en: 'Flo' }, names: ['Florian Käppler'] },
  { role: { de: 'Marion', en: 'Marion' }, names: ['Marion Winkler'] },
  { role: { de: 'Alec', en: 'Alec' }, names: ['Alec Dull'] },
  { role: { de: 'Swobi', en: 'Swobi' }, names: ['Jürgen Swoboda'] },
  { role: { de: 'Dome', en: 'Dome' }, names: ['Dominik Rösler'] },
  { role: { de: 'Hühner', en: 'Chickens' }, names: ['Pernilla','Heidi', 'Luise', 'Sophie-Marie', 'Loretta', 'Maria', 'Carina' ] },
//  { role: { de: 'Creative Director', en: 'Creative Director' }, names: ['Joel Schellhorn'] },
//  { role: { de: 'Assistant Creative Director', en: 'Assistant Creative Director' }, names: ['Nicolas Verspohl'] },
//  { role: { de: 'Projektleitung', en: 'Project Management' }, names: ['Joel Schellhorn'] },
  { role: { de: 'Lead Developer', en: 'Lead Developer' }, names: ['Joel Schellhorn'] },
  { role: { de: 'Entwicklung', en: 'Development' }, names: ['Nicolas Verspohl', 'Jonathan Schulze', 'Joel Schellhorn', 'Valentin Schimpf', 'Fabio Espejo', 'Ari García'] },
  { role: { de: 'Game Design', en: 'Game Design' }, names: ['Jonathan Schulze', 'Joel Schellhorn', 'Fabio Espejo'] },
  { role: { de: 'Produkt Design', en: 'Product Design' }, names: ['Valentin Schimpf', 'Jonathan Schulze'] },
  { role: { de: 'Story & Texte', en: 'Story & Writing' }, names: ['Fabio Espejo', 'Jonathan Schulze'] },
  { role: { de: 'Pixel Art', en: 'Pixel Art' }, names: ['Nicolas Verspohl', 'Joel Schellhorn'] },
  { role: { de: 'Schatten und Grafikdesign', en: 'Shadow and shader design'}, names: ['Nicolas Verspohl']},
  { role: { de: 'Hauptthema geschrieben von:', en: 'Main theme written by' }, names: ['Valentin Schimpf'] },
  { role: { de: 'Musik', en: 'Music' }, names: ['Valentin Schimpf', 'Nicolas Verspohl', 'Joel Schellhorn'] },
  { role: { de: 'Sounddesign', en: 'Sound Design' }, names: ['Nicolas Verspohl', 'Joel Schellhorn'] },
//  { role: { de: 'Studio Verwaltung und Einmessung', en: 'Studiomanager'}, names: ['Nicolas Verspohl']},
  { role: { de: 'Audio-Engine', en: 'Audio Engine' }, names: ['WAGE by Nicolas Verspohl'] },
  { role: { de: 'Stimme von Ari', en: 'Voice of Ari' }, names: ['Ari García'] },
//  { role: { de: 'Zusätzliche Stimmaufnahmen', en: 'Additional voice recordings' }, names: ['Ari García'] },
  { role: { de: 'Stimmen Aufnahmeleitung', en: 'Voice recording Director' }, names: ['Ari García'] },
  { role: { de: 'Tonmeisterin', en: 'Recording Engineer' }, names: ['Ari García'] },
//  { role: { de: 'Assistenz der Tonmeisterin', en: 'Assistant to the recording Engineer' }, names: ['Ari García'] },
//  { role: { de: 'Tonmeisterin #2', en: 'Rerecording Engineer' }, names: ['Ari García'] },
  { role: { de: 'Ton-schnitt', en: 'Audio Editor' }, names: ['Joel Schellhorn'] },
//  { role: { de: 'Stimme von Santa', en: 'Voice of Santa' }, names: ['Santa'] },
  { role: { de: 'Stimmdesign von Santa', en: 'Voicedesign "Voice of Santa"'}, names: ['Nicolas Verspohl']},
  { role: { de: 'Einfädel Ingenieure', en: 'Threading Engineer' }, names: ['Jonathan Schulze', 'Joel Schellhorn', 'Nicolas Verspohl', 'Valentin Schimpf', 'Ari García', 'Fabio Espejo'] },
//  { role: { de: 'Essen', en: 'Catering' }, names: ['Fabio Espejo'] },
//  { role: { de: 'Belegschaftsverwaltung', en: 'Chicken and Human Resources' }, names: ['Ari García'] },
  { role: { de: 'Testen', en: 'Testing' }, names: ['Joels Mama'] },
  { role: { de: 'KI assistenz System', en: 'AI assistant system' }, names: ['Claude by Anthropic'] },
//  { role: { de: 'Besonderer Dank', en: 'Special Thanks' }, names: ['Ines'] }
];

export { CREDITS, CREDITS_TITLE };
