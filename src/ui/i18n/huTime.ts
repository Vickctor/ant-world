/** Pause and the game's speeds (MS-01, ADR-0061). */
export const HU_TIME = {
  label: 'A játék sebessége',
  pause: 'Szünet',
  pauseHint: 'Megáll a kert, de a kolóniának szünetben is adhatsz utasítást (szóköz)',
  speed: '{speed}×',
  speedHint: 'A játék {speed}-szeres sebességgel fut ({key})',
  garden: 'a kertben {time}',
  gardenHint: 'A kert ideje: {date} {time}. Gyorsításkor előreszalad, szünetben megáll.',
  slowed: 'Lelassítottunk: {reason}.',
  reason: {
    gauge: 'egy jelző sürgőssé vált',
    note: 'a napló kérdez valamit',
    room: 'fogytán a hely a fészekben',
    dug: 'elkészült, amit kijelöltél',
    famine: 'éhen halt egy hangya',
    hunt: 'az osztagod támad',
    spider: 'pók jár a kertben',
  },
} as const;
