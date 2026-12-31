# Melody4U 1.2.1 pro Android

Testovací aktualizace pro instalaci přes verzi 1.2.0. Aplikace se v telefonu jmenuje **Melody4U 1.2 Test** a má kód verze 5. Data z oddělené verze 1.1.0 se nepřenášejí. Před instalací aktualizace nemaž aplikaci ani její data.

## Co se změnilo

- Pokud už vybraný čas upozornění uplynul, editor nabídne čas v den oslavy. Datum události a čas upozornění počítá samostatně.
- Při společných jmeninách se do přání přenese vybrané jméno. Výběr lze změnit i přímo v kartě dne.
- Na úvodní obrazovce najdeš všechny dnešní uložené události. U každé můžeš rovnou vytvořit přání.
- Nová připomínka začíná výběrem příležitosti. Při zadání jména v editoru svátku lze vybrat odpovídající datum.
- Pokud začneš hudbou, uvidíš vybranou skladbu a po přidání hlasu můžeš přejít na náhled. Obě stopy lze zkontrolovat zvlášť. Mix vzniká až po potvrzení na serveru.
- Další přání vymaže předchozího příjemce a rozpracovaný výběr na obrazovce tvorby.
- Sestavení zahrnuje čtyři architektury. Kontrola APK zachytí chybějící knihovny Expo a React Native Screens.

## Sestavení a kontrola

[Postup pro Android](mobile/README.md) · [Prototyp](Melody4U_Prototyp.pptx) · [Historie verze 1.2.0](README-1.2.0.md)

V adresáři `mobile` spusť na Windows `build-test.cmd`. Testy lze spustit samostatně pomocí `npm ci`, `npm run typecheck` a `npm test`. Obsah sestaveného balíčku ověříš příkazem `node verify-apk.cjs Melody4U-Test.apk`. Skript kontroluje přítomnost nativních knihoven. Podpis a běh na zařízení se ověřují samostatně.

Větev zachovává archivní soubory v adresáři `downloads` i starší workflow. APK 1.1.0 v archivu patří k původní verzi.
