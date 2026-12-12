'use client';

import Image from 'next/image';
import { useState } from 'react';
import { ImageIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const BLUR_SVG =
  'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTYiIGhlaWdodD0iMTAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjE2IiBoZWlnaHQ9IjEwIiBmaWxsPSIjZTlmM2VlIi8+PC9zdmc+';

export function PhotoSlot({
  file,
  alt,
  sizes = '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw',
  className = '',
  showPlaceholderCaption = true,
}: {
  file: string;
  alt: string;
  sizes?: string;
  className?: string;
  showPlaceholderCaption?: boolean;
}) {
  const [missing, setMissing] = useState(false);

  return (
    <div
      className={cn(
        'relative overflow-hidden bg-[var(--mint-wash)] dark:bg-[var(--bg-raised)]',
        className
      )}
    >
      {!missing && (
        <Image
          src={`/photos/${file}`}
          alt={alt}
          fill
          sizes={sizes}
          placeholder="blur"
          blurDataURL={BLUR_SVG}
          className="object-cover"
          onError={() => setMissing(true)}
        />
      )}
      {missing && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[linear-gradient(135deg,var(--mint-wash),var(--bg-subtle))] p-4 text-center"
          role="img"
          aria-label={`${alt} placeholder`}
        >
          <ImageIcon className="h-6 w-6 text-[var(--verified-text)] opacity-60" aria-hidden="true" />
          {showPlaceholderCaption && (
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[var(--text-primary)]">{alt}</p>
              <p className="font-mono text-[10px] text-[var(--text-muted)]">/public/photos/{file}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
