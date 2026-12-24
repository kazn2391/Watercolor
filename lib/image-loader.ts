// Etsy resimleri Vercel uzerinden DEGIL, dogrudan Etsy'nin hazir boylarindan gelir.
// Sebep: Vercel ucretsiz planda aylik resim donusturme kotasi var. ~1900 urun bu
// kotayi doldurunca sitedeki resimler kiriliyordu. Bu yolda kota yok.
const BOY = /\/il_(?:\d+x(?:\d+|N)|fullxfull)\./;

export default function etsyLoader({ src, width }: { src: string; width: number; quality?: number }): string {
  if (!src.includes('etsystatic.com') || !BOY.test(src)) return src;
  const boy = width <= 300 ? '300x300' : width <= 570 ? '570xN' : width <= 794 ? '794xN' : '1140xN';
  return src.replace(BOY, '/il_' + boy + '.');
}
