// Basit arama formu: JavaScript gerektirmez, /shop?q=... sayfasini acar
export default function AramaKutusu({ deger = '', kucuk = false }: { deger?: string; kucuk?: boolean }) {
  return (
    <form action="/shop" method="get" role="search" className={'flex gap-2 w-full ' + (kucuk ? 'max-w-sm' : 'max-w-xl')}>
      <input
        type="search"
        name="q"
        defaultValue={deger}
        placeholder="Search: cat, gnome, christmas…"
        aria-label="Search clipart"
        maxLength={60}
        className={'flex-1 min-w-0 rounded-full border border-ink/20 bg-white px-5 text-base text-ink placeholder:text-ink/50 focus:outline-none focus:border-clay ' + (kucuk ? 'py-2' : 'py-3')}
      />
      <button type="submit" className={'button-primary ' + (kucuk ? '!py-2 !px-4' : '!px-6')}>Search</button>
    </form>
  );
}
