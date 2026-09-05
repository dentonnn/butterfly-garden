// Voice narration catalogue. Pure: builds every spoken line from the chapters so the recorder and the game agree.
import { CHAPTERS } from './chapters/index.js';

const INTRO = {
  spring: 'Welcome to our butterfly garden, little one. It is a warm spring afternoon. Follow the glowing light to each flower, drink the nectar, and bring it home.',
  autumn: 'The leaves are turning gold. The wind is waking up, and the days are getting shorter. Fly carefully, little butterfly.',
  winter: 'Frost sparkles on the grass. Only a few flowers are awake. We must fill the pantry before the long winter nights.',
};
const END = {
  spring: 'What a wonderful spring. Your egg is safe on the milkweed. See you when the leaves turn.',
  autumn: 'Autumn is over. We flew with the flock and came home safe. Now the cold is coming.',
  winter: 'We made it through the winter. The first spring bud is opening. Well done, little butterfly.',
};
const GOTO = {
  lantana: 'The lantana is glowing. Follow the light to the orange flowers.',
  ixora: 'Fly to the ixora, the red flower by the pond.',
  buddleia: 'Look for the purple buddleia. Follow the light.',
  milkweed: 'Follow the light to the yellow milkweed on the hill.',
  hibiscus: 'Fly to the big red hibiscus.',
  bidens: 'Follow the light to the little white bidens.',
  eupatorium: 'Fly to the pink eupatorium. The tiger butterflies love it.',
  duranta: 'Look for the blue duranta. Follow the light.',
  chrysanthemum: 'Follow the light to the golden chrysanthemum.',
  cosmos: 'Fly to the rosy cosmos.',
  'meadow-eupatorium': 'Out through the gap in the hedge, to the meadow. Follow the light, and stay with the flock.',
  'meadow-bidens': 'One more meadow flower. Follow the light.',
  camellia: 'Follow the light to the red camellia.',
  bauhinia: 'Fly up to the purple bauhinia, high in the tree.',
  aloe: 'Look for the orange aloe. Follow the light.',
  ivy: 'Fly to the ivy flowers. Follow the light.',
};
const SYSTEM = {
  home: 'Your tank is full. Time to fly home.',
  wrong: 'A tasty sip, but this is not the flower we need. Follow the light.',
  closed: 'This flower is asleep for the winter. Look for one with a light beam.',
  web: 'Oh no, a spider web! Wiggle left and right to get free.',
  free: 'You are free! Off we go.',
  bird: 'A bird! Quick, fly to the glowing leaf and hold still.',
  onleaf: 'You are on the leaf. Hold the space bar to fold your wings.',
  hidden: 'Well done. With your wings folded you look just like a leaf.',
  oof: 'Oof! The bird bumped you and spilled some nectar. Next time, hide on the leaf.',
  phew: 'Phew, it flew right past. Next time, hide on the glowing leaf.',
  mantis: 'Careful, a mantis is sitting on that flower. Press space to fold up and hide.',
  lizard: 'A lizard in the grass! Fly up, high above it.',
  kite: 'A kite! It is too big to hide from. Fly through the hollow tree, and hold shift to go faster!',
  escaped: 'You escaped! Kites are too big to follow you through the hollow tree.',
  caught: 'The kite caught up. Hold shift to fly faster, and go through the hole.',
  tired: 'You are so sleepy. Find any flower for a sip.',
  rain: 'Rain! Butterflies need sunshine to fly. Let us get out of it.',
  shade: 'It is chilly in the shade. Back into the sun.',
  gust: 'Whoosh! A gust of wind. Hold your course.',
  thermal: 'Warm air! It lifts you up for free. Butterflies love a thermal.',
  sunset30: 'The sun is going down. Hurry, only a little daylight left.',
  night: 'The night turned cold. Let us try again in the morning.',
  pantry: 'Another jar in the pantry. Well done.',
  boost: 'Hold shift to fly faster, and Z to fly slower.',
  start: 'Off you go! Follow the dotted path.',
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
    if (f.gift && !seenGift.has(f.gift.id)) { seenGift.add(f.gift.id); push(`gift:${f.gift.id}`, `You found a gift: ${f.gift.name}! ${f.gift.desc}`); }
  }
  for (const [id, text] of Object.entries(SYSTEM)) push(id, text);
  return lines;
}
export const LINES = buildLines();
const BY_ID = Object.fromEntries(LINES.map(l => [l.id, l.text]));
export function lineText(id) { return BY_ID[id] ?? null; }
