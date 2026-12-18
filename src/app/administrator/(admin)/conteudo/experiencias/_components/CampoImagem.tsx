'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { ImagePlus, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { enviarImagem, validarImagem } from '@/lib/galeria-upload';
import type { ImagemRef } from '@/lib/experiencias/modelo';

const ENDPOINT = '/api/administrator/conteudo/upload';

/**
 * Imagem de uma experiência (capa, compartilhamento ou bloco de imagem — SPEC §131.3): envia
 * direto ao armazenamento assim que o arquivo é escolhido e guarda largura × altura.
 */
export default function CampoImagem({
  experienciaId,
  valor,
  aoMudar,
  proporcao = 'aspect-[16/9]',
  dica,
}: {
  experienciaId: string;
  valor: ImagemRef | null;
  aoMudar: (v: ImagemRef | null) => void;
  /** Classe de proporção da prévia (ex.: `aspect-[1200/630]`). */
  proporcao?: string;
  dica?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [progresso, setProgresso] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function escolher(file: File | undefined) {
    if (!file) return;
    setErro(null);
    const problema = await validarImagem(file);
    if (problema) {
      setErro(`Não foi possível usar "${file.name}": ${problema}`);
      return;
    }
    let dimensoes = { largura: null as number | null, altura: null as number | null };
    try {
      const bitmap = await createImageBitmap(file);
      dimensoes = { largura: bitmap.width, altura: bitmap.height };
      bitmap.close();
    } catch {
      // validarImagem já leu a imagem; sem dimensões, segue sem elas.
    }
    setProgresso(0);
    const r = await enviarImagem(file, ENDPOINT, experienciaId, setProgresso);
    setProgresso(null);
    if (!r.ok) {
      setErro(`Falha ao enviar "${file.name}": ${r.erro}`);
      return;
    }
    aoMudar({ url: r.url, ...dimensoes });
  }

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          void escolher(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {valor ? (
        <div className="space-y-2">
          <div className={`relative w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${proporcao}`}>
            <Image src={valor.url} alt="" fill sizes="448px" className="object-cover" unoptimized />
            {progresso !== null && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-sm font-semibold text-[#0B2447]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> {progresso}%
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={progresso !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Trocar
            </button>
            <button
              type="button"
              onClick={() => aoMudar(null)}
              disabled={progresso !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remover
            </button>
            {valor.largura && valor.altura && (
              <span className="text-slate-400">{valor.largura} × {valor.altura} px</span>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={progresso !== null}
          className={`flex w-full max-w-md flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500 hover:border-[#0B2447]/40 hover:text-[#0B2447] disabled:opacity-70 ${proporcao}`}
        >
          {progresso !== null ? (
            <><Loader2 className="h-6 w-6 animate-spin" /> Enviando… {progresso}%</>
          ) : (
            <><ImagePlus className="h-6 w-6" /> Escolher imagem (JPG, PNG ou WEBP)</>
          )}
        </button>
      )}
      {dica && <p className="mt-1.5 text-xs text-slate-400">{dica}</p>}
      {erro && <p className="mt-1.5 text-xs text-red-600">{erro}</p>}
    </div>
  );
}
