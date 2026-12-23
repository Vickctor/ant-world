# ADR-0128: A hangyák saját fejlesztési fája

- **Állapot:** Elfogadva (a tulajdonos döntése)
- **Dátum:** 2026-12-23

## Kontextus

Az [ADR-0094](0094-fejlesztesi-fa.md) fája a kolóniáról szól. A tulajdonos legalább 30 új fejlesztést kért, köztük olyanokat, amelyek magukat a hangyákat teszik jobbá (rágó, láb, látás, csapatmunka), valós tulajdonságok alapján, fantáziadúsabb, de érthető nevekkel.

## Döntés

- A „Kolónia” fa mellé kerül egy „Hangyák” fa: **35 új fejlesztés hat ágban**. Van minden hangyára ható és szerephez kötött ág is; egyes hangyákat külön nem lehet fejleszteni.

| Ág | Fejlesztések |
| --- | --- |
| Testi adottságok | Acélos rágók, Szélvész lábak, Hegymászó karmok, Fagyálló izmok, Erőművész nyak, Sasszemek, Viaszkabát, Vándorpáncél |
| Csapatmunka | Szájból szájba, Közös gyomor, Takaréklángon, Kölcsönös csutakolás, Csalogató illatút, Hórukk-csapat, Holdfényes műszak |
| Gyűjtögetők | Szivacsnyelv, Harmathordók, Doboló csápok, Hámozómesterek, Napiránytű |
| Dajkák | Fényesre nyalt peték, Bölcsőhordók, Gubóbontó bábák, Kimért falatok, Az utolsó csepp a királynőé |
| Ásók és takarítók | Lapátrágók, Esővíz-csatornák, Nagytakarító brigád, Temetkezési osztag, Penészvadászok |
| Őrök és harcosok | Satufogás, Kiterjesztett őrjárat, Pókszimat, Sebesültmentők, Bajvívó katonák |

- A szabályok és az árak az ADR-0094 szerintiek: továbbra is egyszerre egy fejlesztés készül, a két fában együtt.
- A korábbi 29-ből 26 új nevet kapott. A Tetűistálló, a Napkamra és a Kincskamra neve marad, mert az építményeket máshol is így hívja a játék.
- Minden hatást egy szám ír le az `AntSkills` objektumban (`src/domain/projects/antSkills.ts`). A `ColonyProjects.skills` csak egy szint elkészültekor számolódik újra, a tick csak olvassa. Az élő és a távolléti munka ugyanazokat a számokat használja.
- **Nincs új mentési séma.** Ha egy mentésben hiányzik a 35 új fejlesztés valamelyike, az 0. szintű; a régieknél a hiány továbbra is hiba.
- A Sebesültmentők sorsolása a hangya azonosítójából és a kerti percből jön, így nem fogyaszt a mentett véletlenből.

## Következmények

- Régi kolónia veszteség nélkül betölt, és a már megszerzett bélyegei rögtön nyitnak új ágakat.
- 64 fejlesztés van, ehhez több pont kell; a pontok forrását az M11-05 kiegyensúlyozás nézi át.
- A mértékek becslések. A Sebesültmentők más hangyafaj viselkedése, a leírása ezt ki is mondja.

## Elvetett lehetőségek

- **Hangyánkénti fejlesztés:** több száz hangyánál kezelhetetlen, és a dolgozók rövid életűek.
- **Két párhuzamos építés:** a tulajdonos az egyszerre egyet választotta.
