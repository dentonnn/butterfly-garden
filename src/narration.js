// Voice narration catalogue. Pure: builds every spoken line from the chapters so the recorder and the game agree.
// Written for a three-year-old: short lines, concrete words, present tense. See tests/narration-length.test.js.
import { CHAPTERS } from './chapters/index.js';
import { SCENES } from './story.js';

const INTRO = {
  spring: 'Hello, Butter! This is our garden.',
  autumn: 'The leaves are gold, Butter. The wind is waking.',
  winter: 'Brrr, Butter! Frost on the grass.',
  bush: 'We are tiny, Butter! This bush is our world.',
};
const END = {
  spring: 'Well done, Butter! Your egg is safe.',
  autumn: 'We flew with our friends. Now the cold comes.',
  winter: 'We made it, Butter! The first bud opens.',
  bush: 'A whole world inside a bush. What an adventure!',
};
const GOTO = {
  lantana: 'Fly to the orange lantana.',
  ixora: 'Fly to the red ixora.',
  buddleia: 'Fly to the purple buddleia.',
  milkweed: 'Milkweed is up the hill.',
  hibiscus: 'Fly to the big hibiscus.',
  bidens: 'Fly to the little bidens.',
  eupatorium: 'Fly to the pink eupatorium.',
  duranta: 'Fly to the blue duranta.',
  chrysanthemum: 'Fly to the golden chrysanthemum.',
  cosmos: 'Fly to the pink cosmos.',
  'meadow-eupatorium': 'Through the hedge! Fly to the meadow.',
  'meadow-bidens': 'One more meadow flower.',
  camellia: 'Fly to the red camellia.',
  bauhinia: 'The bauhinia is high in the tree.',
  aloe: 'Fly to the orange aloe.',
  ivy: 'Fly to the ivy flowers.',
  'buddleia-spike': 'Fly up to the big buddleia spike.',
  'lantana-cluster': 'Fly to the lantana cluster.',
  verbena: 'Fly to the pink verbena.',
  clover: 'Fly to the little clover.',
  salvia: 'Fly to the blue salvia.',
};
const SYSTEM = {
  home: 'Your tummy is full. Fly home!',
  wrong: 'Yummy! But this is the wrong flower.',
  closed: 'This flower is sleeping. Find the light.',
  web: 'A sticky web! Wiggle left and right!',
  free: 'You are free! Off we go.',
  bird: 'A bird! Hide on the glowing leaf!',
  wasp: 'A wasp! Hide on the glowing leaf!',
  'oof-wasp': 'Oof! Hide on the leaf next time.',
  onleaf: 'On the leaf! Hold space to fold. Shh!',
  hidden: 'Well done! You look like a leaf.',
  oof: 'Oof! Nectar spilled. Hide on the leaf.',
  phew: 'Phew! It flew past. Hide on the leaf.',
  mantis: 'A mantis! Press space to fold up.',
  lizard: 'A lizard! Fly up high!',
  kite: 'A kite! Hold shift! Use the hollow tree!',
  escaped: 'You escaped! The kite is too big.',
  caught: 'Caught! Hold shift. Fly through the hole.',
  tired: 'So sleepy. Find a flower for a sip.',
  rain: 'Rain! Find the sunshine.',
  shade: 'Chilly shade! Back into the sun.',
  gust: 'Whoosh! A big gust. Hold on!',
  thermal: 'Warm air! Up you go. Wheee!',
  sunset30: 'The sun is going to bed. Hurry!',
  night: 'Too cold! Sleep and try tomorrow.',
  pantry: 'Another jar for the pantry. Well done!',
  boost: 'Shift speeds up. Z slows down.',
  follow: 'Follow the firefly!',
  count1: 'One! Lovely.',
  count2: 'Two! Almost there.',
  count3: 'Three! Fly home!',
  start: 'Follow the dotted path.',
};

export function buildLines(chapters = CHAPTERS) {
  const lines = [];
  const push = (id, text) => lines.push({ id, text });
  for (const ch of chapters) {
    push(`intro:${ch.id}`, INTRO[ch.id] ?? `Welcome to ${ch.title}.`);
    ch.missions.forEach((m, i) => { push(`card:${ch.id}:${i}`, m.card); push(`reward:${ch.id}:${i}`, m.reward.card); });
    push(`end:${ch.id}`, END[ch.id] ?? 'Chapter complete. Well done.');
  }
  const seenGift = new Set();
  for (const ch of chapters) for (const f of ch.flowers) {
    push(`goto:${ch.id}:${f.id}`, GOTO[f.id] ?? `Follow the light to the ${f.name}.`);
    push(`fact:${ch.id}:${f.id}`, f.fact);
    if (f.gift && !seenGift.has(f.gift.id)) { seenGift.add(f.gift.id); push(`gift:${f.gift.id}`, `A gift! ${f.gift.name}. ${f.gift.desc}`); }
  }
  for (const [id, text] of Object.entries(SYSTEM)) push(id, text);
  for (const scene of Object.values(SCENES)) scene.beats.forEach((b, i) => push(`scene:${scene.id}:${i}`, b.text));
  return lines;
}
export const LINES = buildLines();
const BY_ID = Object.fromEntries(LINES.map(l => [l.id, l.text]));
export function lineText(id) { return BY_ID[id] ?? null; }
