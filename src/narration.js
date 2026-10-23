// Voice narration catalogue. Pure: builds every spoken line from the chapters so the recorder and the game agree.
import { CHAPTERS } from './chapters/index.js';

const INTRO = {
  spring: 'Hello, little butterfly! Welcome to our garden. It is a warm spring day. Can you see the flower that is glowing? Fly to it, drink the sweet nectar, and bring it home.',
  autumn: 'The leaves are turning orange and gold. Whoosh, the wind is waking up! Fly carefully, little butterfly. What will we find today?',
  winter: 'Brrr! Frost is sparkling on the grass. Only a few flowers are awake. Let us fill the pantry with nectar before the long winter nights.',
  bush: 'Whoosh! We have shrunk to the size of a petal. This is our secret world: inside the butterfly bush. Everything is as big as the sky. Can you see the flower that is glowing?',
};
const END = {
  spring: 'What a lovely spring! Your tiny egg is safe on the milkweed. See you when the leaves turn orange.',
  autumn: 'Autumn is over. We flew with all our friends and came home safe. Now the cold is coming. Are you ready?',
  winter: 'We made it through the winter! Look, the first spring bud is opening. Well done, little butterfly.',
  bush: 'A whole world inside a bush, and we flew all through it. What an adventure! Come back any time.',
};
const GOTO = {
  lantana: 'Can you see the orange lantana glowing? Let us fly there!',
  ixora: 'The red ixora is glowing by the pond. Off we go!',
  buddleia: 'Look for the purple buddleia. Follow the light!',
  milkweed: 'The yellow milkweed is glowing up on the hill. Up we go!',
  hibiscus: 'Fly to the big red hibiscus. It is enormous!',
  bidens: 'Can you see the little white bidens? Follow the light!',
  eupatorium: 'The pink eupatorium is glowing. The tiger butterflies love it. Let us go and see!',
  duranta: 'Look for the blue duranta. Follow the light!',
  chrysanthemum: 'The golden chrysanthemum is glowing. Off we go!',
  cosmos: 'Fly to the pink cosmos. Can you see it?',
  'meadow-eupatorium': 'Look, a gap in the hedge! Fly through it, all the way to the meadow. Stay with your friends!',
  'meadow-bidens': 'One more meadow flower. Can you see the light?',
  camellia: 'The red camellia is glowing. Off we go!',
  bauhinia: 'The purple bauhinia is high up in the tree. Fly up, up, up!',
  aloe: 'Look for the orange aloe. Follow the light!',
  ivy: 'The ivy flowers are glowing. Can you find them?',
  'buddleia-spike': 'The purple buddleia spike is glowing high above us. The butterfly bush itself!',
  'lantana-cluster': 'The orange lantana cluster is glowing. A whole garden on one flower!',
  verbena: 'The pink verbena stars are glowing. Follow the light!',
  clover: 'The clover with its tiny tubes is glowing. Follow the light!',
  salvia: 'The blue salvia drip cups are glowing. Follow the light!',
};
const SYSTEM = {
  home: 'Your tummy is full of nectar! Let us fly home.',
  wrong: 'Yummy! But this is not the one we need. Follow the light!',
  closed: 'Shh, this flower is sleeping. Look for one with a light beam.',
  web: 'Oh no, a sticky spider web! Wiggle, wiggle, left and right!',
  free: 'You are free! Off we go.',
  bird: 'A bird! Quick, fly to the glowing leaf and hold very still.',
  wasp: 'A wasp! Quick, fly to the glowing leaf and hold very still.',
  'oof-wasp': 'Oof! Wasps are fast and grumpy. Next time, hide on the leaf.',
  onleaf: 'You are on the leaf. Hold space to fold your wings. Shh!',
  hidden: 'Well done! With your wings folded, you look just like a leaf.',
  oof: 'Oof! That bird bumped you and some nectar spilled. Next time, hide on the leaf.',
  phew: 'Phew! It flew right past. Next time, let us hide on the glowing leaf.',
  mantis: 'Careful! A mantis is sitting on that flower. Press space and fold up small.',
  lizard: 'A lizard in the grass! Fly up, up, up, high above it.',
  kite: 'A kite! It is too big to hide from. Fly through the hollow tree! Hold shift to zoom!',
  escaped: 'You escaped! The kite is far too big to fit through the hollow tree.',
  caught: 'The kite caught up. Hold shift to zoom faster, and fly through the hole.',
  tired: 'You are so sleepy. Let us find any flower for a little sip.',
  rain: 'Rain! Butterflies cannot fly well in the rain. Let us find the sunshine.',
  shade: 'Brr, it is chilly in the shade. Back into the sun!',
  gust: 'Whoosh! A big gust of wind. Hold on tight!',
  thermal: 'Warm air! It lifts you up like a balloon. Wheee!',
  sunset30: 'The sun is going to bed. Hurry, hurry!',
  night: 'The night got cold. Let us have a sleep and try again in the morning.',
  pantry: 'Another jar in the pantry. Well done!',
  boost: 'Hold shift to zoom faster, or Z to fly slowly.',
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
    if (f.gift && !seenGift.has(f.gift.id)) { seenGift.add(f.gift.id); push(`gift:${f.gift.id}`, `A gift! ${f.gift.name}. ${f.gift.desc}`); }
  }
  for (const [id, text] of Object.entries(SYSTEM)) push(id, text);
  return lines;
}
export const LINES = buildLines();
const BY_ID = Object.fromEntries(LINES.map(l => [l.id, l.text]));
export function lineText(id) { return BY_ID[id] ?? null; }
