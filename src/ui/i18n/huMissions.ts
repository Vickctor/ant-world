/** The journal's short missions (MS-22a, ADR-0068): what each asks, and how to go about it. */
export const HU_MISSIONS = {
  title: 'Nyitott küldetések',
  intro: 'Három rövid cél: egy vadászat, egy osztagfeladat és egy védelem. Nem járnak le.',
  kind: {
    hunt: 'Vadászat',
    squad: 'Osztag',
    defence: 'Védelem',
  },
  name: {
    killCaterpillar: 'Ejts el egy hernyót',
    killNymph: 'Ejts el egy poloskalárvát',
    killBeetle: 'Ejts el egy futóbogarat',
    killTwo: 'Ejts el két rovart',
    cleanKill: 'Ejts el egy rovart veszteség nélkül',
    haulLoads: 'Hordass haza 15 falatot osztaggal',
    twoSquads: 'Tarts kint egyszerre két osztagot 10 percig',
    longGuard: 'Őriztess egy helyet 20 percig',
    driveLarva: 'Zavarj el egy katicalárvát',
    driveSpider: 'Űzd el a farkaspókot',
    safeVisit: 'Menjen el a pók üres kézzel',
    guardAphids: 'Őriztesd a levéltetveket 15 percig',
  },
  how: {
    killCaterpillar: 'Kattints az erdőben egy hernyóra, és küldj rá legalább tíz hangyát.',
    killNymph: 'Kattints egy poloskalárvára, és küldj rá legalább tucatnyi hangyát.',
    killBeetle: 'Gyors és kemény páncélú: küldj rá tizenöt-húsz hangyát.',
    killTwo: 'Bármelyik rovar számít, a kettő lehet két külön vadászat is.',
    cleanKill: 'Bármelyik rovar jó. Minél nagyobb az osztag, annál kisebb a veszély.',
    haulLoads:
      'Küldj osztagot egy élelemre. Minden falat számít, amint egy osztaghangya felveszi; több osztag falatjai összeadódnak.',
    twoSquads: 'Megszakítás nélkül. A szabad hangyáidból alakíts két osztagot (G).',
    longGuard:
      'Megszakítás nélkül. Küldj osztagot egy üres helyre az erdőben, vagy jelölj ki őrhelyet (O), és adj hozzá őröket. A bejárat őrsége nem számít.',
    driveLarva: 'A levéltetveken élősködik. Elzavarni kevés hangya is elég, megölni nem kell.',
    driveSpider: 'Naponta egyszer jön. Legalább húsz-harminc hangya kell hozzá.',
    safeVisit:
      'Amíg itt jár, senkit se kapjon el: fújj riadót (H), zárd le a bejáratot, állíts erős őrséget, vagy űzzétek el.',
    guardAphids:
      'Megszakítás nélkül. Küldj osztagot vagy jelölj ki őrhelyet (O) a növény tövénél, ahol a tetveitek élnek.',
  },
  progress: {
    count: '{count} / {goal}',
    minutes: '{count} / {goal} perc',
  },
  reward: {
    food: 'Jutalom: {food} a fészek közelében, a hangyák hordják haza.',
    points: 'Jutalom: {points} fejlesztési pont.',
  },
  points: {
    some: '{points} elkölthető fejlesztési pontod van: a Fejlesztések lapon adhatod a készülőhöz.',
    none: 'Most nincs elkölthető fejlesztési pontod.',
  },
  waits: 'Új küldetés kb. {minutes} erdei perc múlva.',
  empty: 'Most nincs olyan feladat, amit a kolónia el tudna végezni. Ahogy nő, lesz.',
  swap: 'Másikat kérek',
  swapHint: 'Erdei óránként egy küldetést cserélhetsz.',
  swapLater: 'Újabb csere kb. {minutes} erdei perc múlva.',
  refusal: {
    soon: 'Óránként csak egy küldetést cserélhetsz.',
    none: 'Most nincs másik küldetés, amit a kolónia el tudna végezni.',
  },
  done: 'Teljesítve',
  doneCount: 'Eddig {count} küldetés',
  none: 'Még egyet sem teljesítettél.',
  fresh: 'új',
} as const;
