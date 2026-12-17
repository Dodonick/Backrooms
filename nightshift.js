import { Inventory } from './inventory.js?v=0.7.0';
import { leave } from './transitions.js?v=0.7.0';
import { rectDistanceSq } from './math.js?v=0.7.0';

// Interaction points sit just in front of the collision hull, at the facing edge.
export const sites = [
  ['diary', -14.94, 1.22, 0, 1, 0.4],
  ['satchel', -13.41, 1.22, 0, 1, 0.36],
  ['relay', 12.36, 36.5, 1, 0, 1.35],
  ['terminal', 15.74, 39.46, 0, -1, 1.13],
  ['drawer', 16.81, 39.46, 0, -1, 0.58],
  ['cabinet', 18.02, 39.46, 0, -1, 1.16],
  ['service', -1.8, 21.38, 0, -1, 1.14],
  ['clock', -3.6, 40.5, 0, -1, 1.2],
].map(([id, x, z, nx, nz, h]) => ({ id, x, z, nx, nz, h, kind: 'site' }));
export const footprints = [
  { x0: -15.61, x1: -12.96, z0: 0.16, z1: 1.16, h: 0.44 },
  { x0: 15.05, x1: 17.35, z0: 39.52, z1: 40.64, h: 1.53 },
  { x0: 17.35, x1: 18.55, z0: 39.52, z1: 40.64, h: 1.98 },
];
const bits = ['power', 'drawer', 'cabinet', 'wound'];
export function validField(f, catalog) {
  if (f === undefined) return true; // 0.6
  return (
    f?.version === 1 &&
    bits.every((k) => typeof f[k] === 'boolean') &&
    Inventory.valid(f.inventory, catalog) &&
    f.inventory.found.includes('torch') &&
    (!f.wound || f.inventory.found.includes('key')) &&
    Array.isArray(f.visited) &&
    f.visited.length <= sites.length &&
    f.visited.every((id) => sites.some((o) => o.id === id))
  );
}
export class NightShift {
  constructor(run) {
    this.r = run;
    this.visited = new Set();
    this.anim = new Float32Array(4);
    for (const k of bits) this[k] = false;
  }
  save() {
    const f = { version: 1, inventory: this.r.bag.save(), visited: [...this.visited] };
    for (const k of bits) f[k] = this[k];
    return f;
  }
  restore(f) {
    if (f) {
      this.r.bag.restore(f.inventory);
      this.visited = new Set(f.visited);
      for (const k of bits) this[k] = f[k];
    }
    this.update(1);
  }
  update(dt) {
    const a = this.anim;
    a[0] = +this.power;
    for (let i = 1; i <= 3; i++) {
      const target = +(i === 3 ? this.r.nav.passage : this[bits[i]]);
      const d = (i === 3 ? 2.45 : 3.4) * dt;
      a[i] += Math.max(-d, Math.min(d, target - a[i]));
    }
  }
  label(o) {
    const r = this.r;
    switch (o.id) {
      case 'diary':
        return 'Dienstplan lesen';
      case 'satchel':
        return r.bag.has('tapeA') ? 'Tasche prüfen' : 'Tasche durchsuchen';
      case 'relay':
        return this.power ? 'Strom trennen' : 'Strom einschalten';
      case 'terminal':
        return 'Bildschirm prüfen';
      case 'drawer':
        return !this.drawer
          ? 'Schublade öffnen'
          : r.bag.has('key')
            ? 'Schublade schließen'
            : 'Schlüssel nehmen';
      case 'cabinet':
        return !this.cabinet
          ? 'Stahlschrank öffnen'
          : r.bag.has('tapeB')
            ? 'Stahlschrank schließen'
            : 'Kassette nehmen';
      case 'service':
        return r.nav.passage
          ? 'Doppeltür schließen'
          : r.bag.has('key')
            ? 'Tür 317 aufschließen'
            : 'Doppeltür prüfen';
      case 'clock':
        return this.wound ? 'Übergang nehmen' : r.bag.has('key') ? 'Uhr aufziehen' : 'Uhr prüfen';
    }
  }
  use(o) {
    const r = this.r,
      { audio, bag, anomalies: d } = r;
    const hint = (s) => r.say(s, 5.6);
    const first = !this.visited.has(o.id);
    this.visited.add(o.id);
    switch (o.id) {
      case 'diary':
        bag.collect('diary');
        audio.paper();
        hint('„Schlüssel im dunklen Büro hinter den Säulen.“  ·  Dienstplan im Inventar');
        break;
      case 'satchel':
        if (!bag.collect('tapeA')) {
          hint('Nur noch der Abdruck des Geräts.');
          return;
        }
        bag.collect('cell');
        audio.paper();
        hint('Band A und Reserveakku eingesteckt. Im Inventar abspielbar.');
        break;
      case 'relay':
        this.power = !this.power;
        audio.click(this.power);
        hint(
          this.power ? 'Der Monitor springt an. Etwas im Tisch klickt.' : 'Das Relais fällt ab.'
        );
        break;
      case 'terminal':
        if (!this.power) {
          hint('Kein Strom. Ein Kabel läuft zur linken Wand.');
          return;
        }
        bag.collect('log');
        audio.click(true);
        hint('03.17  /  Schichtwechsel. Ausgabe in der rechten Schublade.');
        break;
      case 'drawer':
        if (!this.drawer && !this.power) {
          audio.click(false);
          hint('Magnetverschluss. Der Schalter sitzt links an der Wand.');
          return;
        }
        if (this.drawer && bag.collect('key')) {
          audio.unlock();
          hint('Schlüssel 317  ·  Doppeltür links vom langen Gang im ersten Saal.');
          r.remember(r.player);
          break;
        }
        this.drawer = !this.drawer;
        audio.cabinet(o, false, this.drawer);
        if (this.drawer)
          hint(bag.has('key') ? 'Die Schublade ist leer.' : 'Ein Schlüssel mit zwei Bärten.');
        break;
      case 'cabinet':
        if (this.cabinet && bag.collect('tapeB')) {
          audio.paper();
          hint('Band B  ·  Eine Stimme aus dem Stahlschrank.');
          break;
        }
        this.cabinet = !this.cabinet;
        audio.cabinet(o, true, this.cabinet);
        if (this.cabinet)
          hint(bag.has('tapeB') ? 'Eine rostige Farbkante.' : 'Da liegt eine Kassette.');
        break;
      case 'service': {
        const opening = !r.nav.passage;
        if (opening && !bag.has('key')) {
          audio.click(false);
          hint('317  /  Schlüsselausgabe im dunklen Büro hinter der Säulenhalle.');
          return;
        }
        // Never seal a player, checkpoint or live visitor inside the wing.
        const unsafe = (p) =>
          rectDistanceSq(p.x, p.z, r.level.seal) < 0.72 ** 2 ||
          ['passage', 'inverted'].includes(r.level.zone(p.x, p.z).acoustic);
        if (!opening && (unsafe(r.player) || (d.actor.active && unsafe(d.actor.pose)))) {
          hint('Die Lichtschranke ist blockiert.');
          return;
        }
        r.passageQueued = false;
        r.nav.rebuild(r.stage >= 2, opening);
        r.nav.seek(r.goal());
        r.survey.last = -1;
        r.survey.visit(r.player);
        r.remember(r.player);
        audio.door();
        if (opening) hint('Aus dem Wartesaal kommt ein einzelnes Ticken.');
        break;
      }
      case 'clock':
        if (!bag.has('key')) {
          hint('Am Zifferblatt ist ein Vierkant. Darunter steht „Schlüsselausgabe im Büro“.');
          return;
        }
        if (this.wound) {
          leave(r, 'clock');
          return;
        }
        this.wound = true;
        r.remember(r.player);
        audio.wind(o);
        r.silenceUntil = r.clock + 4.2;
        r.later(0.9, () => audio.drip(o));
        hint('03.18 Uhr. Die Wand gibt nach. Noch einmal berühren, um zu gehen.');
        break;
    }
    if (first && ['terminal', 'satchel', 'diary'].includes(o.id)) d.afterFind(r);
  }
}
