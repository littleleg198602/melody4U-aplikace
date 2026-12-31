> [Přehled oprav 1.2.1](../README.md) · [Původní návrh 1.2.0](../README-1.2.0.md)

# Melody4U 1.2.1 pro Android

Mobilní klient pro Android a iOS vychází z adresáře mobile v [samostatném repozitáři](https://github.com/littleleg198602/melody4U-aplikace/tree/ce927ed3ab6c71743e54020c221b78cdea5afd55/mobile). Aplikace běží na Expo SDK 53, React Native 0.79.6 a TypeScriptu. Adresář mobile ve webovém repozitáři má odlišné routování. Patch je určen pouze pro výše uvedený samostatný repozitář.

## Kalendář a připomínky

Toto je lokální testovací rozšíření verze 1.0.1. Kalendář otevřeš ze spodní navigace. Vyber datum nebo vyhledej jméno bez diakritiky. Znak + u jména v mřížce označuje další jména, zelená tečka uloženou událost. Pod kalendářem vyber Připomenout u jména nebo Vlastní událost. Jméno lze přepsat třeba na „Honza z fotbalu“.

- Připomenutí v den události nebo o 1, 3 či 7 dní dřív. Čas je místní podle telefonu. Před uložením zkontroluj datum nejbližšího upozornění. Pokud čas pro nejbližší oslavu uplynul, vyber kratší předstih nebo pozdější čas. Pro 29. únor se počítají jen přestupné roky. Připomínka přímo u velikonočního svátku je jednorázová.
- Telefon požádá o povolení oznámení při prvním uložení, pokud je potřeba. Při zamítnutí se nová připomínka neuloží. V přehledu otevři Upravit pro změnu nebo smazání. Datum lze přímo upravit v editoru.
- Oznámení otevře vybraný den. Odtud lze přejít na Vytvořit přání. Přání se nevytváří ani nerozesílá automaticky. Testovací kalendář nemá kontrolu členství. Platební část, backend a web zůstávají beze změny.
- Data jsou v místních předvolbách Androidu. Aplikace je neposílá na API a nečte kontakty. Uložení není synchronizované mezi zařízeními. Oznámení se mohou na telefonu zobrazit se jménem podle nastavení soukromí.
- Nativní modul doplňuje Expo plugin v plugins/calendar během prebuild. AlarmManager plánuje nejbližší dávku místních upozornění, po restartu a změně času plán přepočítá. Čas není garantovaný na minutu. Po vynuceném ukončení aplikaci znovu otevři. V Expo Go a na iOS je k dispozici jen prohlížení kalendáře.
- Pro rychlou zkoušku vyber dnešek a Vlastní událost. Klepni na Vlastní, vyplň název a nastav čas o pár minut později. Zvol Jen jednou, ulož a povol oznámení. Po klepnutí na oznámení zkontroluj datum a otevři Vytvořit přání.

## Podklady ke kalendáři

Jde o výběr běžných českých jmenin. Vydavatelé se liší v alternativních jménech. Pro kontrolu dat sloužily [Calendana](https://calendana.com/cs/jmeniny/) a [přehled českých jmenin](https://aroundprague.cz/cs/pruvodce/svatky-v-cesku-jmeniny-kalendar-jmen-podle-mesicu). Pohyblivé svátky se odvozují od gregoriánských Velikonoc. Pro připomínky viz [Android AlarmManager](https://developer.android.com/reference/android/app/AlarmManager).

## Použití

1. Vytvoř přání zdarma. Povol mikrofon nebo vyber zvukový soubor.
2. Zkontroluj si hlas. Klepni na přehrání u skladby a výběr potvrď klepnutím na její název.
3. Přidej volitelné věnování. Zobrazí se v odesílané zprávě. Kopie samotného odkazu věnování neobsahuje.
4. Klepnutím na Vytvořit přání za 0 Kč odešleš záznam na server. Vyčkej na výsledek a použij systémovou nabídku sdílení nebo kopírování odkazu. Příjemce může poslouchat v prohlížeči.
5. Odkaz vytvoř až před odesláním. Platnost 24 hodin začíná vytvořením odkazu. Vytvořené odkazy lze najít v Nastavení → Moje přání.

Provozní API se používá i v testovacím sestavení. Pro první zkoušku použij krátkou neosobní větu. Výchozí server lze při vývoji změnit proměnnou EXPO_PUBLIC_API_BASE bez koncového lomítka. Serverové klíče do mobilního klienta nepatří. Web pro příjemce a veřejné ukázky mají pevnou adresu melody4u.com. Pro test s odlišným backendem je proto potřeba použít odpovídající web pro příjemce.

## Místní ověření

Použij Node.js 22 nebo 24. V adresáři mobile spusť následující příkazy.

```sh
npm ci
npm run typecheck
npm test
npx expo export --platform all
```

Testy simulují nativní funkce, úložiště i server. Bez proměnné M4U_FIXTURE používají jeden ukázkový záznam. Pokud nastavíš M4U_FIXTURE na cestu k JSON odpovědi /api/library, první test načte daný soubor. Testy nevolají produkci. Samostatnou instalaci na iPhonu vyžaduje podepsaná aplikace.

## Testovací instalace pro Android

Pro Android 7.0 a novější na ARM64, ARMv7, x86 a x86-64. Název Melody4U 1.2 Test, ID com.melody4u.mobile.preview12. Samostatná instalace bez přenosu dat z 1.1.0. Testovací podpis je oddělený od distribuce přes obchod. K používání sestavené APK nepotřebuješ Expo Go ani kabel. Aplikace potřebuje internet pro přehrávání ukázek, načtení knihovny a tvorbu přání.

Pro nový místní build na Windows je součástí build-test.cmd. Spouštěj jej z čerstvě rozbalené kopie s JDK 17, Android SDK 35, Build Tools 35.0.0, NDK 27.1.12297006 a CMake 3.22.1. Používá standardní Gradle, profil M4U_PREVIEW=1 a testovací klíč Expo. Adresář android z předchozího projektu se automaticky nemaže. Pro vlastní distribuci je potřeba vlastní podpis. Při použití jiného testovacího klíče Android nepovolí přepsání dříve podepsané testovací instalace.

## Rozsah a omezení

- Opravené načtení knihovny, ukázky, náhledy, ošetření mikrofonu, sdílení a obsluha zámku.
- Aplikace používá existující upload, mix a sdílení Free. Když server vrátí obě délky a hudba je kratší než hlas, klient před sdílením zastaví postup. Samotné zpracování na serveru už v tu chvíli proběhlo.
- Vlastní přehrání příjemce běží po potvrzení na obrazovce pro příjemce. Odeslání odkazu přehrávání nespouští.
- Standard a VIP zůstávají v přípravě. Kód webu, Stripe a backend zůstaly beze změny. Koncový test fyzického telefonu a odeslání skutečné nahrávky nebyly provedeny.
