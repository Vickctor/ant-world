/** The player's profile, the start page (MF-02a) and the cloud (ADR-0169). */
export const HU_PROFILE = {
  open: 'Profil',
  title: 'Profil',
  close: 'Bezárás',
  name: 'Neved',
  namePlaceholder: 'Hogy hívunk?',
  picture: 'Képed',
  pictureName: {
    ant: 'Dolgozó hangya',
    queen: 'Királynő',
    caterpillar: 'Hernyó',
    spider: 'Pók',
  },
  toStart: 'Vissza a kezdőképernyőre',
  toStartHint: 'A kolónia előbb elmenti magát.',
} as const;

export const HU_START_PAGE = {
  title: 'Hangyavilág',
  greeting: 'Szia, {name}!',
  greetingNoName: 'Szia!',
  continue: 'Folytatás',
  // "12. nap · 33 dolgozó, 12 fióka"
  colonyLine: '{day}. nap · {workers} dolgozó, {brood} fióka',
  noQueen: 'a királynő már nem él',
  // "Utoljára mentve: ma 14:02."
  savedAt: 'Utoljára mentve: {time}.',
  newGame: 'Új játék',
  again: 'Újra megnézem',
  note: {
    elsewhere:
      'A kolónia most egy másik eszközön fut. Ha itt folytatod, ott megáll, és az utolsó egy-két perc elveszhet.',
    cloud: 'A másik eszközödön játszottál utoljára: onnan folytatjuk.',
    'cloud-kept':
      'A másik eszközöd kolóniájával folytatjuk. Az itteni megmarad a Mentések között, „a másik eszközön folytatott kolónia átvétele előtt” néven.',
    offline:
      'A felhőt most nem érjük el. Az ezen az eszközön mentett állással nyugodtan játszhatsz; amint lesz kapcsolat, egyeztetjük a másik eszközzel, és a frissebb megy tovább.',
    'signed-out':
      'A felhőben már nincs meg a kolóniád másolata. Az itteni állás megvan, játszhatsz vele.',
    unreadable:
      'A felhőben lévő másolatot nem sikerült megnyitni. Az itteni állás megvan, játszhatsz vele.',
    over: 'Net nélkül itt játszottál később, ezért ez az állás megy tovább a másik eszközön is.',
    update:
      'A kolóniádat a játék újabb változata mentette. Töltsd be újra az oldalt, hogy ez is frissüljön.',
    'keep-failed':
      'A mostani kolóniát nem sikerült félretenni, ezért nem indult új játék. A kolóniád megvan: folytathatod, vagy próbáld újra.',
    'go-on-failed':
      'A kolóniát nem sikerült erre az eszközre menteni. Nem veszett el semmi: próbáld újra.',
  },
} as const;

/** Signing in, so that the colony goes on on another device (ADR-0169). */
export const HU_CLOUD = {
  title: 'Játék több eszközön',
  haveColony: 'Van már kolóniám egy másik eszközön',
  codeLabel: 'Meghívó vagy a másik eszközöd linkje',
  codePlaceholder: 'Illeszd be ide',
  signIn: 'Belépés',
  signingIn: 'Belépés…',
  back: 'Vissza',
  // On a device that already has a colony of its own.
  signInHint:
    'A meghívóval ez a kolónia kerül a felhőbe. A másik eszközöd linkjével az ottani kolónia folytatódik itt.',
  joinHint:
    'A másik eszközön a profilképedre kattintva, a „Másik eszköz hozzáadása” alatt találod a linket.',
  privacyTitle: 'Mi kerül a felhőbe?',
  privacy:
    'A kolóniád, a neved és a képed, de úgy titkosítva, hogy csak a saját eszközeid tudják megnyitni. E-mail-cím és jelszó nincs. A tárhely naplójában a kapcsolat szokásos adatai (például az IP-cím) egy ideig megmaradhatnak. A másolatot itt bármikor törölheted, és egy év szünet után magától törlődik.',
  status: {
    off: 'Be vagy lépve.',
    waiting: 'Be vagy lépve, az első mentés hamarosan felmegy.',
    saved: 'A felhőben: {time}.',
    offline: 'A felhőt most nem érjük el. A játék közben itt ment, és később pótolja.',
    'signed-out': 'A felhőben már nincs meg a másolat. A kolóniád itt megvan.',
    taken: 'A kolónia egy másik eszközön megy tovább.',
  },
  addDevice: 'Másik eszköz hozzáadása',
  qrLabel: 'QR-kód a másik eszköz belépéséhez',
  linkHint:
    'Olvasd be a másik eszköz kamerájával, vagy küldd át magadnak a linket. Aki megkapja, megnyithatja a kolóniádat, ezért másnak ne add oda.',
  keepHint:
    'Tedd el a linket biztos helyre is: ha minden eszközödről elvész, a felhőben lévő másolatot senki nem tudja megnyitni.',
  copyLink: 'Link másolása',
  copied: 'Kimásolva',
  signOut: 'Kijelentkezés',
  signOutConfirm:
    'A kolónia itt és a felhőben is megmarad. Visszalépni csak a linkkel lehet: megvan máshol?',
  signOutYes: 'Igen, kijelentkezem',
  deleteCopies: 'Felhőmásolat törlése',
  deleteConfirm:
    'A felhőből minden mentésed végleg törlődik, és minden eszközöd kijelentkezik. Az eszközökön lévő kolóniák megmaradnak.',
  deleteYes: 'Igen, törlöm',
  no: 'Mégsem',
  problem: {
    'no-code': 'Ez nem meghívó és nem belépő link. Másold ki újra az egészet.',
    'not-kept': 'Ez a böngésző nem engedi megjegyezni a belépést (privát ablak?).',
    offline: 'A felhőt most nem érjük el. Próbáld újra később.',
    server: 'A felhő most nem tudott válaszolni. Próbáld újra később.',
    'bad-invite': 'Ezt a meghívót már felhasználták, vagy lejárt.',
    'signed-out': 'Ehhez a linkhez már nem tartozik kolónia a felhőben.',
    'newer-save': 'Egy másik eszköz közben mentett. Próbáld újra.',
    'playing-elsewhere': 'A kolónia most egy másik eszközön fut.',
    'too-often': 'Túl gyorsan próbáltad újra. Várj pár másodpercet.',
    unreadable: 'A felhőben lévő másolatot nem sikerült megnyitni.',
  },
  takenTitle: 'A kolóniád egy másik eszközön megy tovább',
  takenBody: 'Itt megállt, hogy ne legyen belőle kettő. Ha itt játszanál tovább, vedd vissza.',
  takenHere: 'Folytatom itt',
} as const;
