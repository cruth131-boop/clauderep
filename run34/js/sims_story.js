// Lebens-Sim: Handlungsstränge. Jeder Strang hat Kapitel mit Dialog (say), Zielen (goals), optional Besuch (guests),
// einer Entscheidung (choice) und Belohnung. Platzhalter: {kim} {him} {cat} sowie Rollen wie {boss1} – wer welche Rolle
// spielt (und eigene Texte) steht in der privaten Config (sims.cast / sims.arcs / sims.episodes).
//
// Ziele: ev = Ereignis ('opt:pasta', 'obj:sofa', 'cook', 'meal', 'clean', 'buy:lights', 'invite', 'find', 'party',
//        'soc:kiss@partner', 'soc:toast@guest', 'soc@cat', 'room:living' …), n = Anzahl,
//        st = Zustand ('dirt=0', 'guests>=3', 'skill:cook>=2', 'mood>=70', 'rel:fips>=90', 'music')
export const ARCS = [
  { id: 'home', icon: '🏡', title: 'Wieder daheim', chapters: [
    { t: 'Ankommen', say: [['him', 'Endlich wieder daheim! Die Koffer bleiben zu – ab aufs Sofa. 🛋️'], ['narr', 'Tippe das Sofa an und wähle „Fernsehen“. Auf den Boden tippen = hingehen, doppelt tippen = rennen. Mit 🔍 oder zwei Fingern zoomst du ins Haus.']],
      goals: [{ t: 'Mach es dir auf dem Sofa gemütlich', ev: 'obj:sofa' }], end: [['him', 'So lässt es sich leben. ❤️']], reward: { money: 20 } },
    { t: 'Der Hausherr hat Hunger', setup: 'catHungry', say: [['cat', 'Miau!! Miau!!! (Der Napf ist leer!)']],
      goals: [{ t: 'Fülle den Napf in der Küche', ev: 'opt:feed' }, { t: 'Streichle {cat}', ev: 'soc:pet@cat' }], end: [['cat', 'Schnurrrr … 🐾']], reward: { money: 20, rel: { fips: 6 } } },
    { t: 'Klar Schiff', setup: 'dirt:3', say: [['kim', 'Puh. Hier hat sich in der Zwischenzeit einiges angesammelt …'], ['narr', 'Tippe einen Fleck an, dann wird er weggesaugt.']],
      goals: [{ t: 'Sauge 3 Flecken weg', ev: 'clean', n: 3 }], end: [['kim', 'Blitzblank! ✨']], reward: { money: 25 } },
    { t: 'Abendessen zu zweit', say: [['him', 'Ich habe Hunger wie ein Bär. Kochen wir was?']],
      goals: [{ t: 'Koch etwas am Herd', ev: 'cook' }, { t: 'Esst am Esstisch', ev: 'meal' }],
      end: [['him', 'Bestes Restaurant der Stadt.'], ['narr', 'Im 📖 Tagebuch wählst du ab jetzt, welche Geschichte weitergeht. Zwischendurch klingelt Besuch – und manchmal geht etwas schief.']], reward: { money: 40, taler: 10 } },
  ] },
  { id: 'cat', icon: '🐱', title: '{cat}, der Hausherr', chapters: [
    { t: 'Der stolze Jäger', setup: 'catChaos', say: [['cat', 'Mrrau! (legt dir stolz eine Socke vor die Füße)'], ['kim', 'Oh. Danke. Und die Pflanze … hast du auch „erlegt“?']],
      goals: [{ t: 'Beseitige das Chaos', ev: 'clean', n: 2 }, { t: 'Spiel mit {cat} (Laserpointer)', ev: 'soc:play@cat' }], end: [['cat', 'Miau. (Gern geschehen.)']], reward: { money: 30, rel: { fips: 6 } } },
    { t: 'Wo ist {cat}?', setup: 'catHide', say: [['kim', '{cat}? {cat}!! … Er ist weg!'], ['him', 'Die Tür war zu. Er MUSS im Haus sein. Wir suchen überall!']],
      goals: [{ t: 'Durchsuche Verstecke: Schrank, Wäschekorb, Dusche, Regal …', ev: 'find' }, { t: 'Knuddle den Ausreißer', ev: 'soc:pet@cat' }], end: [['cat', 'Miau? (War doch nur ein Nickerchen.)']], reward: { money: 50, rel: { fips: 8 } } },
    { t: 'Der Laptop-Wärmer', setup: 'catLaptop', say: [['kim', 'Ich muss arbeiten und … ernsthaft?'], ['cat', '(liegt auf der Tastatur und schnurrt)']],
      goals: [{ t: 'Lock {cat} mit dem Laserpointer weg', ev: 'soc:play@cat' }, { t: 'Arbeite am Schreibtisch', ev: 'opt:work' }], end: [['kim', 'Sieben Seiten „jjjjjjkkkkk“. Danke, Kollege.']], reward: { money: 40 } },
    { t: 'Ein Thron für den König', say: [['him', 'Er wetzt die Krallen am Sofa. Wir brauchen einen Kratzbaum.']],
      goals: [{ t: 'Kauf einen Kratzbaum (🛒)', ev: 'buy:scratch' }, { t: 'Ruf {cat} zum Kratzbaum', ev: 'opt:callcat' }], end: [['cat', '(thront. Nickt gnädig.)']], reward: { money: 40, rel: { fips: 8 } } },
    { t: 'Der große {cat}-Tag', say: [['kim', 'Heute dreht sich alles um den wichtigsten Mitbewohner.']],
      goals: [{ t: 'Spielt zweimal zusammen', ev: 'soc:play@cat', n: 2 }, { t: 'Fülle den Napf', ev: 'opt:feed' }, { t: 'Werdet beste Freunde (❤️ 90)', st: 'rel:fips>=90' }],
      end: [['cat', 'Schnurrrrrrrr.'], ['narr', '{cat} schläft ab jetzt nachts bei euch im Bett.']], reward: { money: 80, taler: 15, flag: 'catBed' } },
  ] },
  { id: 'job', icon: '💼', title: 'Die Beförderung', chapters: [
    { t: 'Der Anruf', say: [['boss1', '📞 Deadline! Der Kunde will alles bis morgen.'], ['kim', 'Natürlich will er das.']],
      goals: [{ t: 'Arbeite zwei Schichten am Schreibtisch', ev: 'opt:work', n: 2 }], end: [['boss1', '📞 Na also. Geht doch.']], reward: { money: 60 } },
    { t: 'Feierabend?', choice: { first: true, who: 'him', q: 'Du arbeitest seit Stunden. Kommst du runter – oder noch eine Schicht?', a: [
      { t: 'Noch eine Schicht 💻', say: ['kim', 'Nur noch diese eine Mail …'], fx: { money: 80, fun: -20, rel: { partner: -6 } } },
      { t: 'Feierabend! 🛋️', say: ['kim', 'Du hast recht. Laptop zu!'], fx: { fun: 15, rel: { partner: 8 } } }] },
      goals: [{ t: 'Kuschelt zusammen (❤️ antippen)', ev: 'soc:cuddle@partner' }], end: [['him', 'Siehst du. Die Arbeit läuft nicht weg.']], reward: { money: 30 } },
    { t: 'Frische Ideen', say: [['boss2', '📞 Wir brauchen neue Ideen. Viele. Bis gestern.']],
      goals: [{ t: 'Kauf eine Kaffeemaschine (🛒)', ev: 'buy:coffee' }, { t: 'Trink einen Kaffee', ev: 'opt:coffee' }, { t: 'Zeichne zwei Skizzen', ev: 'opt:sketch', n: 2 }], end: [['kim', 'Koffein und Ideen: läuft.']], reward: { money: 70 } },
    { t: 'Chefs zum Abendessen', guests: ['boss1', 'boss2'], say: [['boss1', 'Wir wollten nur mal sehen, wie Sie so wohnen.'], ['him', '(flüstert) Hast du gesaugt?!']],
      goals: [{ t: 'Kein Fleck im Haus', st: 'dirt=0' }, { t: 'Koch etwas am Herd', ev: 'cook' }, { t: 'Stoß mit beiden an', ev: 'soc:toast@guest', n: 2 }], end: [['boss2', 'Hervorragend. Über Ihr Gehalt sprechen wir noch.']], reward: { money: 100 } },
    { t: 'Die Präsentation', say: [['kim', 'Heute zählt es. Tief durchatmen.']],
      goals: [{ t: 'Sei gut gelaunt (Stimmung 70+)', st: 'mood>=70' }, { t: 'Halte die Präsentation (arbeiten)', ev: 'opt:work' }], end: [['boss1', '📞 Der Kunde ist begeistert. Glückwunsch zur Beförderung!']], reward: { money: 150, taler: 20, job: 1 } },
  ] },
  { id: 'love', icon: '❤️', title: 'Date-Night', chapters: [
    { t: 'Ein Plan', say: [['kim', 'Wann hatten wir eigentlich zuletzt ein richtiges Date? Heute. Hier.']],
      goals: [{ t: 'Kauf eine Lichterkette (🛒)', ev: 'buy:lights' }, { t: 'Kein Fleck im Haus', st: 'dirt=0' }], end: [['kim', 'Sieht schon fast aus wie im Restaurant.']], reward: { money: 30 } },
    { t: 'Dinner for two', say: [['him', 'Es riecht gut. Was wird das?'], ['kim', 'Überraschung. Setz dich!']],
      goals: [{ t: 'Koch etwas am Herd', ev: 'cook' }, { t: 'Esst am Esstisch', ev: 'meal' }], end: [['him', 'Fünf Sterne. Mindestens.']], reward: { money: 40 } },
    { t: 'Darf ich bitten?', say: [['him', 'Unser Lied! Komm her.']],
      goals: [{ t: 'Mach die Musik an', ev: 'obj:stereo' }, { t: 'Tanzt eng zusammen (❤️ antippen)', ev: 'soc:slow@partner' }], end: [['kim', 'Du bist mir nur zweimal auf den Fuß getreten.']], reward: { money: 40, rel: { partner: 6 } } },
    { t: 'Sofa für zwei', goals: [{ t: 'Stoßt miteinander an', ev: 'soc:toast@partner' }, { t: 'Kuschelt zusammen', ev: 'soc:cuddle@partner' }], say: [['kim', 'Noch ein Glas?']], end: [['him', 'So könnte jeder Abend sein.']], reward: { money: 40 } },
    { t: 'Der Moment', say: [['him', 'Weißt du eigentlich, wie froh ich bin, dass es dich gibt?']],
      goals: [{ t: 'Ein Kuss', ev: 'soc:kiss@partner' }], end: [['him', 'Mit dir ist sogar Staubsaugen schön.']], reward: { money: 100, taler: 25, rel: { partner: 10 }, fx: 'hearts' } },
  ] },
  { id: 'art', icon: '🎨', title: 'Die Vernissage', chapters: [
    { t: 'Leere Leinwand', say: [['kim', 'Ich wollte schon immer mal richtig malen.']],
      goals: [{ t: 'Kauf eine Staffelei (🛒)', ev: 'buy:easel' }, { t: 'Mal dein erstes Bild', ev: 'opt:paint' }], end: [['him', 'Ist das … ein Pferd?'], ['kim', 'Das ist ein Sonnenuntergang.']], reward: { money: 30 } },
    { t: 'Im Flow', goals: [{ t: 'Mal drei Bilder', ev: 'opt:paint', n: 3 }, { t: 'Kreativität Stufe 2', st: 'skill:art>=2' }], say: [['kim', 'Übung macht die Meisterin.']], end: [['him', 'Okay, DAS ist ein Sonnenuntergang.']], reward: { money: 60 } },
    { t: 'Die Vernissage', say: [['kim', 'Ich stelle aus. Im Wohnzimmer. Heute.']],
      goals: [{ t: 'Lade drei Gäste ein (📱)', ev: 'invite', n: 3 }, { t: 'Plaudere mit drei Gästen', ev: 'soc:chat@guest', n: 3 }],
      choice: { who: 'friend1', q: 'Die sind richtig gut! Was sollen sie kosten?', a: [
        { t: 'Freundschaftspreis 🤝', say: ['kim', 'Für euch: geschenkt. Fast.'], fx: { money: 120, rel: { guests: 8 } } },
        { t: 'Galeriepreis 💎', say: ['kim', 'Kunst hat ihren Preis.'], fx: { money: 240, rel: { guests: -4 } } }] },
      end: [['friend1', 'Das hänge ich mir übers Sofa!']], reward: { taler: 20 } },
  ] },
  { id: 'party', icon: '🎉', title: 'Die perfekte Party', chapters: [
    { t: 'Planung ist alles', say: [['kim', 'Eine richtige Hausparty. Mit allem Drum und Dran.']],
      goals: [{ t: 'Kauf Deko fürs Haus (🛒)', ev: 'buy:deco' }, { t: 'Kein Fleck im Haus', st: 'dirt=0' }], end: [['him', 'Ich übernehme die Playlist.']], reward: { money: 30 } },
    { t: 'Kochschule', say: [['him', 'Nudeln für zwölf Leute? Wir brauchen etwas Größeres.']],
      goals: [{ t: 'Kochen Stufe 2 (kochen, Kochbuch lesen)', st: 'skill:cook>=2' }], end: [['kim', 'Gulasch. Es wird Gulasch.']], reward: { money: 50 } },
    { t: 'Generalprobe', goals: [{ t: 'Koch einen Topf Gulasch', ev: 'opt:gulasch' }, { t: 'Probiert ihn am Esstisch', ev: 'meal' }], say: [['kim', 'Erst mal testen, bevor Gäste kommen.']], end: [['him', 'Nachschlag. Sofort.']], reward: { money: 50 } },
    { t: 'Showtime', say: [['kim', 'Handy raus – heute steigt die Party!']],
      goals: [{ t: 'Schmeiß eine Party (📱)', ev: 'party' }, { t: 'Mach die Musik an', ev: 'obj:stereo' }, { t: 'Stoß mit drei Gästen an', ev: 'soc:toast@guest', n: 3 }], end: [['friend1', 'Beste Party des Jahres!']], reward: { money: 150, taler: 25, fx: 'confetti' } },
  ] },
  { id: 'fit', icon: '🧘', title: 'Fit & fröhlich', chapters: [
    { t: 'Der erste Sonnengruß', say: [['kim', 'Ab heute wird sich bewegt. Wirklich.']], goals: [{ t: 'Kauf eine Yogamatte (🛒)', ev: 'buy:yoga' }, { t: 'Mach eine Runde Yoga', ev: 'opt:yoga' }], end: [['him', 'Ist „der Baum“ immer so wackelig?']], reward: { money: 30 } },
    { t: 'Dranbleiben', goals: [{ t: 'Dreimal Yoga', ev: 'opt:yoga', n: 3 }, { t: 'Tanz dich warm', ev: 'opt:dance' }], say: [['kim', 'Muskelkater ist nur Schwäche, die den Körper verlässt.']], end: [['kim', 'Läuft!']], reward: { money: 50 } },
    { t: 'In Form', goals: [{ t: 'Fitness Stufe 2', st: 'skill:fit>=2' }], say: [['him', 'Du strahlst richtig.']], end: [['narr', 'Wer fit ist, wird langsamer müde: Die Energie hält ab jetzt länger.']], reward: { money: 80, taler: 15, flag: 'fit' } },
  ] },
  { id: 'xmas', icon: '🎄', title: 'Advent, Advent', chapters: [
    { t: 'Oh Tannenbaum', say: [['him', 'Dieses Jahr holen wir den Baum RECHTZEITIG.']], goals: [{ t: 'Kauf einen Weihnachtsbaum (🛒)', ev: 'buy:tree' }], end: [['cat', '(mustert die Kugeln. Sehr interessiert.)']], reward: { money: 30 } },
    { t: 'In der Weihnachtsbäckerei', goals: [{ t: 'Back zweimal Plätzchen', ev: 'opt:cookies', n: 2 }], say: [['kim', 'Ohne Plätzchen kein Advent.']], end: [['him', 'Die Hälfte hab ich schon „getestet“.']], reward: { money: 40 } },
    { t: 'Bescherung', guests: ['mom', 'dad', 'gran'], setup: 'gifts', music: 'jinglebells', say: [['mom', 'Frohe Weihnachten, ihr Lieben!']],
      goals: [{ t: 'Umarme alle drei', ev: 'soc:hug@guest', n: 3 }, { t: 'Packt die Geschenke am Baum aus', ev: 'opt:unwrap' }], end: [['gran', 'So ein schöner Baum.']], reward: { money: 120, taler: 20, fx: 'confetti' } },
  ] },
  { id: 'bday', icon: '🎂', title: 'Die Überraschung', need: 3, chapters: [
    { t: 'Psst!', as: 'him', setup: 'nap', say: [['him', '(denkt) Heute wird gefeiert – und {kim} darf nichts merken, solange sie schläft.'], ['narr', 'Du steuerst jetzt {him}.']],
      goals: [{ t: 'Kauf Luftballons (🛒)', ev: 'buy:balloons' }, { t: 'Back eine Torte', ev: 'opt:cake' }], end: [['him', '(denkt) Steht. Jetzt die Gäste.']], reward: { money: 20 } },
    { t: 'Die Gästeliste', as: 'him', setup: 'nap', keep: true, goals: [{ t: 'Lade drei Gäste ein (📱)', ev: 'invite', n: 3 }], say: [['him', '(flüstert ins Handy) Kommt leise rein!']], end: [['him', '(flüstert) Alle da? Gut. Ruhe jetzt!']], reward: { money: 20 } },
    { t: 'Licht aus!', as: 'him', setup: 'nap', keep: true, goals: [{ t: 'Schalte am Sicherungskasten im Flur das Licht aus', ev: 'opt:lightsoff' }], say: [['him', '(flüstert) Alle verstecken! Ich mache das Licht aus.']], end: [], reward: {} },
    { t: 'Überraschung!', as: 'kim', setup: 'surprise', keep: true, say: [['kim', '… Hallo? Warum ist es hier so dunkel?']],
      goals: [{ t: 'Geh hinunter ins Wohnzimmer', ev: 'room:4' }, { t: 'Puste die Kerzen aus (Esstisch)', ev: 'opt:blow' }, { t: 'Ein Kuss für {him}', ev: 'soc:kiss@partner' }],
      end: [['him', 'Alles Gute zum Geburtstag! ❤️']], reward: { money: 200, taler: 50, fx: 'confetti' } },
  ] },
];

