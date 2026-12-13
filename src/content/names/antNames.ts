/**
 * Hungarian ant names (docs/adr/0020-kolonia-es-nevek.md), in the domain's NameList shape:
 * kind little words, never people's names. Every entry was checked against the official list
 * of registrable Hungarian given names (HUN-REN NYTK, 2025-07-31), which holds many such words
 * (Málna, Mogyoró, Szilva, Bodza, Harmat, Gyöngy…): those stay out. Check new entries the same
 * way, adjectives too (Bátor, Álmos and Sebes are names).
 */
export const ANT_NAMES_HU = {
  // biome-ignore format: a word list
  words: [
    'Morzsa', 'Mák', 'Mákszem', 'Pötty', 'Csipet', 'Szöszi', 'Pihe', 'Gombóc', 'Mazsola',
    'Kavics', 'Kavicska', 'Makk', 'Moha', 'Csillám', 'Bogyó', 'Fánk', 'Pogácsa', 'Kifli',
    'Perec', 'Ribizli', 'Bab', 'Babszem', 'Borsó', 'Borsószem', 'Lencse', 'Köles', 'Kölesszem',
    'Zab', 'Árpa', 'Rozs', 'Búza', 'Kalász', 'Gomba', 'Tök', 'Tökmag', 'Répa', 'Csiga',
    'Szöcske', 'Tücsök', 'Csipke', 'Csipkebogyó', 'Galagonya', 'Meggy', 'Kakukk', 'Vackor',
    'Csutka', 'Bütyök', 'Csepp', 'Csöpp', 'Mézcsepp', 'Buborék', 'Pille', 'Hópehely',
    'Kagyló', 'Kupak', 'Gomb', 'Cérna', 'Gyűszű', 'Pamacs', 'Pamut', 'Bojt', 'Pompon', 'Kóc',
    'Tüske', 'Toboz', 'Rügy', 'Bimbó', 'Fűszál', 'Lóhere', 'Pitypang', 'Kankalin', 'Cukorka',
    'Karamell', 'Habcsók', 'Piskóta', 'Kalács', 'Kukorica', 'Napraforgó', 'Szotyi', 'Kuckó',
    'Szikra', 'Parázs', 'Felhő', 'Homokszem', 'Göröngy', 'Pöttöm', 'Pirinyó', 'Fényecske',
    'Üstökös', 'Mókus', 'Cinke', 'Fecske', 'Pacsirta', 'Gyapjú', 'Fonal', 'Zsinór',
  ],
  // biome-ignore format: a word list
  adjectives: [
    'Fürge', 'Szorgos', 'Pici', 'Vidám', 'Kíváncsi', 'Okos', 'Serény', 'Huncut', 'Ügyes',
    'Picurka', 'Mókás', 'Bohó', 'Kedves', 'Apró', 'Szapora', 'Szemfüles', 'Furfangos',
    'Virgonc', 'Mozgékony', 'Éber', 'Lelkes', 'Bölcs', 'Szelíd', 'Merész', 'Pajkos', 'Cserfes',
    'Kitartó', 'Derűs', 'Hűséges', 'Dolgos', 'Csendes', 'Mosolygós',
  ],
  // biome-ignore format: a word list
  queens: [
    'Napfény', 'Holdfény', 'Selyem', 'Korona', 'Kristály', 'Ékkő', 'Csillámpor', 'Gyöngyház',
    'Hajnalpír', 'Harmatcsepp', 'Aranyalma', 'Ezüstfény', 'Holdsugár', 'Mézvirág',
    'Selyemvirág', 'Csillagszem', 'Tündérke', 'Mézike', 'Napocska', 'Csillagpor', 'Fénykorona',
    'Kristálycsepp', 'Mézharmat', 'Pitypangpihe', 'Aranyfény',
  ],
} as const;
