// =====================================================================
// KADIN DENEMESI: dort tarzdan 8 hazir tarif. Yalniz ornek gormek icin, taslaga gitmez, yapay zekaya yazi yazdirmaz.
// Saf dosya: veritabani ya da anahtar kullanmaz, panel de ayni listeyi gosterir.
// Elle arastirma, 1 Ocak 2027 (ayda arama / ilan): praying clipart 8.100 / 5.464 (ocakta 12.100),
//   woman clipart 8.100 / 80.649 (martta 12.100), faith clipart 1.300 / 25.619, woman face clipart 390 / 2.830.
// =====================================================================
export interface KadinTarzi { id: string; tr: string; resimler: { tr: string; en: string }[] }

const SULU = 'Loose expressive watercolor illustration with fine black ink linework, wet pigment blooms, soft splashes and drips, crisp detail in the face. ';
const SON = ' Natural adult proportions, calm beautiful believable face, symmetrical eyes. Exactly one woman, isolated on a plain pure white background, wide empty margins, nothing cropped, no text, no letters, no signature, no frame, no watermark.';
const EL = ' Simple natural hands, palms flat against each other, fingers straight and close together, five fingers on each hand.';

export const KADINLAR: KadinTarzi[] = [
  {
    id: 'dua', tr: 'Dua eden kadın', resimler: [
      { tr: 'Çiçek saçlı, profilden', en: SULU + 'A grown Black woman in her thirties in side profile, eyes gently closed, peaceful face, hands pressed together in prayer in front of her chin, big round afro hair filled with coral, yellow and violet flowers and two small butterflies, gold hoop earring, mustard yellow dress, half figure from the waist up.' + EL + SON },
      { tr: 'Gümüş saçlı nine', en: SULU + 'An elderly woman of about seventy with silver hair in a loose bun, soft wrinkles and a quiet smile, eyes closed, hands pressed together in prayer at her chest, lavender knitted shawl over a cream blouse, small blue and white wildflowers around her shoulders, half figure from the waist up.' + EL + SON },
      { tr: 'Diz çökmüş, kır çiçekleri', en: SULU + 'A grown woman kneeling in side view, full figure, long wavy auburn hair, head bowed, eyes closed, hands pressed together in prayer, long flowing white and sage green dress, meadow flowers in pink, blue and yellow growing around her knees.' + EL + SON },
    ],
  },
  {
    id: 'yuz', tr: 'Çiçekli yüz', resimler: [
      { tr: 'Mor ve mercan', en: SULU + 'Abstract portrait of a beautiful grown woman, face in three quarter view, clear eyes looking at the viewer, full soft lips, thin sketchy ink lines flowing out into unfinished hair, large abstract flowers in violet, coral and peach painted over one side of her face and hair.' + SON },
      { tr: 'Yarısı çiçek', en: SULU + 'Portrait of a beautiful grown woman seen from the front, one half of her face is finely drawn with one open eye, the other half dissolves into big teal, turquoise and orange poppies and leaves, short dark hair fading into paint splashes.' + SON },
    ],
  },
  {
    id: 'cizgi', tr: 'İnce çizgi', resimler: [
      { tr: 'Siyah çizgi, pembe leke', en: 'Delicate minimalist hand drawn line art, thin confident black ink lines on white. Side profile of a grown woman with a closed eye and long lashes, elegant neck, her hair made of line drawn peonies, leaves and buds, one single soft blush pink watercolor stain behind the flowers.' + SON },
    ],
  },
  {
    id: 'sik', tr: 'Şık ve buketli', resimler: [
      { tr: 'Kucağında dev buket', en: SULU + 'Joyful grown woman with curly brown hair walking, full figure from head to shoes, hugging one huge bouquet of pink peonies and tulips with both arms, knee length dusty rose dress, small heels, a few petals falling.' + SON },
      { tr: 'Şapka ve gözlük', en: SULU + 'Stylish grown woman, head and shoulders, wide brim black hat, large round dark sunglasses, glossy red lips, black turtleneck, one gold earring, chin slightly up, blush pink and gold paint splashes behind her.' + SON },
    ],
  },
];
export const KADIN_RESIM = KADINLAR.flatMap((t) => t.resimler.map((r) => ({ tr: t.tr + ': ' + r.tr, en: r.en })));