const STEP = { sofa: ['Mach es dir auf dem Sofa gemütlich', 'obj:sofa'], bowl: ['Fülle den Napf', 'opt:feed'], dirt: ['Sauge die Flecken weg', 'clean'], fridge: ['Schau in den Kühlschrank', 'obj:fridge'], bar: ['Hol etwas von der Bar', 'obj:bar'],
  talk: ['Stoß mit dem Besuch an', 'soc@guest'], desk: ['Arbeite am Schreibtisch', 'obj:desk'], stove: ['Koch etwas am Herd', 'cook'], cat: ['Kümmere dich um {cat}', 'soc@cat'], stereo: ['Mach die Musik an', 'obj:stereo'], him: ['Ein Kuss für {him}', 'soc@partner'] };
const DEFAULT_EPISODES = [
  { who: ['mom'], line: 'Hier wurde ja ewig nicht gesaugt!', goal: 'Sauge 3 Flecken weg', steps: ['dirt', 'dirt', 'dirt'], dirt: 3, done: 'Blitzblank! ✨', reward: 20 },
  { who: ['friend1', 'friend2'], line: 'Weinabend! Wir haben Durst mitgebracht. 🍷', goal: 'Hol Wein, dann ab aufs Sofa', steps: ['bar', 'sofa'], done: 'Auf uns! 🥂', reward: 20 },
  { who: ['friend1', 'friend2', 'friend3', 'mom', 'dad'], line: 'ÜBERRASCHUNG! Hausparty! 🎉', goal: 'Dreh die Musik auf!', steps: ['stereo'], done: 'PARTY! 🎉', reward: 40, party: true },
];
/** Die Besuche (private Config: sims.episodes) als eigener Strang. */
export function visitArc(episodes) {
  const eps = episodes?.length ? episodes : DEFAULT_EPISODES;
  return { id: 'visits', icon: '🔔', title: 'Besuch, Besuch!', chapters: eps.map((e) => {
    const goals = [];
    for (const s of e.steps || []) { const [t, ev] = STEP[s] || [s, s]; const g = goals.find((x) => x.ev === ev); if (g) g.n = (g.n || 1) + 1; else goals.push({ t, ev }); }
    if (goals.length === 1 && e.goal) goals[0].t = e.goal;
    const who = (e.who || []).map((w) => (typeof w === 'string' ? { face: w } : w));
    const sp = who[0]?.face === 'fips' ? 'cat' : who[0]?.face || 'narr';
    return { t: e.title || e.goal || 'Besuch', sub: goals.length > 1 ? e.goal : null, guests: who.filter((w) => w.face !== 'him' && w.face !== 'fips'), say: [[sp, e.line]], goals,
      setup: [e.dirt ? `dirt:${e.dirt}` : null, who[0]?.face === 'fips' ? 'catHungry' : null].filter(Boolean), flee: e.flee, partyEnd: !!e.party,
      end: [[sp, e.done || 'Danke! ❤️'], ...(e.kimi ? [['kim', e.kimi]] : [])], reward: { money: (e.reward || 10) * 2, taler: e.reward || 10, relGuests: 14, fx: e.party ? 'confetti' : null } };
  }) };
}

