import React, { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
}

export const SmartImage: React.FC<SmartImageProps> = React.memo(({ src, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#23133D] via-[#170C2B] to-[#0E071B] text-white/50 p-4 text-center ${className}`}
      >
        <ImageIcon className="w-7 h-7 mb-2 text-[#FF4593]/70" />
        <span className="text-xs font-medium text-white/60 line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
});

SmartImage.displayName = 'SmartImage';
