# Melody4U 1.3.0 pro Android

Testovací aktualizace pro 1.2.0 a 1.2.1 se stejným ID a kódem verze 6. Instaluj přes stávající testovací aplikaci, aby v zařízení zůstaly události a oblíbené skladby.

## První použití

1. Připoj se k neměřené Wi-Fi. Otevři Vytvořit → Nejdřív vybrat hudbu. Katalog 87 titulů je součástí APK. Přehráním jednotlivé skladby ji uložíš. Pro celou knihovnu zvol Stáhnout vše přes Wi-Fi a zapnout aktualizace. Nech aplikaci otevřenou, dokud počítadlo neukáže všechny skladby. Stahování může zabrat stovky MB.
2. V režimu Letadlo vyber Jen offline, vyber skladbu a nahraj hlas. V náhledu nastav hudbu pod hlasem na 15, 30 nebo 50 % a začátek hlasu na 0, 3 nebo 5 sekund. Smíchat a poslechnout vytvoří v telefonu stereo MP3. Pokud se vzkaz nevejde, aplikace nabídne změnu skladby nebo času.
3. Pro sdílení se připoj k internetu. Vytvořit přání za 0 Kč odešle hotovou MP3. Věnování je součástí zprávy. Odkaz můžeš sdílet, kopírovat nebo zobrazit jako QR.
4. [Nové mobilní API](https://github.com/littleleg198602/melody4u-api/tree/release/1.3.0) podporuje 24 hodin od prvního spuštění přehrávání přes odkaz. Příjemce má na první spuštění 7 dnů. Starší server může nabídnout odkaz na 24 hodin od vytvoření po zvláštním potvrzení. Lokální náhled nic nespouští.

## Technické poznámky

- Aktivovaná synchronizace kontroluje katalog při otevření a návratu do aplikace po 15 minutách. Ruční kontrola je dostupná kdykoli. S novým API využívá revision a velikost souboru. Staré API rozpozná nové názvy, výměnu obsahu pod stejným klíčem nemusí odhalit.
- Zdrojové MP3 se při sestavení nestahují. Skladby jsou v privátním úložišti aplikace. Odinstalování nebo vymazání dat odstraní místní data včetně hudby.
- Nativní mixér vyžaduje sestavení pro Android. Zpracovává zvuk po blocích pomocí MediaCodec a LAME 3.100. Podporuje mono a stereo, PCM 16 bitů, do 20 minut. Expo Go a iOS tento mixér neobsahují.
- [Sestavení a kontrola](mobile/README.md) · [Předchozí stav](README-1.2.1.md) · [Prototyp](Melody4U_Prototyp.pptx). Ve složce downloads jsou archivní verze.
