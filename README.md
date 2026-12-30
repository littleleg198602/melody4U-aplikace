# Melody4U 1.2.0 – testovací redesign

[Nový design, funkce, sestavení a omezení](README-1.2.0.md) · [Android build v Actions](https://github.com/littleleg198602/melody4U-aplikace/actions/workflows/android-preview-1.2.yml)

Níže je archiv předchozí verze 1.1.0; její odkaz nestahuje novou verzi.

# Melody4U 1.1.0 pro Android

Testovací sestavení s českým kalendářem, vlastními událostmi a místními připomínkami. Vytvoření hudebního přání používá provozní službu Melody4U.

[Stáhnout APK z Melody4U](https://melody4u.com/android/Melody4U-Test-1.1.0.apk) · [Stránka s QR kódem](https://melody4u.com/android/) · [Zdrojové soubory a postup sestavení](mobile/README.md)

## Ověření souboru

| Položka | Hodnota |
| --- | --- |
| Název souboru | Melody4U-Test-1.1.0.apk |
| Verze | 1.1.0, kód 3 |
| Identifikátor | com.melody4u.mobile.preview |
| Kompatibilita | Android 7.0 a novější, ARM64 |
| Velikost | 26 349 974 bajtů |
| Podpis | Testovací |
| SHA-256 | `489d0952e3787406cc6851c302f7898b3c12ed7ee78f7cd21e7917d33ae391d5` |

Ve Windows lze otisk po stažení ověřit v PowerShellu.

```powershell
Get-FileHash .\Melody4U-Test-1.1.0.apk -Algorithm SHA256
```

## Kontroly zdrojového kódu

V adresáři `mobile` spusť na počítači s Node.js 22 nebo 24 následující příkazy.

```sh
npm ci
npm run typecheck
npm test
```

Testy simulují server i nativní funkce telefonu. Pro ověření připomínek v systému Android je potřeba nainstalovaná aplikace a povolení oznámení.
