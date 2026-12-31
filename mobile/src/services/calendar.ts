// Fixed Czech civil name days. One-based months and days, Czech local civil time.
export const months =
  'Leden Únor Březen Duben Květen Červen Červenec Srpen Září Říjen Listopad Prosinec'.split(' ');
export const days = [
  '- Karina Radmila Diana Dalimil Kašpar/Melichar/Baltazar Vilma Čestmír Vladan Břetislav Bohdana Pravoslav Edita Radovan Alice Ctirad Drahoslav Vladislav Doubravka Ilona Běla Slavomír Zdeněk Milena Miloš Zora Ingrid Otýlie Zdislava Robin Marika',
  'Hynek Nela Blažej Jarmila Dobromila Vanda Veronika Milada Apolena Mojmír Božena Slavěna Věnceslav Valentýn/Valentin Jiřina Ljuba Miloslava Gizela Patrik Oldřich Lenka Petr Svatopluk Matěj Liliana Dorota Alexandr Lumír Horymír',
  'Bedřich Anežka Kamil Stela/Stella Kazimír Miroslav Tomáš Gabriela Františka Viktorie Anděla Řehoř Růžena Matylda/Rút Ida Elena/Herbert Vlastimil Eduard Josef Světlana Radek Leona Ivona Gabriel Marián Emanuel Dita Soňa Taťána Arnošt Kvido',
  'Hugo Erika Richard Ivana Miroslava Vendula Heřman/Hermína Ema Dušan Darja Izabela Julius Aleš Vincenc/Vincent Anastázie Irena Rudolf Valérie Rostislav Marcela Alexandra Evženie Vojtěch Jiří Marek Oto Jaroslav Vlastislav Robert Blahoslav',
  '- Zikmund Alexej Květoslav Klaudie Radoslav Stanislav - Ctibor Blažena Svatava Pankrác Servác Bonifác Žofie Přemysl Aneta Nataša Ivo Zbyšek Monika Emil Vladimír Jana/Vanesa Viola Filip Valdemar Vilém Maxmilián Ferdinand Kamila',
  'Laura Jarmil Tamara Dalibor Dobroslav Norbert Iveta/Slavoj Medard Stanislava Gita Bruno Antonie Antonín Roland Vít Zbyněk Adolf Milan Leoš Květa Alois Pavla Zdeňka Jan Ivan Adriana/Adrian Ladislav Lubomír Petr/Pavel Šárka',
  'Jaroslava Patricie Radomír Prokop Cyril/Metoděj - Bohuslava Nora Drahoslava Libuše/Amálie Olga Bořek Markéta Karolína Jindřich Luboš Martina Drahomíra Čeněk Ilja/Eliáš Vítězslav Magdaléna Libor Kristýna Jakub Anna Věroslav Viktor Marta Bořivoj Ignác',
  'Oskar Gustav Miluše Dominik Kristián Oldřiška Lada Soběslav Roman Vavřinec Zuzana Klára Alena Alan Hana Jáchym Petra Helena Ludvík Bernard Johana Bohuslav Sandra Bartoloměj Radim Luděk Otakar Augustýn Evelína Vladěna Pavlína',
  'Linda/Samuel Adéla Bronislav Jindřiška Boris Boleslav Regína Mariana Daniela Irma Denisa Marie Lubor Radka Jolana Ludmila Naděžda Kryštof Zita Oleg Matouš Darina Berta Jaromír Zlata Andrea Jonáš Václav Michal Jeroným',
  'Igor Oliver/Olivie Bohumil František Eliška Hanuš Justýna Věra Štefan/Sára Marina Andrej Marcel Renáta Agáta Tereza Havel Hedvika Lukáš Michaela Vendelín Brigita Sabina Teodor/Theodor Nina Beáta Erik Šarlota/Zoe - Silvie Tadeáš Štěpánka',
  'Felix Tobiáš Hubert Karel Miriam Liběna Saskie Bohumír Bohdan Evžen Martin Benedikt Tibor Sáva Leopold Otmar Mahulena Romana Alžběta Nikola Albert Cecílie Klement Emílie Kateřina Artur Xenie René Zina Ondřej',
  'Iva Blanka Svatoslav Barbora Jitka Mikuláš Ambrož/Benjamín Květoslava Vratislav Julie/Eulalie Dana Simona Lucie Lýdie Radana Albína Daniel Miloslav Ester Dagmar Natálie Šimon Vlasta Adam/Eva - Štěpán Žaneta Bohumila Judita David Silvestr',
].map((m) => m.split(' ').map((d) => (d === '-' ? [] : d.split('/'))));
export function holiday(y: number, m: number, d: number) {
  const fixed: Record<string, string> = {
    '1-1': 'Nový rok · Den obnovy samostatného českého státu',
    '1-6': 'Tři králové',
    '5-1': 'Svátek práce',
    '5-8': 'Den vítězství',
    '7-5': 'Den slovanských věrozvěstů Cyrila a Metoděje',
    '7-6': 'Den upálení mistra Jana Husa',
    '9-28': 'Den české státnosti',
    '10-28': 'Den vzniku samostatného československého státu',
    '11-2': 'Památka zesnulých',
    '11-17': 'Den boje za svobodu a demokracii a Mezinárodní den studentstva',
    '12-24': 'Štědrý den',
    '12-25': 'Boží hod vánoční',
    '12-26': 'Druhý svátek vánoční',
  };
  if (m !== 3 && m !== 4) return fixed[m + '-' + d] || '';
  // Gregorian Easter (Meeus/Jones/Butcher)
  const f = Math.floor,
    a = y % 19,
    b = f(y / 100),
    c = y % 100,
    h = (19 * a + b - f(b / 4) - f((b - f((b + 8) / 25) + 1) / 3) + 15) % 30,
    l = (32 + 2 * (b % 4) + 2 * f(c / 4) - h - (c % 4)) % 7;
  const easter = h + l - 7 * f((a + 11 * h + 22 * l) / 451) + 114;
  const delta =
    (Date.UTC(y, m - 1, d) - Date.UTC(y, f(easter / 31) - 1, (easter % 31) + 1)) / 86400000;
  return delta === -2
    ? 'Velký pátek'
    : delta === 0
      ? 'Velikonoční neděle'
      : delta === 1
        ? 'Velikonoční pondělí'
        : '';
}
export const dateOf = (v: Date) => ({ y: v.getFullYear(), m: v.getMonth() + 1, d: v.getDate() });
export type Day = ReturnType<typeof dateOf>;
export const fmt = ({ d, m, y }: Day) => d + '. ' + m + '. ' + y;
export const names = ({ d, m }: Day) => days[m - 1][d - 1];
export const title = (v: Day) => names(v).join(' a ') || holiday(v.y, v.m, v.d);
export const valid = ({ y, m, d }: Day) =>
  Number.isInteger(y) &&
  y >= 1900 &&
  y <= 9999 &&
  m >= 1 &&
  m <= 12 &&
  d >= 1 &&
  d <= new Date(y, m, 0).getDate();
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
const index = days.flatMap((month, i) =>
  month.flatMap((ns, j) => ns.map((name) => ({ m: i + 1, d: j + 1, name, key: fold(name) }))),
);
export function search(q: string, today: Day) {
  const key = fold(q.trim());
  if (!key) return [];
  return index
    .filter((x) => x.key.startsWith(key))
    .sort((a, b) => a.key.length - b.key.length || a.m - b.m || a.d - b.d)
    .slice(0, 12)
    .map((x) => {
      let y = today.y + Number(x.m < today.m || (x.m === today.m && x.d < today.d));
      while (!valid({ ...x, y }) && y < 9999) y++;
      return { m: x.m, d: x.d, y, name: x.name };
    });
}
export type Reminder = Day & {
  id: string;
  kind: string;
  label: string;
  time: string;
  lead: number;
  annual: boolean;
};
export const caption = (r: Reminder) => (r.kind === 'Vlastní' ? r.label : r.kind + ' · ' + r.label);
export function alarm(r: Reminder, y: number) {
  const [hr, min] = r.time.split(':').map(Number);
  return new Date(y, r.m - 1, r.d - r.lead, hr, min);
}
export function next(r: Reminder, now: Date) {
  const first = r.annual ? Math.max(r.y, now.getFullYear()) : r.y;
  for (let y = first; y <= first + (r.annual ? 8 : 0); y++) {
    if (!valid({ ...r, y })) continue;
    const date = alarm(r, y);
    if (date > now) return { date, y };
  }
}
export const occurs = (r: Reminder, v: Day) =>
  r.d === v.d && r.m === v.m && (r.y === v.y || (r.annual && v.y > r.y));

// Prefer today when the user opens today's card after the normal morning reminder.
export function initialTime(day: Day, now: Date) {
  if (fmt(day) !== fmt(dateOf(now)) || now.getHours() < 9) return '09:00';
  const minute = Math.min(1439, now.getHours() * 60 + now.getMinutes() + 10);
  return (
    String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0')
  );
}

// An event belongs to a calendar day even if its advance alert has already passed.
export function eventDay(r: Reminder, now: Date): Day | undefined {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const first = r.annual ? Math.max(r.y, now.getFullYear()) : r.y;
  for (let y = first; y <= first + (r.annual ? 8 : 0); y++) {
    const day = { y, m: r.m, d: r.d };
    if (valid(day) && new Date(y, r.m - 1, r.d) >= today) return day;
  }
}

// A reminder being edited must apply to the displayed occurrence, including on New Year's Eve.
export function pendingAlert(r: Reminder, now: Date) {
  const day = eventDay(r, now);
  if (!day) return;
  const date = alarm(r, day.y);
  if (date > now) return { date, y: day.y };
}
