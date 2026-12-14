/** Scene keys, cross-scene event names and registry accessors. */
import type Phaser from 'phaser';
import type { Session } from '../game/session.ts';
import { Intents } from '../input/intents.ts';

export const SCENES = {
  boot: 'boot',
  title: 'title',
  world: 'world',
  ui: 'ui',
} as const;

export const EVENTS = {
  /** World -> UI: the player's location name changed. */
  location: 'hud:location',
  /** Anyone -> UI: show a short message. */
  toast: 'hud:toast',
  /** Anyone -> UI: game state changed (time, money, energy, inventory). */
  state: 'game:state',
  /** UI -> World: a menu or dialog opened (true) or closed (false). */
  modal: 'ui:modal',
  /** World -> UI: the player opened a shop door. Payload: shop id. */
  openShop: 'world:open-shop',
  /** World -> UI: the player is at their bed. */
  askSleep: 'world:ask-sleep',
  /** UI -> World: go to sleep. */
  sleep: 'ui:sleep',
  /** World -> UI: a new day began. Payload: DayReport. */
  dayStarted: 'world:day-started',
  /** World -> UI: a tool was used. Payload: UseResult. */
  used: 'world:used',
  /** UI -> World: leave to the title screen. */
  quit: 'ui:quit',
} as const;

export function getIntents(scene: Phaser.Scene): Intents {
  let i = scene.registry.get('intents') as Intents | undefined;
  if (!i) {
    i = new Intents();
    scene.registry.set('intents', i);
  }
  return i;
}

export function getSession(scene: Phaser.Scene): Session | undefined {
  return scene.registry.get('session') as Session | undefined;
}

export function setSession(scene: Phaser.Scene, s: Session | undefined): void {
  scene.registry.set('session', s);
}
