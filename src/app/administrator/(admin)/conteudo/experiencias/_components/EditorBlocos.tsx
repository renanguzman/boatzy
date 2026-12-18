'use client';

import Image from 'next/image';
import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  CircleHelp,
  Copy,
  Heading2,
  Image as ImageIcon,
  Lightbulb,
  List,
  MousePointerClick,
  Pilcrow,
  Plus,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type { Idioma } from '@/i18n/config';
import {
  INFO_BLOCO,
  TIPOS_BLOCO,
  blocoVazio,
  novoIdBloco,
  videoDeUrl,
  type Bloco,
  type FaqIdiomas,
  type ListaIdiomas,
  type TextoIdiomas,
  type TipoBloco,
} from '@/lib/experiencias/modelo';
import CampoImagem from './CampoImagem';

const ICONE: Record<TipoBloco, typeof Pilcrow> = {
  paragrafo: Pilcrow,
  titulo: Heading2,
  lista: List,
  imagem: ImageIcon,
  video: Video,
  destaque: Lightbulb,
  faq: CircleHelp,
  porque_boatzy: BadgeCheck,
  cta: MousePointerClick,
};

export const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-300 focus:border-[#0B2447] focus:outline-none focus:ring-2 focus:ring-[#0B2447]/10';

function temConteudo(b: Bloco): boolean {
  const algum = (t: TextoIdiomas) => Object.values(t).some((v) => !!v?.trim());
  switch (b.tipo) {
    case 'paragrafo':
    case 'titulo':
      return algum(b.texto);
    case 'lista':
      return Object.values(b.itens).some((l) => l?.some((x) => x.trim()));
    case 'imagem':
      return !!b.url || algum(b.alt);
    case 'video':
      return !!b.url;
    case 'faq':
      return Object.values(b.itens).some((l) => l?.length);
    default:
      return algum(b.titulo);
  }
}

function copiar(b: Bloco): Bloco {
  return { ...(JSON.parse(JSON.stringify(b)) as Bloco), id: novoIdBloco() };
}

/** Rótulo de um campo por idioma: no português é obrigatório; nos outros, mostra o original. */
function Rotulo({ texto, obrigatorio }: { texto: string; obrigatorio?: boolean }) {
  return (
    <span className="mb-1 block text-xs font-semibold text-slate-600">
      {texto}
      {obrigatorio && <span className="ml-0.5 text-red-500">*</span>}
    </span>
  );
}

export default function EditorBlocos({
  experienciaId,
  idioma,
  blocos,
  aoMudar,
  erros,
}: {
  experienciaId: string;
  idioma: Idioma;
  blocos: Bloco[];
  aoMudar: (blocos: Bloco[]) => void;
  /** Mensagens por bloco (`bloco:<id>`). */
  erros: Map<string, string[]>;
}) {
  const pt = idioma === 'pt-BR';
  const valor = (t: TextoIdiomas) => t[idioma] ?? '';
  const referencia = (t: TextoIdiomas) => (pt ? undefined : t['pt-BR']);
  const comIdioma = (t: TextoIdiomas, v: string): TextoIdiomas => ({ ...t, [idioma]: v });

  const atualizar = (id: string, f: (b: Bloco) => Bloco) => aoMudar(blocos.map((b) => (b.id === id ? f(b) : b)));
  const inserir = (tipo: TipoBloco, posicao: number) => {
    const novo = blocoVazio(tipo);
    aoMudar([...blocos.slice(0, posicao), novo, ...blocos.slice(posicao)]);
  };
  const mover = (i: number, delta: -1 | 1) => {
    const j = i + delta;
    if (j < 0 || j >= blocos.length) return;
    const lista = [...blocos];
    [lista[i], lista[j]] = [lista[j], lista[i]];
    aoMudar(lista);
  };
  const remover = (i: number) => {
    if (temConteudo(blocos[i]) && !window.confirm(`Remover o bloco ${i + 1} (${INFO_BLOCO[blocos[i].tipo].nome}) com todo o conteúdo nos 3 idiomas?`)) return;
    aoMudar(blocos.filter((_, k) => k !== i));
  };

  function campos(b: Bloco) {
    switch (b.tipo) {
      case 'paragrafo':
        return (
          <label className="block">
            <Rotulo texto="Texto" obrigatorio={pt} />
            <textarea
              rows={5}
              value={valor(b.texto)}
              placeholder={referencia(b.texto)}
              onChange={(e) => atualizar(b.id, (x) => ({ ...x, texto: comIdioma(b.texto, e.target.value) }) as Bloco)}
              className={inputCls}
            />
          </label>
        );
      case 'titulo':
        return (
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <label className="block">
              <Rotulo texto="Título da seção" obrigatorio={pt} />
              <input
                value={valor(b.texto)}
                placeholder={referencia(b.texto)}
                onChange={(e) => atualizar(b.id, (x) => ({ ...x, texto: comIdioma(b.texto, e.target.value) }) as Bloco)}
                className={inputCls}
              />
            </label>
            <label className="block">
              <Rotulo texto="Nível" />
              <select
                value={b.nivel}
                onChange={(e) => atualizar(b.id, (x) => ({ ...x, nivel: Number(e.target.value) === 3 ? 3 : 2 }) as Bloco)}
                className={inputCls}
              >
                <option value={2}>H2 — seção</option>
                <option value={3}>H3 — subseção</option>
              </select>
            </label>
          </div>
        );
      case 'lista': {
        const linhas = (l: ListaIdiomas) => (l[idioma] ?? []).join('\n');
        return (
          <div className="space-y-3">
            <div className="flex gap-4 text-sm text-slate-700">
              {[false, true].map((ordenada) => (
                <label key={String(ordenada)} className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    checked={b.ordenada === ordenada}
                    onChange={() => atualizar(b.id, (x) => ({ ...x, ordenada }) as Bloco)}
                  />
                  {ordenada ? 'Numerada (1, 2, 3)' : 'Com marcadores (•)'}
                </label>
              ))}
            </div>
            <label className="block">
              <Rotulo texto="Itens — um por linha" obrigatorio={pt} />
              <textarea
                rows={5}
                value={linhas(b.itens)}
                placeholder={pt ? undefined : (b.itens['pt-BR'] ?? []).join('\n')}
                onChange={(e) => atualizar(b.id, (x) => ({ ...x, itens: { ...b.itens, [idioma]: e.target.value.split('\n') } }) as Bloco)}
                className={inputCls}
              />
            </label>
          </div>
        );
      }
      case 'imagem':
        return (
          <div className="space-y-3">
            <CampoImagem
              experienciaId={experienciaId}
              valor={b.url ? { url: b.url, largura: b.largura, altura: b.altura } : null}
              aoMudar={(img) => atualizar(b.id, (x) => ({ ...x, url: img?.url ?? '', largura: img?.largura ?? null, altura: img?.altura ?? null }) as Bloco)}
              dica="A mesma imagem vale para os 3 idiomas. No site ela aparece na largura do texto, com altura fixa (recorte central)."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <Rotulo texto="Texto alternativo (o que a imagem mostra)" obrigatorio={pt} />
                <input
                  value={valor(b.alt)}
                  placeholder={referencia(b.alt) ?? 'Ex.: Lanchas ancoradas na água turquesa da Ilha do Campeche'}
                  onChange={(e) => atualizar(b.id, (x) => ({ ...x, alt: comIdioma(b.alt, e.target.value) }) as Bloco)}
                  className={inputCls}
                />
              </label>
              <label className="block">
                <Rotulo texto="Legenda (opcional, aparece embaixo)" />
                <input
                  value={valor(b.legenda)}
                  placeholder={referencia(b.legenda)}
                  onChange={(e) => atualizar(b.id, (x) => ({ ...x, legenda: comIdioma(b.legenda, e.target.value) }) as Bloco)}
                  className={inputCls}
                />
              </label>
            </div>
          </div>
        );
      case 'video': {
        const info = b.url ? videoDeUrl(b.url) : null;
        return (
          <div className="space-y-3">
            <label className="block">
              <Rotulo texto="Link do vídeo (YouTube ou Vimeo)" obrigatorio />
              <input
                value={b.url}
                placeholder="https://www.youtube.com/watch?v=…"
                onChange={(e) => atualizar(b.id, (x) => ({ ...x, url: e.target.value }) as Bloco)}
                className={inputCls}
              />
            </label>
            {b.url && !info && <p className="text-xs text-red-600">Link não reconhecido. Cole o endereço do vídeo no YouTube ou no Vimeo.</p>}
            {info && (
              <div className="flex items-center gap-3 text-xs text-slate-500">
                {info.miniatura ? (
                  <span className="relative block h-16 w-28 overflow-hidden rounded-lg bg-slate-100">
                    <Image src={info.miniatura} alt="" fill sizes="112px" className="object-cover" unoptimized />
                  </span>
                ) : null}
                <span>{info.provedor === 'youtube' ? 'YouTube' : 'Vimeo'} · vídeo {info.id} reconhecido.</span>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <Rotulo texto="Título do vídeo" obrigatorio={pt} />
                <input
                  value={valor(b.titulo)}
                  placeholder={referencia(b.titulo)}
                  onChange={(e) => atualizar(b.id, (x) => ({ ...x, titulo: comIdioma(b.titulo, e.target.value) }) as Bloco)}
                  className={inputCls}
                />
              </label>
              <label className="block">
                <Rotulo texto="Descrição curta (legenda e Google)" />
                <input
                  value={valor(b.legenda)}
                  placeholder={referencia(b.legenda)}
                  onChange={(e) => atualizar(b.id, (x) => ({ ...x, legenda: comIdioma(b.legenda, e.target.value) }) as Bloco)}
                  className={inputCls}
                />
              </label>
            </div>
          </div>
        );
      }
      case 'destaque':
        return (
          <div className="space-y-3">
            <label className="block">
              <Rotulo texto="Título (opcional — ex.: Dica de ouro)" />
              <input
                value={valor(b.titulo)}
                placeholder={referencia(b.titulo)}
                onChange={(e) => atualizar(b.id, (x) => ({ ...x, titulo: comIdioma(b.titulo, e.target.value) }) as Bloco)}
                className={inputCls}
              />
            </label>
            <label className="block">
              <Rotulo texto="Texto" obrigatorio={pt} />
              <textarea
                rows={3}
                value={valor(b.texto)}
                placeholder={referencia(b.texto)}
                onChange={(e) => atualizar(b.id, (x) => ({ ...x, texto: comIdioma(b.texto, e.target.value) }) as Bloco)}
                className={inputCls}
              />
            </label>
          </div>
        );
      case 'faq': {
        const lista = b.itens[idioma] ?? [];
        const ref = pt ? [] : b.itens['pt-BR'] ?? [];
        const mudar = (nova: { pergunta: string; resposta: string }[]) =>
          atualizar(b.id, (x) => ({ ...x, itens: { ...b.itens, [idioma]: nova } as FaqIdiomas }) as Bloco);
        return (
          <div className="space-y-3">
            <label className="block">
              <Rotulo texto="Título da seção (opcional — padrão: Perguntas frequentes)" />
              <input
                value={valor(b.titulo)}
                placeholder={referencia(b.titulo)}
                onChange={(e) => atualizar(b.id, (x) => ({ ...x, titulo: comIdioma(b.titulo, e.target.value) }) as Bloco)}
                className={inputCls}
              />
            </label>
            {lista.map((p, k) => (
              <div key={k} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">Pergunta {k + 1}</span>
                  <button type="button" onClick={() => mudar(lista.filter((_, n) => n !== k))} className="text-slate-400 hover:text-red-600" aria-label={`Remover pergunta ${k + 1}`}>
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <input
                  value={p.pergunta}
                  placeholder={ref[k]?.pergunta ?? 'Pergunta'}
                  onChange={(e) => mudar(lista.map((q, n) => (n === k ? { ...q, pergunta: e.target.value } : q)))}
                  className={inputCls}
                />
                <textarea
                  rows={2}
                  value={p.resposta}
                  placeholder={ref[k]?.resposta ?? 'Resposta'}
                  onChange={(e) => mudar(lista.map((q, n) => (n === k ? { ...q, resposta: e.target.value } : q)))}
                  className={inputCls}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() => mudar([...lista, { pergunta: '', resposta: '' }])}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B3D91] hover:text-[#0B2447]"
            >
              <Plus className="h-4 w-4" /> Adicionar pergunta
            </button>
            {!pt && !lista.length && ref.length > 0 && (
              <p className="text-xs text-slate-400">Sem tradução: o site mostra as {ref.length} perguntas em português.</p>
            )}
          </div>
        );
      }
      case 'porque_boatzy':
        return (
          <div className="space-y-3">
            <label className="block">
              <Rotulo texto="Título" obrigatorio={pt} />
              <input
                value={valor(b.titulo)}
                placeholder={referencia(b.titulo) ?? 'Por que reservar o seu passeio com o Boatzy?'}
                onChange={(e) => atualizar(b.id, (x) => ({ ...x, titulo: comIdioma(b.titulo, e.target.value) }) as Bloco)}
                className={inputCls}
              />
            </label>
            <label className="block">
              <Rotulo texto="Introdução" />
              <textarea
                rows={3}
                value={valor(b.intro)}
                placeholder={referencia(b.intro)}
                onChange={(e) => atualizar(b.id, (x) => ({ ...x, intro: comIdioma(b.intro, e.target.value) }) as Bloco)}
                className={inputCls}
              />
            </label>
            <p className="text-xs text-slate-400">
              Depois da introdução vem a lista padrão de 6 vantagens do Boatzy (preço transparente, tudo sobre o barco,
              calendário ao vivo, personalização, cancelamento e pagamento seguro), já traduzida.
            </p>
          </div>
        );
      case 'cta':
        return (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <Rotulo texto="Título" obrigatorio={pt} />
              <input
                value={valor(b.titulo)}
                placeholder={referencia(b.titulo) ?? 'Pronto para viver essa experiência?'}
                onChange={(e) => atualizar(b.id, (x) => ({ ...x, titulo: comIdioma(b.titulo, e.target.value) }) as Bloco)}
                className={inputCls}
              />
            </label>
            <label className="block">
              <Rotulo texto="Texto" />
              <input
                value={valor(b.texto)}
                placeholder={referencia(b.texto)}
                onChange={(e) => atualizar(b.id, (x) => ({ ...x, texto: comIdioma(b.texto, e.target.value) }) as Bloco)}
                className={inputCls}
              />
            </label>
            <p className="sm:col-span-2 text-xs text-slate-400">O botão &quot;Buscar embarcações&quot; (traduzido) leva à busca.</p>
          </div>
        );
    }
  }

  return (
    <div className="space-y-3">
      {blocos.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
          A matéria ainda não tem conteúdo. Adicione o primeiro bloco abaixo — comece por um parágrafo de introdução.
        </p>
      )}

      {blocos.map((b, i) => {
        const Icone = ICONE[b.tipo];
        const mensagens = erros.get(`bloco:${b.id}`) ?? [];
        return (
          <div key={b.id} className={`rounded-2xl border bg-white ${mensagens.length ? 'border-red-200' : 'border-slate-200'}`}>
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-2.5">
              <Icone className="h-4 w-4 text-[#0B2447]" />
              <span className="text-sm font-semibold text-[#0B2447]">{i + 1}. {INFO_BLOCO[b.tipo].nome}</span>
              <div className="ml-auto flex items-center gap-1">
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) inserir(e.target.value as TipoBloco, i + 1);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600"
                  aria-label={`Inserir bloco abaixo do bloco ${i + 1}`}
                >
                  <option value="">+ Inserir abaixo…</option>
                  {TIPOS_BLOCO.map((t) => <option key={t} value={t}>{INFO_BLOCO[t].nome}</option>)}
                </select>
                <button type="button" onClick={() => mover(i, -1)} disabled={i === 0} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30" aria-label="Subir">
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => mover(i, 1)} disabled={i === blocos.length - 1} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30" aria-label="Descer">
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => aoMudar([...blocos.slice(0, i + 1), copiar(b), ...blocos.slice(i + 1)])} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Duplicar">
                  <Copy className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => remover(i)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Remover">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="space-y-2 p-4">
              {campos(b)}
              {mensagens.map((m) => <p key={m} className="text-xs text-red-600">{m}</p>)}
            </div>
          </div>
        );
      })}

      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Adicionar bloco no fim</p>
        <div className="flex flex-wrap gap-2">
          {TIPOS_BLOCO.map((t) => {
            const Icone = ICONE[t];
            return (
              <button
                key={t}
                type="button"
                onClick={() => inserir(t, blocos.length)}
                title={INFO_BLOCO[t].dica}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:border-[#0B2447]/40 hover:text-[#0B2447]"
              >
                <Icone className="h-3.5 w-3.5" /> {INFO_BLOCO[t].nome}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Nos textos: <code>**negrito**</code>, <code>*itálico*</code> e <code>[texto do link](/buscar)</code> — links para
          páginas do Boatzy (começando com /) ajudam o Google a encontrar o resto do site.
        </p>
      </div>
    </div>
  );
}
