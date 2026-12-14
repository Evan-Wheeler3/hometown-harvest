/** Scene keys and cross-scene event names. */
import type Phaser from 'phaser';
import { Intents } from '../input/intents.ts';

export const SCENES = {
  boot: 'boot',
  title: 'title',
  world: 'world',
  ui: 'ui',
} as const;

export const EVENTS = {
  location: 'hud:location',
  toast: 'hud:toast',
} as const;

export function getIntents(scene: Phaser.Scene): Intents {
  let i = scene.registry.get('intents') as Intents | undefined;
  if (!i) {
    i = new Intents();
    scene.registry.set('intents', i);
  }
  return i;
}
