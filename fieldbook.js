import { $, toast } from './menu.js?v=0.7.0';
import { timer } from './hud.js?v=0.7.0';
import { illustrate } from './artifact.js?v=0.7.0';
import { atlas } from './atlas.js?v=0.7.0';
import { encodeProfile, decodeProfile } from './profile.js?v=0.7.0';

function describe(data) {
  const s = data.save;
  return (
    (s
      ? 'Level ' + s.level + '  ·  ' + timer(s.clock) + '  ·  ' + Math.round(s.distance) + ' m'
      : 'Keine laufende Aufnahme') +
    '  /  ' +
    data.archive.length +
    ' Funde  /  ' +
    data.endings.length +
    ' Ausgänge'
  );
}
export function fieldbook({ profile, host, menu, current, show, resume, save, isTrial }) {
  let origin, selection, reverse, archived, zoom, pending, tape;
  const data = profile.data;
  const close = () => (origin === 'play' ? resume() : show(origin));
  const books = new Set(['book', 'atlas', 'storage', 'confirmFile']);
  function drawMap() {
    if (menu.mode !== 'atlas') return;
    const r = current();
    atlas($('chart'), r, zoom);
    $('zoom').textContent = zoom ? 'Gesamte Spur' : 'Umgebung';
    $('coords').textContent = Math.round(r.distance) + ' m   /   ' + timer(r.clock);
  }
  addEventListener('resize', drawMap);
  function stop() {
    if (!tape) return;
    const old = tape;
    tape = null;
    old.onended = old.ontimeupdate = null;
    old.pause();
    old.removeAttribute('src');
    old.load();
    $('apply').textContent = 'Abspielen';
    $('tapeTime').hidden = true;
  }
  addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  function storage() {
    $('saveInfo').textContent = describe(data);
    $('storageHint').textContent = isTrial()
      ? 'Die Sicherung enthält nur deinen regulären Stand.'
      : 'Die Sicherung enthält den Durchlauf, das Fundarchiv und deine Einstellungen. Auf dem iPad in „Dateien“ aufbewahren.';
    $('storage').querySelector('[data-act=archive]').disabled = !data.archive.length;
    show('storage');
  }
  $('importFile').onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file || menu.mode !== 'storage') return;
    try {
      if (file.size > 1500000) throw Error('Diese Sicherung ist zu groß.');
      const raw = await file.text();
      if (menu.mode !== 'storage') return;
      pending = decodeProfile(raw, host.level);
      $('importInfo').textContent = describe(pending);
      show('confirmFile');
    } catch (error) {
      pending = null;
      toast(error.message);
    }
  };
  function display() {
    const item = host.level.items[selection];
    if (!item) return;
    for (const row of $('shelf').children)
      row.setAttribute('aria-pressed', String(row.dataset.act === 'find-' + selection));
    const used = !archived && current().bag.spent.has(selection);
    $('location').textContent =
      item.place.toUpperCase() +
      '  /  ' +
      (used ? 'VERBRAUCHT' : reverse ? 'RÜCKSEITE' : item.url ? 'MITSCHRIFT' : 'VORDERSEITE');
    $('itemTitle').textContent = item.title;
    $('itemText').textContent = reverse ? item.back : item.text;
    $('flip').textContent = reverse ? 'Vorderseite' : 'Umdrehen';
    $('apply').hidden = !item.url && (archived || !item.use || used);
    $('apply').textContent = item.url ? (tape ? 'Stopp' : 'Abspielen') : item.action;
    illustrate($('objectArt'), item, reverse);
    $('artifact').scrollTop = 0;
  }
  function browse(archive) {
    archived = archive;
    const ids = [...(archive ? data.archive : current().bag.found)]
      .filter((id) => Object.hasOwn(host.level.items, id))
      .reverse();
    if (!ids.length) {
      toast('Noch keine Funde.');
      return;
    }
    $('bookLabel').textContent =
      (archive ? 'FUNDARCHIV' : 'INVENTAR') + '   /   ' + String(ids.length).padStart(2, '0');
    $('shelf').replaceChildren();
    for (const [index, id] of ids.entries()) {
      const row = document.createElement('button'),
        counter = document.createElement('small');
      row.dataset.act = 'find-' + id;
      counter.textContent = String(ids.length - index).padStart(2, '0');
      row.append(counter, host.level.items[id].title);
      $('shelf').append(row);
    }
    selection = ids[0];
    reverse = false;
    display();
    show('book');
    $('shelf').scrollTop = 0;
  }
  function apply() {
    const item = host.level.items[selection];
    if (item.url) {
      if (tape) {
        stop();
        return;
      }
      if (!data.settings.volume) {
        toast('Lautstärke in den Einstellungen erhöhen.');
        return;
      }
      const a = (tape = new Audio(item.url));
      a.volume = data.settings.volume / 100;
      $('apply').textContent = 'Stopp';
      $('tapeTime').value = 0;
      $('tapeTime').hidden = false;
      a.ontimeupdate = () => {
        if (a === tape && a.duration) $('tapeTime').value = a.currentTime / a.duration;
      };
      a.onended = stop;
      a.play().catch(() => {
        if (tape !== a) return;
        stop();
        toast('Ton blockiert oder Datei fehlt. Tippe auf „Abspielen“.');
      });
    } else if (!archived && item.use) {
      if (!current().bag.apply(selection, current())) {
        toast('Die Lampe ist schon geladen.');
        return;
      }
      save();
      display();
      menu.index = menu.rows().indexOf($('flip'));
      menu.focus();
      toast('Akku eingesetzt.');
    }
  }
  return (name) => {
    const mode = menu.mode;
    if (name === 'back' && books.has(mode)) {
      stop();
      if (mode === 'confirmFile' || (mode === 'book' && archived)) {
        pending = null;
        storage();
      } else close();
    } else if (name === 'storage' && ['menu', 'pause'].includes(mode)) {
      origin = mode;
      storage();
    } else if (name === 'archive' && mode === 'storage') browse(true);
    else if (
      (name === 'bag' || name === 'atlas') &&
      ['play', 'pause'].includes(mode) &&
      current()
    ) {
      if (current().state !== 'play') return true;
      origin = mode;
      if (mode === 'play') save();
      if (name === 'bag') browse(false);
      else {
        zoom = false;
        show('atlas');
        drawMap();
      }
    } else if (name === 'zoom' && mode === 'atlas') {
      zoom = !zoom;
      drawMap();
    } else if (name.startsWith('find-') && mode === 'book') {
      stop();
      selection = name.slice(5);
      reverse = false;
      display();
      if (document.body.dataset.input === 'pad') {
        menu.index = menu.rows().indexOf($('apply').hidden ? $('flip') : $('apply'));
        menu.focus();
      }
    } else if (name === 'flip' && mode === 'book') {
      reverse = !reverse;
      display();
    } else if (name === 'apply' && mode === 'book') apply();
    else if (name === 'saveFile' && mode === 'storage') {
      const url = URL.createObjectURL(
        new Blob([encodeProfile(data)], { type: 'application/json' })
      );
      const link = document.createElement('a');
      link.href = url;
      link.download =
        'Backrooms-' + new Date().toISOString().slice(0, 19).replaceAll(':', '-') + '.json';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } else if (name === 'openFile' && mode === 'storage') $('importFile').click();
    else if (name === 'confirmFile' && mode === 'confirmFile' && pending) {
      if (profile.replace(pending)) location.reload();
      else toast('Speicher gesperrt oder voll. Lokaler Stand unverändert.');
    } else return false;
    return true;
  };
}
