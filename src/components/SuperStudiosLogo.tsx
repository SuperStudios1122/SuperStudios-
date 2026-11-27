import {useEffect, useState} from 'react';

interface SuperStudiosLogoProps {
  className?: string;
  alt?: string;
}

const LOGO_SRC = '/assets/aistudio/Gemini_Generated_Image_eudnuteudnuteudn_52f878c7.jpg';

/**
 * Renders the user-provided SuperStudios logo while keying out its dark
 * neutral checkerboard backdrop on an offscreen canvas so it integrates cleanly
 * onto dark surfaces without visual seams.
 */
export function SuperStudiosLogo({
  className = 'h-16 w-auto',
  alt = 'SuperStudios logo',
}: SuperStudiosLogoProps) {
  const [processedSrc, setProcessedSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = LOGO_SRC;

    img.onload = () => {
      if (!active) return;
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];

            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            const sat = maxC - minC;

            // Neutral dark checkerboard squares have low saturation and low luminance.
            if (sat <= 12 && maxC <= 54) {
              data[idx + 3] = 0;
            } else {
              // Soft feather for glow transitions near dark background
              if (sat <= 26 && maxC <= 72) {
                const satFactor = Math.max(0, Math.min(1, (sat - 10) / 16));
                const lumFactor = Math.max(0, Math.min(1, (maxC - 40) / 32));
                const alpha = Math.round(255 * Math.max(satFactor, lumFactor));
                data[idx + 3] = alpha;
              }
              if (data[idx + 3] > 20) {
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
              }
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);

        if (maxX > minX && maxY > minY) {
          const pad = 8;
          const sx = Math.max(0, minX - pad);
          const sy = Math.max(0, minY - pad);
          const sw = Math.min(w - sx, maxX - minX + pad * 2);
          const sh = Math.min(h - sy, maxY - minY + pad * 2);

          const trimmed = document.createElement('canvas');
          trimmed.width = sw;
          trimmed.height = sh;
          const tCtx = trimmed.getContext('2d');
          if (tCtx) {
            tCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
            if (active) {
              setProcessedSrc(trimmed.toDataURL('image/png'));
              return;
            }
          }
        }

        if (active) {
          setProcessedSrc(canvas.toDataURL('image/png'));
        }
      } catch {
        // Fallback to raw image if canvas security blocks pixel read
      }
    };

    img.onerror = () => {
      if (active) setFailed(true);
    };

    return () => {
      active = false;
    };
  }, []);

  if (failed) {
    return (
      <span className="font-display text-2xl font-bold tracking-tight text-white">
        SuperStudios
      </span>
    );
  }

  return (
    <img
      src={processedSrc ?? LOGO_SRC}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} ${processedSrc ? '' : 'mix-blend-screen rounded-lg'} object-contain select-none`}
    />
  );
}
