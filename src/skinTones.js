// Skin tones for every person in the game, from very fair to very deep, picked at random so
// crowds, riders and passengers look like a real mixed city rather than one shade.
export const SKIN_TONES = [
  '#f6d7c3', '#eec1a2', '#e3ab86', '#d6976f', '#c8855d', '#b8754f',
  '#a66544', '#93573a', '#804a31', '#6c3d28', '#58311f', '#432516',
];
export const randomSkin = (r = Math.random) => SKIN_TONES[Math.floor(r() * SKIN_TONES.length)];
