import logo from '@/assets/whathouse-logo-vert.jpg.asset.json';
import { cn } from '@/lib/utils';

/**
 * Logo officiel (image d'origine, fond noir).
 * `onDark` : posé sur un fond sombre, le noir de l'image se fond dans la couleur du fond.
 * Sinon : affiché dans son cartouche noir.
 */
export function BrandLogo({ className, onDark }: { className?: string; onDark?: boolean }) {
  const img = (
    <img
      src={logo.url}
      alt="WhatHouse — Pro de l'Immobilier"
      width={1375}
      height={304}
      className={cn('block w-auto', onDark && 'mix-blend-screen', className)}
    />
  );
  return onDark ? img : <span className="inline-flex rounded-xl bg-logo-bg px-2 py-0.5 overflow-hidden">{img}</span>;
}
