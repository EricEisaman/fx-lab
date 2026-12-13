# Living Volcano: raport przekazania (2026-12-10)

Dla agenta, który przejmuje lab `volcano` w FX Lab.

## Stan

- Repo: `/Users/gtanczyk/src/fx-lab`, gałąź `main`. Live: https://ericeisaman.github.io/fx-lab/volcano/
- Kod: `docs/effects/volcano/index.js` (logika, symulacja, oś czasu), `shaders.js` (`SIM_FS`, `SCENE_FS`, `FINAL_FS`), `README.md` (opis technik).
- Strona: `docs/volcano/index.html`. Wpis w `docs/src/catalog.js` (id `volcano`, 8 kroków), loader i hint w `docs/src/app.js`, ikona w `docs/src/icons.js`, miniatura `docs/thumbs/volcano.jpg`.
- Cache-bustery: `app.js?v=100`, `catalog.js?v=48`, `icons.js?v=3`, `effects/volcano/index.js?v=4`, `shaders.js?v=4`. Przy zmianie podbij wszędzie, gdzie występują (`docs/index.html`, `docs/volcano/index.html`, `docs/citadel/index.html`, import w `app.js`, import shaderów w `index.js`).
- Research i plan: https://claude.ai/artifact/95xDVFqCwmRdSp7JjJHpLe

## Brief

Inspiracja: scena kucia w The Rings of Power S3E7 „Orodruin”. Bohaterem jest żywy wulkan i lawa, postać jest drugorzędna. Tylko inspiracja: własny zakapturzony kowal, bez korony, nazw i wyglądu 1:1.

Uwagi Grzegorza po etapie 3: jaskinia była o wiele za mała, mają być wyraźne fale na magmie po uderzeniach i „mega chlupanie do góry”. Skala została przeliczona na metry (jaskinia ok. 110 m, wyspa 6 m, kowal 2 m).

## Jak to działa

Lab renderuje na płótnie hosta, jak lab `fog`: pełnoekranowy raymarching SDF plus analityczna płaszczyzna lawy do celu HDR (alfa = odległość), potem kompozyt (haze, bloom z mipów, ACES). Bez tekstur i siatek.

Kroki to narastające warstwy (`stage` 0..7): scroll 1996, flow mapa, temperatura ze skorupą, lawa jako światło, atmosfera, symulacja fal 256², lawospady z gejzerami, kucie. Split porównuje krok z poprzednim.

- Symulacja: ping-pong RGBA16F, r = wysokość fali, g = prędkość, b = ciepło, domena 140×140 m. Skała (ten sam SDF co w scenie) odbija fale.
- Lawospady i gejzery: bez geometrii, cieniowane w punkcie największego zbliżenia promienia do pionowej osi.
- Uderzenie młota (`hammerBlow`): pierścień fali wokół wyspy, korona 5 rozbrysków, nowy mod cymatyczny na skorupie i na kowadle, krótki błysk.
- Oś czasu kroku 8: 47 s, akty na 0, 6, 14, 24, 38 s, uderzenia w `BLOWS`.
- Klawisze: H młot, G gejzery, F lawospady, L poziom lustra, T widok temperatury, klik = uderzenie w jezioro.
- Konsola: `window.FXLAB.volcano` (`setForgeTime(t)` przeskakuje oś czasu i odtwarza stan).

## Czego nie sprawdzono

Całość była testowana tylko w headless Chromium na renderze programowym (SwiftShader), w zwolnionym tempie i na pojedynczych kadrach. Nie sprawdzono: 60 FPS na prawdziwym GPU, płynnego przebiegu osi czasu, prędkości i tłumienia fal w czasie rzeczywistym, urządzeń mobilnych.

## Co zostało

1. Rozbryzgi to szum z progiem, z bliska wyglądają jak płomień. Potrzebne prawdziwe cząsteczki balistyczne (kroplista korona jak w serialu).
2. Wzór Chladniego na kowadle jest z domyślnej kamery prawie niewidoczny. Przydałoby się zbliżenie kamery w akcie IV.
3. Fale są widoczne jako łuki, ale subtelne. Do rozważenia prawdziwa geometria powierzchni zamiast paralaksy.
4. Sylwetka kowala jest umowna (stożek, kula, kapsuła).
5. Etap 5 z planu: dźwięk, `og-volcano.png` (strona używa teraz `og.png`), liczniki efektów w README i meta opisach.
6. Ukośne smugi na skale wyspy biorą się z szumu w SDF (`n1`, `n2` w `sdIsland`).

## Pętla testowa bez GPU

Skopiuj `docs/src`, `docs/effects/volcano`, `docs/volcano`, `docs/style.css`, `docs/ask`, `effects/styles/presets.js`, `effects/music/presets.js` do katalogu roboczego, uruchom `python3 -m http.server`, otwórz w Playwright z `--use-angle=swiftshader`: `/volcano/?hud=0&maxPixels=230000&step=K&split=1`.
