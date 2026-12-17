export const calls = [
  '„Geh rechts durch die Säulenhalle. Merk dir die Nummer an der Säule am Empfang.“',
  '„Die Scheibe ist offen. Zurück zum langen Gang. Zähl die Lampen.“',
  '„Über die Galerie zurück. Such die grüne Tür hinter der niedrigen Halle.“',
];
export function evidence(notes, code) {
  const items = {
    torch: {
      type: 'light',
      title: 'Handlampe',
      place: 'Ausrüstung',
      text: 'Der Dynamo lädt den Akku bei ausgeschalteter Lampe wieder auf.',
      back: 'Im Griff sind drei Kerben. Die mittlere ist noch hell.',
    },
    cell: {
      type: 'cell',
      title: 'Reserveakku',
      place: 'Feldbett',
      text: 'Überbrückt eine leere Ladung. Die alte Zelle bleibt am Dynamo.',
      back: 'Das Klebeband ist mit „Für die Rückfahrt“ beschriftet.',
      consumable: true,
      action: 'Akku einsetzen',
      use(run) {
        if (run.battery >= 0.98) return false;
        run.battery = 1;
        return true;
      },
    },
    diary: {
      type: 'paper',
      title: 'Dienstplan',
      place: 'Feldbett',
      text: '16. Oktober · Nachtschicht\nIm dunklen Büro hinter den ersten Säulen liegt noch der Schlüssel. Schau in die Schublade unter dem grünen Monitor. Wenn sie klemmt, schalte den Strom links an der Wand ein.\n\n— Marta',
      back: '17. Oktober · Am Fußende lag heute ein Aufnahmegerät. Es läuft rückwärts. Ich lasse das Band hier.',
    },
    tapeA: {
      type: 'tape',
      title: 'A / Nachtschicht',
      place: 'Feldbett',
      mark: 'A',
      url: new URL('./shift-a.mp3?v=0.7.0', import.meta.url).href,
      text: '„Marta? Ich hab den Uhrenschlüssel im Büro gelassen. Geh zum ersten Telefon zurück. Die Doppeltür links vom langen Gang. Ich halte sie dir auf.“',
      back: '17.10.94  ·  03.16 Uhr\nMan hört das Klicken der Aufnahmetaste. Vom Surren der Lampen fehlt jede Spur.',
    },
    log: {
      type: 'screen',
      title: 'Schichtprotokoll',
      place: 'Leitstelle',
      text: '03.16   Tür 317 verriegelt\n03.17   Nachtschicht abgemeldet\n03.17   Nachtschicht angemeldet\n03.17   Nachtschicht angemeldet',
      back: 'Ausgabe 317  /  Schublade rechts.\nDie Doppeltür liegt im ersten Saal, links neben dem langen Gang. Zum Ausstempeln die umgedrehte Uhr aufziehen.',
    },
    key: {
      type: 'key',
      title: 'Schlüssel 317',
      place: 'Leitstelle',
      text: 'Auf dem Bart glänzt feines Messing. Der Vierkant am anderen Ende passt in ein Uhrwerk.',
      back: '„317 · Doppeltür im ersten Saal links neben dem langen Gang. Einmal aufziehen. Beim zweiten Klicken loslassen.“',
    },
    tapeB: {
      type: 'tape',
      title: 'B / Gegenspur',
      place: 'Stahlschrank',
      mark: 'B',
      url: new URL('./shift-b.mp3?v=0.7.0', import.meta.url).href,
      text: '„Hier spricht Marta. Die Tür war offen. Ich hab die Uhr aufgezogen. Jetzt kann ich mich auf der anderen Seite atmen hören.“',
      back: '16.10.94  ·  03.15 Uhr\nEin Tag vor Band A. Jemand hat die Löschlasche herausgebrochen.',
    },
    line: {
      type: 'paper',
      title: 'Durchwahl ' + code,
      place: 'Empfang',
      text: 'Die Nummer ' + code + ' an der Schaltwand hinter den beiden Wartezimmern verbinden.',
      back: 'Zurück durchs Archiv. Wenn die Scheibe offen steht, klingelt das zweite Telefon.',
    },
  };
  notes.forEach(
    (note, i) =>
      (items['note' + i] = {
        type: 'paper',
        title: ['An der Scheibe', 'Doppelgänger', 'Fenster', 'Empfang', 'Schritte', 'Sitzordnung'][
          i
        ],
        place: 'Lose Notiz',
        text: note.caption,
        back: [
          'Ein Abdruck von Kohlepapier.',
          'Am Rand ist das Papier fast schwarz.',
          'Auf der Rückseite zeichnet sich ein Fensterkreuz ab.',
          'Im dunklen Büro hinter der Halle hat jemand einen Dienstplan gesucht.',
          'Eine Liste mit Strichen. Jeder dritte ist doppelt.',
          'Unter der Uhr steht eine spiegelverkehrte 317.',
        ][i],
      })
  );
  calls.forEach(
    (text, i) =>
      (items['call' + i] = {
        type: 'call',
        title: 'Anruf 0' + (i + 1),
        place: ['Lobby', 'Archiv', 'Galerie'][i],
        text,
        back: 'Mitschrift  /  Teilnehmer 00' + (i + 1) + '\nRückruf fehlgeschlagen.',
      })
  );
  return items;
}
