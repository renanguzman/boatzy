'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Check, Loader2, Search, X } from 'lucide-react';
import type { OpcaoVinculo } from '../_lib/opcoes-vinculo';

/**
 * Campo de busca com sugestões (combobox) para listas grandes: nada é carregado de antemão; ao focar/digitar
 * consulta o servidor (com pequeno atraso) e mostra só as primeiras opções. Teclado: ↑ ↓ Enter Esc.
 */
export default function BuscaVinculo({
  valor, onChange, buscar, placeholder, vazio, dependencia,
}: {
  valor: OpcaoVinculo | null;
  onChange: (o: OpcaoVinculo | null) => void;
  buscar: (q: string) => Promise<OpcaoVinculo[]>;
  placeholder: string;
  vazio: string;
  /** Muda quando o resultado da busca depende de outro campo (descarta o cache de sugestões). */
  dependencia?: string | null;
}) {
  const id = useId();
  const raiz = useRef<HTMLDivElement>(null);
  const seq = useRef(0);
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState('');
  const [opcoes, setOpcoes] = useState<OpcaoVinculo[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [ativo, setAtivo] = useState(0);

  // Busca com atraso de 250 ms; respostas atrasadas são descartadas.
  useEffect(() => {
    if (!aberto) return;
    const minha = ++seq.current;
    const t = setTimeout(async () => {
      setCarregando(true);
      const r = await buscar(texto).catch(() => []);
      if (minha !== seq.current) return;
      setOpcoes(r);
      setAtivo(0);
      setCarregando(false);
    }, texto ? 250 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto, aberto, dependencia]);

  // Fecha ao clicar fora.
  useEffect(() => {
    function fora(e: MouseEvent) {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false);
    }
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, []);

  function escolher(o: OpcaoVinculo) {
    onChange(o);
    setAberto(false);
    setTexto('');
  }

  function teclado(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAberto(true); setAtivo((a) => Math.min(a + 1, opcoes.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAtivo((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && aberto && opcoes[ativo]) { e.preventDefault(); escolher(opcoes[ativo]); }
    else if (e.key === 'Escape') setAberto(false);
  }

  return (
    <div ref={raiz} className="relative">
      {valor && !aberto ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2">
          <button type="button" onClick={() => setAberto(true)} className="min-w-0 flex-1 text-left" title="Trocar">
            <span className="block truncate text-sm font-semibold text-slate-800">{valor.titulo}</span>
            <span className="block truncate text-[11px] text-slate-400">{valor.subtitulo}</span>
          </button>
          <button type="button" onClick={() => onChange(null)} aria-label="Remover vínculo" className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-red-600">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            role="combobox"
            aria-expanded={aberto}
            aria-controls={`${id}-lista`}
            aria-autocomplete="list"
            autoComplete="off"
            value={texto}
            placeholder={placeholder}
            onFocus={() => setAberto(true)}
            onChange={(e) => { setTexto(e.target.value); setAberto(true); }}
            onKeyDown={teclado}
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#0B2447]/40 focus:outline-none focus:ring-2 focus:ring-[#0B2447]/20"
          />
          {carregando && <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-slate-400" />}
        </div>
      )}

      {aberto && (
        <ul id={`${id}-lista`} role="listbox" className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          {opcoes.length === 0 && !carregando && <li className="px-3.5 py-3 text-sm text-slate-400">{vazio}</li>}
          {opcoes.map((o, i) => (
            <li key={o.id} role="option" aria-selected={valor?.id === o.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => escolher(o)}
                onMouseEnter={() => setAtivo(i)}
                className={`flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left ${i === ativo ? 'bg-slate-50' : ''}`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-slate-800">{o.titulo}</span>
                  <span className="block truncate text-[11px] text-slate-400">{o.subtitulo}</span>
                </span>
                {valor?.id === o.id && <Check className="h-4 w-4 shrink-0 text-emerald-600" />}
              </button>
            </li>
          ))}
          {opcoes.length >= 12 && <li className="border-t border-slate-100 px-3.5 py-2 text-[11px] text-slate-400">Mostrando os primeiros resultados — digite para refinar.</li>}
        </ul>
      )}
    </div>
  );
}
