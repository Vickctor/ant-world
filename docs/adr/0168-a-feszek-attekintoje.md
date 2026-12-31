# ADR-0168: A fészek áttekintője

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-30

## Kontextus

A tulajdonos jelezte, hogy a fészek nem átlátható: nem látszik, hány fióka- és készletkamra van, melyik van tele, és miért ír a játék szűk fészket, amikor a fiókakamrák üresek. Két oka volt:

- A kamrák adatai csak egyesével, a kamrára kattintva látszottak.
- A „Szűk a fészek 85%” nem a telítettség volt, hanem a petézés szorzója: a fészek ekkor csak kb. 39%-ig volt tele. A szöveg nem mondta meg, hogy a felnőtt hangyák helyéről van szó, és nem a fiókákéról.

## Döntés

- **Fészek lap** a lenti sávban: kis metszettérkép, négy mérő (hangyák, fiókák, cukor, fehérje), egy mondat arról, mi szűk és ássák-e már, a készülő kamrák, és típusonként a kamrák mélységgel és telítettséggel. Egy sorra vagy a térkép kamrájára kattintva a kamera odamegy, és megnyílik a kamra kártyája.
- **Felirat minden kamra fölött** a fészeknézetben: a típus ikonja és a telítettség. A feliratra kattintva is a kártya nyílik.
- **Őszinte szöveg a királynő lapján:** minden fék azt írja, hány százalékkal kevesebb a pete. A hely 70% alatt „Telik a fészek”, felette „Szűk a fészek a hangyáknak”, a valódi foglaltsággal. A zsúfolt fiókakamra külön sor.
- A szabályok és a mentés nem változnak.

A tulajdonos ugyanekkor döntött a folytatásról:

- **M8-23:** pihenőkamra és meglévő kamra átalakítása. Minden üreg ad helyet, mint most, a pihenőkamra sokkal többet; egy futó kolónia sem lehet hirtelen zsúfolt. Az átalakításkor a hangyák előbb kihordják a kamra tartalmát.
- **M8-24:** királynőkamra és valódi, kiásott hulladékkamra.

**Módosítás (M8-22c, 2026-12-30):** a tulajdonos szerint az állandó feliratok zajosak. Alapból csak a kiválasztott kamra fölött van felirat; a „Fészek” lap kapcsolója („Feliratok minden kamra fölött”) hozza vissza mindet. Az állását az eszköz őrzi, nem a mentés.

## Következmények

- A `nestOverview.ts` tiszta függvényekkel számol a kamrák adataiból; a lap és a feliratok ugyanazt a nézetmodellt kapják.
- A feliratokat képkockánként a jelenet mozgatja (`ChamberSignPlacer`), mint az ellenfelek jelét.
- A közönséges hangya (*Lasius niger*) fészkében nem találtunk forrást külön királynő-, pihenő- vagy hulladékkamrára; az új típusok a játék egyszerűsítései lesznek.

## Elvetett lehetőségek

- **Külön cukor- és fehérjekamra:** a tulajdonos nem kérte; a készletkamra felirata a kettőt külön mutatja.
