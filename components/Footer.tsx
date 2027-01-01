import Link from 'next/link';

const CURRENT_YEAR = new Date().getFullYear();

export default function Footer() {
  return (
    <footer className="site-alt bg-ink text-cream/80 mt-24">
      <div className="container-x py-16 md:py-20">
        <div className="grid md:grid-cols-12 gap-10">
          <div className="md:col-span-5">
            <p className="font-display text-3xl md:text-4xl font-light text-cream text-balance leading-tight">
              Watercolor clipart<br />
              for <em className="italic text-clay">every project.</em>
            </p>
            <p className="mt-4 text-cream/60 max-w-md text-sm leading-relaxed">
              Digital watercolor art made with AI illustration tools and curated by
              SuzyFlowArt. Sold as instant downloads on Etsy.
            </p>
          </div>
          <div className="md:col-span-2">
            <p className="text-eyebrow !text-cream/60 mb-4">Shop</p>
            <ul className="space-y-1 text-sm">
              <li><Link href="/shop" className="inline-block py-1.5 hover:text-clay transition-colors">All clipart</Link></li>
              <li><Link href="/new-designs" className="inline-block py-1.5 hover:text-clay transition-colors">New designs</Link></li>
              <li><Link href="/categories" className="inline-block py-1.5 hover:text-clay transition-colors">Categories</Link></li>
              <li><Link href="/watercolor-cat-clipart" className="inline-block py-1.5 hover:text-clay transition-colors">Cats</Link></li>
              <li><Link href="/woman-art" className="inline-block py-1.5 hover:text-clay transition-colors">Women</Link></li>
              <li><Link href="/shop-bundles" className="inline-block py-1.5 hover:text-clay transition-colors">Bundles</Link></li>
              <li><Link href="/blog" className="inline-block py-1.5 hover:text-clay transition-colors">Blog</Link></li>
            </ul>
          </div>
          <div className="md:col-span-2">
            <p className="text-eyebrow !text-cream/60 mb-4">Themes</p>
            <ul className="space-y-1 text-sm">
              <li><Link href="/peeking-art" className="inline-block py-1.5 hover:text-clay transition-colors">Peeking</Link></li>
              <li><Link href="/quirky-whimsical" className="inline-block py-1.5 hover:text-clay transition-colors">Quirky</Link></li>
              <li><Link href="/mystic-religious" className="inline-block py-1.5 hover:text-clay transition-colors">Mystic</Link></li>
              <li><Link href="/birthday-celebration" className="inline-block py-1.5 hover:text-clay transition-colors">Birthday</Link></li>
            </ul>
          </div>
          <div className="md:col-span-3">
            <p className="text-eyebrow !text-cream/60 mb-4">Connect</p>
            <ul className="space-y-1 text-sm">
              <li><a href="https://www.etsy.com/shop/SuzyFlowArt" target="_blank" rel="noopener" className="inline-block py-1.5 hover:text-clay transition-colors">Etsy Shop</a></li>
              <li><a href="https://www.pinterest.com/suzyflowart" target="_blank" rel="noopener" className="inline-block py-1.5 hover:text-clay transition-colors">Pinterest</a></li>
              <li><a href="https://www.instagram.com/suzyflowart" target="_blank" rel="noopener" className="inline-block py-1.5 hover:text-clay transition-colors">Instagram</a></li>
              <li><a href="mailto:suzanpod@gmail.com" className="inline-block py-1.5 hover:text-clay transition-colors">Email us</a></li>
            </ul>
          </div>
        </div>
        <div className="mt-16 pt-8 border-t border-cream/10 flex flex-wrap justify-between gap-4 text-xs text-cream/60">
          <p>© {CURRENT_YEAR} SuzyFlowArt · Watercolor Clipart</p>
          <p>Sold on Etsy as instant digital downloads</p>
        </div>
        <p className="mt-4 text-xs text-cream/60">The term &lsquo;Etsy&rsquo; is a trademark of Etsy, Inc. This Application uses Etsy&rsquo;s API, but is not endorsed or certified by Etsy.</p>
      </div>
    </footer>
  );
}
