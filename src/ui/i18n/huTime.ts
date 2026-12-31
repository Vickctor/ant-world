/** Pause and the game's speeds (MS-01, ADR-0061). */
export const HU_TIME = {
  label: 'A játék sebessége',
  pause: 'Szünet',
  pauseHint: 'Megáll az erdő, de a kolóniának szünetben is adhatsz utasítást (szóköz)',
  speed: '{speed}×',
  speedHint: 'A játék {speed}-szeres sebességgel fut ({key})',
  gardenHint: 'Az erdő ideje: {date} {time}. Gyorsításkor előreszalad, szünetben megáll.',
  slowed: 'Lelassítottunk: {reason}.',
  reason: {
    gauge: 'egy jelző sürgőssé vált',
    note: 'a napló kérdez valamit',
    room: 'fogytán a hely a fészekben',
    dug: 'elkészült, amit kijelöltél',
    famine: 'éhen halt egy hangya',
    hunt: 'az osztagod támad',
    spider: 'pók jár az erdőben',
    bird: 'éhes madár köröz a tisztás fölött',
    ambush: 'a hangyák egy lesben álló állatra bukkantak',
    storm: 'felhőszakadás közeleg',
    web: 'pókháló zárja el a hangyák útját',
    feast: 'lakoma hullott az erdőbe',
  },
} as const;
