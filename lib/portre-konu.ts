// =====================================================================
// OZEL PORTRE: her fikir ayri bir Etsy ilani. Musteri tek foto gonderir, Kursat elde 4 cizim yapar.
// Cizimi GPT image ile KENDISI yapar; burada yalniz hazir cizim yazilari, ilan yazilari ve etiketler var.
// Her fikrin KENDI cercevesi ve rengi var. Kirmizi-beyaz cizgili cerceve + kirmizi kalp + sari yildiz
// baska bir saticinin tarzi, kullanilmaz.
// =====================================================================

export interface PortreKonu {
  id: string;
  tr: string; // panelde gorunen ad
  neden: string; // kime, ne zaman
  kapak: [string, string]; // kapaktaki iki satir
  espri: [string, string]; // videonun acilis cumlesi
  renk: string; // cerceve ve rozet rengi
  koyu: string; // yazi rengi
  cerceve: string; // cizimdeki cerceve (Ingilizce)
  sahneler: [string, string][]; // [Turkce ad, Ingilizce sahne]; {AD} isim
  baslik: string;
  giris: string; // aciklamanin ilk cumlesi
  hediye: string; // kime hediye
  etiketler: string[];
}

export const TEMEL = 'Redraw my photo as a funny, warm folk art portrait. Hand painted gouache look, slightly wobbly thick dark brown outlines, flat warm colors, round rosy cheeks, soft cream paper texture, a little naive and quirky, never photorealistic. Square picture.';
export const BENZE = 'Keep everyone recognizable: same face shape, nose, hair style, hair color and highlights, beard, glasses, tattoos, skin tone and age as in the photo, and the real eye color. Every face must look different. Do not make anyone look younger or thinner. Correct hands with five fingers.';
export const YASAK = 'No red and white striped border, no red hearts, no yellow stars, no logos, no brand names, no signature, no extra text.';

