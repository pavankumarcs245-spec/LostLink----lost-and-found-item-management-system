import { useState, useEffect } from 'react';
import { getCategoryFallback, resolveAssetUrl } from '../utils/formatters';

export default function SmartImage({
  src,
  alt,
  category = 'Other',
  className = '',
  style = {},
}) {
  const fallbackSrc = getCategoryFallback(category, alt);
  const resolved = resolveAssetUrl(src) || fallbackSrc;
  const [imgSrc, setImgSrc] = useState(resolved);

  useEffect(() => {
    setImgSrc(resolveAssetUrl(src) || fallbackSrc);
  }, [src, fallbackSrc]);

  return (
    <img
      src={imgSrc}
      alt={alt}
      className={className}
      style={style}
      loading="lazy"
      onError={() => {
        if (imgSrc !== fallbackSrc) {
          setImgSrc(fallbackSrc);
        } else if (imgSrc !== '/images/products/bottle.jpg') {
          setImgSrc('/images/products/bottle.jpg');
        }
      }}
    />
  );
}
