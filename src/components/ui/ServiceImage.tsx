import { useState } from 'react';
import { DynamicIcon } from './DynamicIcon';
import type { Service } from '../../types';

export function ServiceImage({ service, className = 'h-11 w-11' }: { service: Pick<Service, 'name' | 'icon' | 'imageUrl'>; className?: string }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = !!service.imageUrl && service.imageUrl !== failedUrl;
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-2 text-text-secondary ${className}`}>
      {showImage ? (
        <img
          src={service.imageUrl!}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setFailedUrl(service.imageUrl ?? null)}
        />
      ) : (
        <DynamicIcon name={service.icon} size={20} aria-hidden="true" />
      )}
    </span>
  );
}