export const KONULAR: PortreKonu[] = [
  {
    id: 'cift', tr: 'Komik çift', neden: 'Sevgililer Günü. Hemen aç.', kapak: ['FUNNY COUPLE', 'PORTRAIT'], espri: ['STILL LIKE', 'EACH OTHER'], renk: '#e8799a', koyu: '#8f2f52',
    cerceve: 'a thick hand painted pink frame with big mustard yellow scallops',
    sahneler: [
      ['Tek tabak makarna', 'The couple sits squeezed together at a tiny table, sharing one giant plate of spaghetti, pulling the same noodle. Brush lettering at the top: "STUCK WITH YOU". Small lettering at the bottom: "{AD}".'],
      ['Aynı küvet', 'The couple sits fully dressed in one tiny bathtub full of bubbles, each with a rubber duck on the head, completely serious faces. Brush lettering at the top: "STILL LIKE YOU". Small lettering at the bottom: "{AD}".'],
      ['Yorgan kavgası', 'The couple in bed seen from above, one has stolen the whole patchwork blanket, the other holds one tiny corner. Brush lettering at the top: "BLANKET THIEF". Small lettering at the bottom: "{AD}".'],
      ['Motosiklette', 'The couple squeezed on one very small old scooter with far too much luggage, hair flying. Brush lettering at the top: "PARTNERS IN CRIME". Small lettering at the bottom: "{AD}".'],
    ],
    baslik: 'Custom Couple Portrait from Photo | Funny Valentines Gift for Him or Her | Digital',
    giris: 'Turn one photo of you two into a funny, hand painted style couple portrait that will make them laugh out loud.',
    hediye: 'Valentines Day, an anniversary, an engagement or a just because surprise',
    etiketler: ['couple portrait', 'custom portrait', 'portrait from photo', 'valentines gift him', 'valentines gift her', 'funny couple gift', 'couple caricature', 'anniversary gift', 'gift for husband', 'gift for girlfriend', 'quirky portrait', 'folk art portrait', 'digital portrait'],
  },
  {
    id: 'balik', tr: 'Balıkçı ve sardalya', neden: 'Koca ve babaya hediye.', kapak: ['FISHERMAN', 'PORTRAIT'], espri: ['TINY FISH', 'HUGE STORY'], renk: '#3f78b5', koyu: '#1f4677',
    cerceve: 'a thick hand painted cobalt blue wavy frame with tiny white foam dots, like an old sardine tin label',
    sahneler: [
      ['Küçücük sardalya', 'The person wears a yellow fisherman hat and a striped sweater, proudly holding up one tiny silver sardine by the tail as if it were a giant trophy. Small blue waves behind. Brush lettering at the top: "CAPTAIN {AD}". Small lettering at the bottom: "BIGGEST CATCH EVER".'],
      ['Sardalya konservesi', 'The person lies tucked inside an open sardine tin between four sardines, blanket pulled up to the chin, perfectly happy. Brush lettering at the top: "{AD}". Small lettering at the bottom: "GONE FISHING".'],
      ['Kedi balığı çalıyor', 'The person looks proudly at the viewer holding a fishing rod, while a sneaky cat behind steals the only fish from the bucket. Brush lettering at the top: "CAPTAIN {AD}". Small lettering at the bottom: "ONE FISH LEFT".'],
      ['Küçük kayık', 'The person sits in a boat that is far too small, a huge fish looking over the shoulder, the person has not noticed yet. Brush lettering at the top: "{AD}". Small lettering at the bottom: "NO FISH TODAY".'],
    ],
    baslik: 'Custom Fisherman Portrait from Photo | Funny Fishing Gift for Husband or Dad | Digital',
    giris: 'Turn one photo of your favorite fisherman into a funny portrait, proudly holding the smallest sardine in the sea.',
    hediye: 'a birthday, Fathers Day, retirement or the first day of fishing season',
    etiketler: ['fishing gift', 'fisherman portrait', 'custom portrait', 'portrait from photo', 'fishing gift for dad', 'gift for husband', 'funny fishing gift', 'sardine art', 'fisherman gift', 'fishing caricature', 'quirky portrait', 'retirement gift', 'digital portrait'],
  },
  {
    id: 'pati', tr: 'Patron kedi, köpek', neden: 'Yıl boyu, en çok aranan.', kapak: ['FUNNY PET', 'PORTRAIT'], espri: ['MEET THE', 'REAL BOSS'], renk: '#3b9a94', koyu: '#1c5f5b',
    cerceve: 'a thick hand painted teal frame with small cream bones and fish shapes',
    sahneler: [
      ['Patron', 'The pet from the photo sits behind a big office desk in a suit and tie like a very grumpy boss, paw on a pile of papers, a mug beside it. Brush lettering at the top: "BOSS {AD}". Small lettering at the bottom: "YOU ARE LATE".'],
      ['Kahvaltı gazetesi', 'The pet from the photo sits in an armchair in a bathrobe with a coffee cup and a newspaper, looking over small reading glasses. Brush lettering at the top: "{AD}". Small lettering at the bottom: "NOT A MORNING PERSON".'],
      ['Kral', 'The pet from the photo as a tiny king with a crooked crown on a throne of cushions, one shoe in the mouth, no regret. Brush lettering at the top: "KING {AD}". Small lettering at the bottom: "THIS IS MY HOUSE".'],
      ['Buzdolabı baskını', 'The pet from the photo caught at night in front of an open fridge with sausages around the neck, big guilty eyes. Brush lettering at the top: "{AD}". Small lettering at the bottom: "IT WAS NOT ME".'],
    ],
    baslik: 'Custom Pet Portrait from Photo | Funny Dog or Cat Portrait | Pet Lover Gift | Digital',
    giris: 'Turn one photo of your dog, cat or any pet into a funny portrait of who really runs the house.',
    hediye: 'a dog dad, a cat mom, a gotcha day or a birthday',
    etiketler: ['custom pet portrait', 'funny pet portrait', 'custom dog portrait', 'custom cat portrait', 'pet portrait digital', 'pet lover gift', 'dog dad gift', 'cat mom gift', 'quirky pet portrait', 'dog portrait photo', 'pet caricature', 'folk art pet', 'digital pet portrait'],
  },
  {
    id: 'golf', tr: 'Golfçü', neden: 'Koca ve babaya hediye, çok aranıyor.', kapak: ['FUNNY GOLFER', 'PORTRAIT'], espri: ['STILL LOOKING', 'FOR HIS BALL'], renk: '#5d9a5b', koyu: '#2f5e32',
    cerceve: 'a thick hand painted green frame with a cream argyle diamond pattern',
    sahneler: [
      ['Kum çukuru', 'The person stands waist deep in a giant sand bunker holding a golf club, still completely confident, a small crab beside. Brush lettering at the top: "{AD}". Small lettering at the bottom: "ALMOST A PRO".'],
      ['Top nerede', 'The person looks into the distance with a hand over the eyes, while the golf ball sits on top of the cap. Brush lettering at the top: "{AD}". Small lettering at the bottom: "WHERE IS MY BALL".'],
      ['Ördek arabada', 'The person drives a tiny golf cart full of ducks that have taken all the seats. Brush lettering at the top: "{AD}". Small lettering at the bottom: "18 HOLES, 40 EXCUSES".'],
      ['Kupa', 'The person proudly lifts a trophy that is much smaller than a hand, dressed in loud checked golf trousers. Brush lettering at the top: "CHAMPION {AD}". Small lettering at the bottom: "LAST PLACE WINNER".'],
    ],
    baslik: 'Custom Golfer Portrait from Photo | Funny Golf Gift for Husband or Dad | Digital',
    giris: 'Turn one photo of your favorite golfer into a funny portrait that is far more honest than the score card.',
    hediye: 'a birthday, Fathers Day, retirement or the end of the golf season',
    etiketler: ['golf gift', 'golf gift for men', 'funny golf gift', 'golfer portrait', 'custom portrait', 'portrait from photo', 'golf gift for dad', 'gift for husband', 'golf caricature', 'retirement gift', 'golf wall art', 'quirky portrait', 'digital portrait'],
  },
  {
    id: 'baba', tr: 'Koltuğun kralı baba', neden: 'Babalar Günü ve doğum günü.', kapak: ['FUNNY DAD', 'PORTRAIT'], espri: ['KING OF', 'THE COUCH'], renk: '#d98b3a', koyu: '#8a4a12',
    cerceve: 'a thick hand painted burnt orange frame with a brown plaid pattern',
    sahneler: [
      ['Uyumuyordum', 'The person fast asleep on a big armchair wearing a crown, TV remote held like a royal scepter, a snack bowl on the belly. Brush lettering at the top: "KING {AD}". Small lettering at the bottom: "I WAS NOT SLEEPING".'],
      ['Termostat bekçisi', 'The person stands guard in front of a house thermostat with a wooden spoon like a brave knight, pan as a shield. Brush lettering at the top: "SIR {AD}". Small lettering at the bottom: "DO NOT TOUCH IT".'],
      ['Her şeyi tamir eder', 'The person proudly shows a chair repaired with far too much tape, one leg still wrong, a tool belt full of bananas. Brush lettering at the top: "{AD}". Small lettering at the bottom: "I CAN FIX THAT".'],
      ['Şaka ustası', 'The person on a tiny stage with a microphone, the whole audience is unimpressed cats. Brush lettering at the top: "{AD}". Small lettering at the bottom: "DAD JOKES DAILY".'],
    ],
    baslik: 'Custom Dad Portrait from Photo | Funny Gift for Dad or Grandpa | Birthday Gift | Digital',
    giris: 'Turn one photo of Dad into a funny portrait of the undefeated king of the couch.',
    hediye: 'Fathers Day, a birthday, Christmas or a brand new grandpa',
    etiketler: ['gift for dad', 'funny dad gift', 'custom dad portrait', 'fathers day gift', 'custom portrait', 'portrait from photo', 'dad birthday gift', 'gift for grandpa', 'dad caricature', 'gift from daughter', 'gift from son', 'quirky portrait', 'digital portrait'],
  },
  {
    id: 'mangal', tr: 'Mangal ustası', neden: 'Yaz ve Babalar Günü.', kapak: ['GRILL MASTER', 'PORTRAIT'], espri: ['BOSS OF', 'THE GRILL'], renk: '#e0a92e', koyu: '#8a5a06',
    cerceve: 'a thick hand painted mustard yellow frame with a small cream checker pattern',
    sahneler: [
      ['Tek sosis', 'The person in a striped apron proudly holds one single sausage on a long fork like an Olympic torch, smoke curling behind. Brush lettering at the top: "GRILL BOSS {AD}". Small lettering at the bottom: "ALMOST READY".'],
      ['Yardımcı köpek', 'The person grills very seriously while a small dog in a chef hat holds the plate and steals a burger. Brush lettering at the top: "CHEF {AD}". Small lettering at the bottom: "TRUST ME".'],
      ['Duman içinde', 'Only the proud face and the raised spatula of the person come out of a big cloud of smoke, neighbours peek over the fence. Brush lettering at the top: "{AD}". Small lettering at the bottom: "LOW AND SLOW".'],
      ['Yağmurda mangal', 'The person calmly grills in heavy rain under a tiny umbrella tied to the head. Brush lettering at the top: "{AD}". Small lettering at the bottom: "PERFECT WEATHER".'],
    ],
    baslik: 'Custom Grill Master Portrait from Photo | Funny BBQ Gift for Dad or Husband | Digital',
    giris: 'Turn one photo of your grill master into a funny portrait, guarding the last sausage with pride.',
    hediye: 'Fathers Day, a birthday, a housewarming or the first barbecue of summer',
    etiketler: ['grill gift', 'bbq gift for men', 'grilling gift', 'grill master gift', 'custom portrait', 'portrait from photo', 'gift for dad', 'gift for husband', 'funny bbq gift', 'fathers day gift', 'quirky portrait', 'kitchen wall art', 'digital portrait'],
  },
  {
    id: 'aile', tr: 'Aile: tatlı kaos', neden: 'Anneler Günü ve yeni yıl.', kapak: ['FUNNY FAMILY', 'PORTRAIT'], espri: ['YOUR SWEET', 'LITTLE CHAOS'], renk: '#7d8f3f', koyu: '#46541a',
    cerceve: 'a thick hand painted olive green frame with little painted leaves and lemons',
    sahneler: [
      ['Küçücük araba', 'The whole family squeezed into one tiny vintage car with suitcases and a plant on the roof, everybody looks at the viewer. Brush lettering at the top: "{AD}". Small lettering at the bottom: "ARE WE THERE YET".'],
      ['Aile fotoğrafı', 'The family poses stiffly for an old fashioned portrait in matching funny knitted sweaters, a houseplant in the middle like a family member. Brush lettering at the top: "{AD}". Small lettering at the bottom: "WE ARE NORMAL".'],
      ['Pazar kahvaltısı', 'The family around a crowded breakfast table, pancakes flying, everyone reaching for the last one. Brush lettering at the top: "{AD}". Small lettering at the bottom: "THE LAST PANCAKE".'],
      ['Kanepede', 'The family piled on one small couch under one blanket with popcorn everywhere. Brush lettering at the top: "{AD}". Small lettering at the bottom: "TEAM CHAOS".'],
    ],
    baslik: 'Custom Family Portrait from Photo | Funny Cartoon Family Illustration | Mom Gift | Digital',
    giris: 'Turn one family photo into a funny, warm portrait of your own sweet chaos.',
    hediye: 'Mothers Day, a new home, Christmas or grandparents',
    etiketler: ['family portrait', 'custom portrait', 'portrait from photo', 'cartoon family', 'funny family gift', 'mothers day gift', 'family caricature', 'family illustration', 'gift for mom', 'new home gift', 'folk art family', 'quirky portrait', 'digital portrait'],
  },
  {
    id: 'kedi', tr: 'Kedisi için çalışan kadın', neden: 'Dükkânın kedi müşterisine.', kapak: ['CAT MOM', 'PORTRAIT'], espri: ['SHE WORKS', 'FOR THE CAT'], renk: '#9a7cc0', koyu: '#563a80',
    cerceve: 'a thick hand painted lilac frame with little balls of yarn and cream paw prints',
    sahneler: [
      ['Kedi patron', 'The person kneels and serves a fish on a silver tray to the cat, who sits on a velvet throne. Brush lettering at the top: "{AD}". Small lettering at the bottom: "I WORK FOR THE CAT".'],
      ['Kıpırdayamam', 'The person sits frozen on the couch with a cat asleep on the lap, a phone and a coffee just out of reach. Brush lettering at the top: "{AD}". Small lettering at the bottom: "I CAN NOT MOVE".'],
      ['Yatakta yer yok', 'The cat sleeps stretched across the whole bed, the person is squeezed on the very edge. Brush lettering at the top: "{AD}". Small lettering at the bottom: "THE CAT WAS FIRST".'],
      ['Aynı surat', 'The person and the cat side by side in matching sweaters with exactly the same serious expression. Brush lettering at the top: "{AD}". Small lettering at the bottom: "TWINS".'],
    ],
    baslik: 'Custom Cat Mom Portrait from Photo | Funny Cat Lover Gift | You and Your Cat | Digital',
    giris: 'Turn one photo of you and your cat into a funny portrait that shows who is really in charge.',
    hediye: 'a cat mom, a cat dad, a best friend or yourself',
    etiketler: ['cat mom gift', 'cat lover gift', 'custom cat portrait', 'cat portrait photo', 'custom portrait', 'portrait from photo', 'funny cat gift', 'cat lady gift', 'cat dad gift', 'cat owner portrait', 'quirky portrait', 'folk art cat', 'digital portrait'],
  },
];
export const konuBul = (id: string): PortreKonu => { const k = KONULAR.find((x) => x.id === id); if (!k) throw new Error('Fikir yok: ' + id); return k; };

