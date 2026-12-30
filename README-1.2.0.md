# Melody4U 1.2.0 — redesign podle prototypu

Nová Android testovací aplikace vychází z funkční verze 1.1.0 a z prezentace Melody4U_Prototyp.pptx. Obrazovky jsou skutečné React Native komponenty, nikoli obrázky s hotspoty. Produkční API, Stripe a web nejsou měněny. Nativní plánovač je zachován; nové schéma je doplněno pro otevření připomínek ze samostatné testovací instalace.

- Domů: skutečný dnešní svátek nebo vlastní událost, nadcházející připomínky, ukázky, dolní navigace.
- Kalendář: jmeniny, svátky, vlastní události, editace data/času, opakování a Android upozornění.
- Tvorba: lze začít hlasem i hudbou, vyhledávat, poslouchat a ukládat oblíbené, přidat věnování, vytvořit skutečné Free přání a sdílet odkaz nebo QR.
- Nastavení: lokální profil bez účtu, jeden rozpracovaný koncept (ukládá se výslovně), historie odkazů, oblíbené, informace o oznámeních a tarify.
- Koncept, historie a oblíbené se ukládají jen do telefonu. Historie odkazů odhaduje expiraci podle 24 hodin od vytvoření; server je stále autorita.
- Skutečné přihlášení/synchronizace, Standard/VIP, volba hlasitosti serverového mixu a plná taxonomie hudby nejsou v této verzi implementovány. Náhled kontroluje hlas a skladbu; smíchaný zvuk vzniká až na serveru. Ukázkové osoby a skladby z prezentace nejsou vkládány jako skutečná data.
- Samostatný testovací identifikátor com.melody4u.mobile.preview12 umožňuje souběh s původní 1.1.0; připomínky a data se mezi instalacemi automaticky nekopírují. Produkční identifikátor neměníme.

## Ověření a sestavení
V adresáři mobile: npm ci, npm run typecheck, npm test. Pro Android: build-test.cmd (Windows, JDK 17, Android SDK 35, NDK 27.1.12297006); případně workflow Android preview 1.2.0 v GitHub Actions. ARM64, Android 7.0+. APK se nesmí považovat za ověřenou na fyzickém telefonu, dokud ji uživatel nevyzkouší.