// Kleine Wünsche zwischendurch: [Text, Ereignis, Belohnung, benötigter Gegenstand]
export const WISHES = [['Koch etwas Leckeres', 'cook', 25], ['Tanz zur Musik', 'opt:dance', 20], ['Lade jemanden ein', 'invite', 30], ['Spiel mit {cat}', 'soc:play@cat', 20], ['Erzähl einen Witz', 'soc:joke', 20],
  ['Mach eine Runde Yoga', 'opt:yoga', 25, 'yoga'], ['Mal ein Bild', 'opt:paint', 30, 'easel'], ['Arbeite eine Schicht', 'opt:work', 25], ['Lies ein Buch', 'obj:shelf', 20], ['Kauf etwas Neues fürs Haus', 'buy', 35],
  ['Gib deinem Schatz einen Kuss', 'soc:kiss@partner', 20], ['Tanzt eng zusammen', 'soc:slow@partner', 25], ['Esst zusammen am Tisch', 'meal', 25], ['Gönn dir eine heiße Dusche', 'opt:shower', 15]];

// Zwischenfälle im Alltag: [id, Symbol, Titel, Ziel-Text, Ereignis, Anzahl]
export const INCIDENTS = {
  fire: ['🔥', 'Es brennt!', 'Lösch den Herd (Herd antippen)', 'opt:extinguish', 1],
  blackout: ['⚡', 'Stromausfall', 'Drück die Sicherung im Flur wieder rein', 'opt:fuse', 1],
  spider: ['🕷️', 'Spinnen-Alarm im Bad', '{him} muss die Spinne entfernen (Spinne antippen)', 'spider', 1],
  pkg: ['📦', 'Ein Paket!', 'Hol das Paket an der Haustür', 'opt:pkg', 1],
  leak: ['💧', 'Rohrbruch im Bad', 'Wisch die drei Pfützen auf', 'clean', 3],
  mischief: ['🙀', '{cat} hat randaliert', 'Räum die Scherben weg', 'clean', 1],
};
