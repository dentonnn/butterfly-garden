// Story scenes. Data only: the words, the camera drift and the two stage cues per beat.
// `anchor` names a place the main game resolves against the chapter: home, pond,
// flower:<id>, hazard:<id>. Beat text is spoken verbatim (see narration.js).

export const SCENES = {
  intro: {
    id: 'intro', anchor: 'home', radius: [16, 9], height: [9, 4.5], angle: 0.55, sweep: 0.5,
    beats: [
      { text: 'This is Butter. She lives in a garden.', seconds: 5, stage: 'buds-closed' },
      { text: 'The morning is warm. The flowers are waking.', seconds: 5, stage: 'buds-open' },
      { text: 'Butter is hungry. Let\'s fly!', seconds: 4.5, stage: 'none' },
    ],
  },
  'spring-open': {
    id: 'spring-open', anchor: 'home', radius: [13, 7], height: [7, 3.5], angle: 2.2, sweep: 0.45,
    beats: [
      { text: 'Spring is here! The sun is warm.', seconds: 4.5, stage: 'buds-closed' },
      { text: 'Wake the flowers with a sip, Butter!', seconds: 5, stage: 'buds-open' },
    ],
  },
  'autumn-open': {
    id: 'autumn-open', anchor: 'home', radius: [14, 8], height: [8, 4], angle: -0.7, sweep: 0.5,
    beats: [
      { text: 'The leaves turn gold. The wind is waking.', seconds: 5, stage: 'leaves' },
      { text: 'Butter\'s friends fly to the meadow.', seconds: 4.5, stage: 'none' },
      { text: 'Fly with them, little one!', seconds: 4, stage: 'none' },
    ],
  },
  'winter-open': {
    id: 'winter-open', anchor: 'home', radius: [14, 7], height: [8, 3.5], angle: 1.1, sweep: -0.45,
    beats: [
      { text: 'Brrr! Frost covers the garden.', seconds: 4.5, stage: 'frost' },
      { text: 'The pantry is empty. Fill it up.', seconds: 5, stage: 'none' },
      { text: 'Then we can sleep till spring.', seconds: 4.5, stage: 'none' },
    ],
  },
  'bush-open': {
    id: 'bush-open', anchor: 'flower:buddleia-spike', radius: [18, 7], height: [8, 3], angle: 0.4, sweep: 0.6,
    beats: [
      { text: 'Look! A buddleia flower opens like a door.', seconds: 5, stage: 'none' },
      { text: 'Everything inside is enormous.', seconds: 4.5, stage: 'none' },
      { text: 'Come and see, Butter!', seconds: 4, stage: 'none' },
    ],
  },
  finale: {
    id: 'finale', anchor: 'home', radius: [12, 6], height: [6, 3], angle: -1.3, sweep: 0.4,
    beats: [
      { text: 'Spring came back to the garden.', seconds: 4.5, stage: 'hatch' },
      { text: 'The little egg is opening.', seconds: 4, stage: 'none' },
      { text: 'Hello, new butterfly!', seconds: 4, stage: 'none' },
      { text: 'Well done, Butter. What an adventure!', seconds: 4.5, stage: 'none' },
    ],
  },
};

export function sceneDuration(scene) { return scene.beats.reduce((n, b) => n + b.seconds, 0); }
