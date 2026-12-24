# ADR-0140: A hangyaév: évszakcélok, évszakzáró kártya, évkönyv

- **Állapot:** Javaslat (a döntéseket és a számokat Claude javasolta, a tulajdonos még nem nézte át)
- **Dátum:** 2026-12-24

## Kontextus

Az M10-10 ([ADR-0074](0074-hangyaev-evszakok-elore-es-az-elemzes-iranyai.md)) évszakcélokat, évszakzáró kártyát és év-albumot kér.

## Döntés

- **Célok:** tavasz és nyár végére dolgozólétszám, ősz végére feltöltött cukor- és fehérjekészlet, tél végén élő királynő; módonként más szám (`content/balance/yearGoals.ts`). Jutalmuk nincs.
- **Zárás:** az évszakváltáskor bejegyzés készül (célok, létszám, a krónika öt legfontosabb sora), és kártya jelenik meg. Az év tavasszal fordul.
- **Évkönyv:** a terepnapló „Év” lapja; télen rövid tavaszi teendő is.
- **Grafikon és csillag:** az évkönyvben most csak számok vannak; a napi grafikonok a Statisztika lapon maradnak, a nászrepülés csillagai az M6-tal jönnek.
- Legfeljebb 40 évszak marad meg. Mentés: 68-as séma (`progress.year`).

## Következmények

- A meglévő kolóniák éve a betöltés utáni első évszakkal indul.
