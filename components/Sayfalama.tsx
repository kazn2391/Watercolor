import Link from 'next/link';

// Google'in tum urunlere ulasabilmesi icin numarali sayfa linkleri
export default function Sayfalama({ sayfa, toplam, adres }: { sayfa: number; toplam: number; adres: (n: number) => string }) {
  if (toplam <= 1) return null;
  const goster = Array.from(new Set([1, sayfa - 1, sayfa, sayfa + 1, toplam]))
    .filter((n) => n >= 1 && n <= toplam).sort((a, b) => a - b);
  return (
    <nav aria-label="Pages" className="mt-16 flex flex-wrap items-center justify-center gap-2 border-t border-ink/10 pt-8">
      {sayfa > 1 ? <Link href={adres(sayfa - 1)} className="pill !text-sm !px-4 !py-2.5">← Previous</Link> : null}
      {goster.map((n, i) => (
        <span key={n} className="flex items-center gap-2">
          {i > 0 && n - goster[i - 1] > 1 ? <span className="text-ink/40">…</span> : null}
          {n === sayfa
            ? <span aria-current="page" className="inline-flex items-center rounded-full bg-ink text-cream text-sm px-4 py-2.5">{n}</span>
            : <Link href={adres(n)} aria-label={'Page ' + n} className="pill !text-sm !px-4 !py-2.5">{n}</Link>}
        </span>
      ))}
      {sayfa < toplam ? <Link href={adres(sayfa + 1)} className="pill !text-sm !px-4 !py-2.5">Next →</Link> : null}
    </nav>
  );
}