/** GPT image'a yapistirilacak tam yazi. */
export function cizimYazisi(k: PortreKonu, n: number, ad: string): string {
  const a = (ad || '').replace(/["\n]/g, '').trim();
  let s = k.sahneler[n][1];
  // Isim verilmediyse isimli yazi hic cizilmez
  s = a ? s.replace(/\{AD\}/g, a.toUpperCase()) : s.replace(/ (?:Brush|Small) lettering at the (?:top|bottom): "\{AD\}"\./g, '').replace(/\s*\{AD\}/g, '');
  return [TEMEL, s, 'Around the whole picture: ' + k.cerceve + '.', BENZE, YASAK].join('\n\n');
}

export const LISTE_FIYAT = 24.29; // dukkanda %30 indirim var: musteri 17 dolar gorur
export const ADET = 4;

export function aciklama(k: PortreKonu): string {
  return [
    k.giris + ' Made from your photo, ready in 24 hours, sent as print ready digital files.',
    'WHAT YOU GET\n* ' + ADET + ' different funny drawings made from your one photo\n* High resolution JPG files, 4000 x 4000 pixels, 300 DPI\n* Prints beautifully up to 13 x 13 inches (33 x 33 cm)\n* A name or a few words on the portrait if you like',
    'HOW IT WORKS\n1. Upload one clear photo before you add the item to your cart.\n2. Write the name for the portrait and anything I should know.\n3. I make your drawings and send them within 24 hours.\n4. Etsy emails you when your files are ready to download. Print at home, online or at a local print shop.',
    'NOT QUITE RIGHT?\nI want you to smile when you open it. Tell me within 7 days what you would like to change and I will redraw it for free.',
    'WHICH PHOTO WORKS BEST\n* Faces are clear, close and in good light\n* No sunglasses, no heavy filters\n* One photo with everyone in it',
    'YOUR PHOTO STAYS PRIVATE\nI use your photo only to make your portrait. I never post it, never show it in my shop and never use it for anything else. When you are happy with your drawings, I delete my copies.',
    'A PERFECT GIFT FOR\n' + k.hediye[0].toUpperCase() + k.hediye.slice(1) + '.',
    'PLEASE NOTE\n* This is a digital item. Nothing is shipped and the frame is not included.\n* I create these portraits with AI drawing tools. I write the idea, guide every picture, choose the best ones and check them myself.\n* It is a playful folk art portrait, not a realistic copy of the photo.\n* Colors can look a little different on your screen and printer.\n* For personal use and gifts.',
  ].join('\n\n');
}

/** Siparis ekranindaki kutular. Foto zorunlu: fotosuz siparis gelmez. Etsy siniri: soru 45, not 120 harf. */
export const SORULAR = [
  { question_type: 'unlabeled_upload', question_text: 'Your photo', instructions: 'One clear photo with everyone in it. It stays private and my copies are deleted when you are happy.', required: true, max_allowed_files: 1 },
  { question_type: 'text_input', question_text: 'Name or words on the portrait', instructions: 'For example: Joe. Leave it empty if you want no name.', required: false, max_allowed_characters: 60 },
  { question_type: 'text_input', question_text: 'Anything I should know', instructions: 'Eye color, a tattoo, a hobby, a funny habit. Small details make it better.', required: false, max_allowed_characters: 500 },
];

/** Musteriye yazilacak hazir mesajlar. */
export const MESAJLAR: [string, string][] = [
  ['Sipariş gelince', 'Hi! Thank you so much for your order. I have your photo and I am starting on your portraits now. You will have them within 24 hours. I can not wait to show you!'],
  ['Çizimler hazır', 'Your portraits are ready! You can download them from your Etsy purchases page. I hope they make you laugh. If you would like anything changed, just tell me what and I will redraw it for free. When you are happy, I delete my copies of your photo.'],
  ['Fotoğraf uygun değilse', 'Hi! Thank you for your order. The photo is a little dark or small for a good likeness. Could you send me another one where the face is clear and close? I will start as soon as I have it.'],
  ['Beğenmezse', 'Thank you for telling me, I really want you to love it. Is it the face, the hair, or the scene that feels wrong? I will redraw it for you right away, free of course.'],
];
