const steps = [
  ["SIN", "Sine", "Sinusoida", "One travelling wave", "Jedna fala",
    "Watch the buoy rise and fall as the crest moves past it. Split the view to see the flat reference surface.",
    "Grzbiet mija boję, a ona unosi się i opada. Włącz podział ekranu, żeby porównać falę z płaską taflą."],
  ["Σ", "Cross seas", "Interferencja", "Where swells meet", "Kiedy fale się spotykają",
    "Three wave trains cross at different angles. A high peak briefly forms where their crests meet.",
    "Trzy układy fal przecinają się pod różnymi kątami. Tam, gdzie spotykają się grzbiety, na chwilę wyrasta wyższa fala."],
  ["XYZ", "Gerstner", "Gerstner", "The buoy traces a loop", "Boja zatacza pętlę",
    "Water now moves sideways too. Follow the lamp against the horizon and look for the narrower peaks and wider troughs.",
    "Woda porusza się też w poziomie. Śledź lampę na tle horyzontu. Fale Gerstnera mają węższe grzbiety i szersze doliny."],
  ["FFT", "Tessendorf", "Tessendorf", "A spectrum of swells", "Widmo fal",
    "An inverse FFT combines waves travelling in many directions. Longer waves run ahead of shorter ones. Lower the camera to see them overtake.",
    "Odwrotna FFT składa fale biegnące w różnych kierunkach. Opuść kamerę nad wodę i zobacz, jak dłuższe fale wyprzedzają krótsze."],
  ["F₀", "Sun glitter", "Refleksy", "A path of sunlight", "Ścieżka światła",
    "Small ripples split the sun into glints. Look down to see the deep blue water, then lower the camera until it mirrors the sky.",
    "Drobne zmarszczki rozbijają odbicie słońca na błyski. Spójrz z góry w granatową wodę, a potem obniż kamerę, aż zobaczysz w niej niebo."],
  ["J", "Whitecaps", "Piana", "Where the surface bunches up", "Ślad po grzbiecie",
    "The horizontal Jacobian measures how tightly the water gathers. Whitecaps form in compressed patches and linger as the wave rolls on.",
    "Wyznacznik jakobianu mówi, jak mocno ściska się powierzchnia. Tam powstaje piana. Zobacz, jak długo utrzymuje się po przejściu fali."],
  ["3D", "Breakers", "Załamanie", "The crest pitches forward", "Grzbiet się załamuje",
    "Look for the hollow beneath the lip. The crest pitches forward, falls and throws spray into the air. Click to send a larger breaker.",
    "Spójrz pod grzbiet. Fala zawija się, opada i wyrzuca wodę w powietrze. Kliknij, żeby wywołać większą falę."],
  ["FX", "Storm", "Sztorm", "Open ocean in a squall", "Sztorm na otwartym oceanie",
    "Choose Waterline and click Rogue wave. Watch the crest curl beside the buoy, then look for water running down the glass.",
    "Wybierz „Linia wody” i kliknij „Wielka fala”. Zobacz, jak grzbiet zawija się przy boi, a woda zalewa obiektyw i spływa po szkle."],
];

export const oceanLesson = {
  id: "ocean", sourcePath: "docs/effects/ocean", category: "fluids",
  categoryEn: "Volumetrics & Fluids", categoryPl: "Wolumeny i płyny",
  accent: "#48d9ec", defaultStep: 7, defaultSplit: false,
  en: "Evolution of Ocean", pl: "Ewolucja oceanu", shortEn: "Ocean", shortPl: "Ocean",
  summaryEn: "From a sine wave to a storm at sea. Gerstner waves, a Tessendorf FFT, foam and spray.",
  summaryPl: "Od sinusoidy do sztormu. Fale Gerstnera, FFT Tessendorfa, piana i bryzgi wody.",
  tags: ["Gerstner", "Tessendorf", "128² FFT", "Spray"],
  videoUrl: "https://www.youtube.com/@gamedev_pl", videoLabelKey: "channelLink",
  steps: steps.map(([era, tabEn, tabPl, en, pl, noteEn, notePl], i) => {
    const left = i === 7 ? 0 : i - 1;
    return {
      id: "OC" + (i + 1), era, tabEn, tabPl, en, pl, noteEn, notePl,
      // Leave the hollow under the first crest visible above the action row.
      autoCollapseCard: i >= 6,
      stage: i, compareLeft: left, compareRight: i,
      leftTagEn: steps[left]?.[1] ?? "Flat", leftTagPl: steps[left]?.[2] ?? "Tafla",
      rightTagEn: tabEn, rightTagPl: tabPl,
      action: i >= 6 ? { id: "rogue", en: "Rogue wave", pl: "Wielka fala" } : null,
    };
  }),
};
