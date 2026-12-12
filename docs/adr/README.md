# Döntésnapló (ADR)

Minden nagyobb, nehezen visszafordítható döntés egy rövid, számozott fájlba kerül. Egy elfogadott ADR-t nem írunk át: ha a döntés megváltozik, új ADR készül, és a régi állapota „Felülírva: ADR-XXXX” lesz.

| ADR | Cím | Állapot |
| --- | --- | --- |
| [0001](0001-mvc-es-tiszta-domain.md) | MVC rétegek és tiszta, determinisztikus modell | Elfogadva |
| [0002](0002-ido-modell.md) | Időmodell: biológiai gyorsítás és távollét | Elfogadva |
| [0003](0003-elo-es-tavolleti-munka.md) | Élő és távolléti munka egyetlen varrattal | Elfogadva |
| [0004](0004-voxel-talaj-az-mvp-tol.md) | Voxeltalaj az MVP-től, NPC-ásással | Elfogadva |
| [0005](0005-szkriptelt-blender-pipeline.md) | Szkriptelt Blender-pipeline | Elfogadva |
| [0006](0006-eszkozlanc.md) | Eszközlánc | Elfogadva (a zustand-részt pontosítja: 0010) |
| [0007](0007-renderer-es-3d-reteg.md) | Renderer és a 3D réteg gazdája | Javasolt, az M0-05 mérés dönt |
| [0008](0008-repo-es-munkamod.md) | Repó, licenc és munkamód | Elfogadva |
| [0009](0009-veletlen-es-allapot-hash.md) | Seedelt véletlen és állapot-hash | Elfogadva |
| [0010](0010-prezenterek-bekotese.md) | A prezenterek bekötése zustand nélkül | Elfogadva |

## Sablon

Új ADR-hez másold le a [0000-sablon.md](0000-sablon.md) fájlt a következő sorszámmal.
