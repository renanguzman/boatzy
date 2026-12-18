'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Play } from 'lucide-react';
import type { VideoInfo } from '@/lib/experiencias/modelo';

const PERMISSOES = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';

/**
 * Vídeo de uma experiência (SPEC §131). YouTube: miniatura com botão de play e o player só
 * carrega no clique — a página não baixa o player (~1 MB) de quem não assiste (Core Web Vitals).
 * Vimeo (sem miniatura pública): iframe com carregamento preguiçoso.
 */
export default function VideoExperiencia({
  video,
  titulo,
  rotuloAssistir,
}: {
  video: VideoInfo;
  titulo: string;
  /** "Assistir ao vídeo: …" (leitor de tela). */
  rotuloAssistir: string;
}) {
  const [tocando, setTocando] = useState(video.provedor !== 'youtube');

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-900">
      {tocando ? (
        <iframe
          src={video.provedor === 'youtube' ? `${video.embed}?autoplay=1&rel=0` : video.embed}
          title={titulo}
          allow={PERMISSOES}
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 h-full w-full border-0"
        />
      ) : (
        <button
          type="button"
          onClick={() => setTocando(true)}
          aria-label={rotuloAssistir}
          className="group absolute inset-0 flex items-center justify-center"
        >
          {video.miniatura && (
            <Image src={video.miniatura} alt="" fill sizes="(min-width: 768px) 768px, 100vw" className="object-cover" />
          )}
          <span className="absolute inset-0 bg-marinho/25 transition-colors group-hover:bg-marinho/10" />
          <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-white/95 text-marinho shadow-lg transition-transform group-hover:scale-110">
            <Play className="ml-1 h-7 w-7 fill-current" />
          </span>
        </button>
      )}
    </div>
  );
}
