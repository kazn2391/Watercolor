import Link from 'next/link';
import Image from 'next/image';
import type { Listing } from '@/lib/supabase';
import { generateAltText } from '@/lib/seo';
import PinShareButton from './PinShareButton';

export default function ListingCard({ listing, index = 0, priority = false }: { listing: Listing; index?: number; priority?: boolean }) {
  const tiltClass = index % 3 === 0 ? '' : index % 3 === 1 ? 'tilt-left' : 'tilt-right';

  return (
    <article className={'masonry-item group hover-pop relative ' + tiltClass}>
      <Link href={'/listing/' + listing.slug} prefetch={false} className="block">
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-bone shadow-sm group-hover:shadow-2xl transition-shadow duration-500">
          {listing.main_image_url ? (
            <Image
              src={listing.main_image_url}
              alt={generateAltText(listing)}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1440px) 25vw, 20vw"
              className="object-cover transition-transform duration-700 group-hover:scale-105"
              priority={priority}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-ink/30 text-xs">No image</div>
          )}
          {listing.on_sale && listing.discount_percent ? (
            <div className="absolute top-3 left-3 badge">−{listing.discount_percent}%</div>
          ) : null}
        </div>
        <div className="mt-3 px-1">
          <h3 className="text-sm text-ink leading-snug line-clamp-2 group-hover:text-clay transition-colors">
            {listing.title}
          </h3>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            {listing.price ? (
              <p className="text-sm font-semibold text-ink">
                {listing.on_sale && listing.original_price ? (
                  <span className="text-ink/40 line-through mr-1.5 text-xs font-normal">
                    ${listing.original_price.toFixed(2)}
                  </span>
                ) : null}
                ${listing.price.toFixed(2)}
              </p>
            ) : <span />}
            {listing.num_favorers > 5 ? (
              <span className="text-xs text-ink/60 flex items-center gap-1" title="Etsy favorites">
                <span className="text-clay" aria-hidden="true">♥</span> {listing.num_favorers.toLocaleString('en-US')}
              </span>
            ) : null}
          </div>
        </div>
      </Link>
      {/* Pinterest dugmesi urun linkinin DISINDA: ic ice iki link hataya yol aciyordu */}
      <div className="absolute top-3 right-3 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity">
        <PinShareButton listing={listing} compact />
      </div>
    </article>
  );
}
