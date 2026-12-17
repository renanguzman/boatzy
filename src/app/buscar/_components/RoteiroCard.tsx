'use client';

import { useState, useTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { MapPin, Users, Clock, Ship, Star, Sparkles, ShieldCheck } from 'lucide-react';
import { alternarFavorito } from '@/lib/favoritos-actions';
import { useFormatos } from '@/i18n/formatos';
import { useCatalogo } from '@/i18n/CatalogoProvider';
import {
  hrefRoteiro,
  precoExibicaoRoteiro,
  type PrecoMinimoRoteiro,
  type PrecoNaData,
} from '@/lib/precos-roteiro';

export type AvaliacaoResumoCard = { media: number; total: number };

export type RoteiroCardData = PrecoMinimoRoteiro & {
  id: string;
  nome: string;
  descricao: string;
  quantidade_pessoas: number | null;
  /** Rótulo gravado em pt-BR ("4 horas") — fallback quando a fonte não traz `duracao_horas`. */
  duracao: string | null;
  duracao_horas?: number | null;
  municipios: { nome: string; estados: { uf: string } | null } | null;
  roteiro_imagens: { url_imagem: string; principal: boolean }[];
  embarcacao: { embarcacao_tipo: { nome: string } | null } | null;
};

function getPrimaryImage(imgs: RoteiroCardData['roteiro_imagens']): string | null {
  return (imgs.find((i) => i.principal) ?? imgs[0])?.url_imagem ?? null;
}

export default function RoteiroCard({
  roteiro,
  query,
  initialFavorito = false,
  avaliacaoResumo = null,
  precoNaData = null,
  cancelamentoGratis = null,
}: {
  roteiro: RoteiroCardData;
  /** Querystring (sem '?') com os filtros da busca (data/flex/pessoas) para pré-preencher o detalhe. */
  query?: string;
  /**
   * Preço na data escolhida pelo cliente (busca com data ± flex). Substitui o
   * "a partir de", e o link abre o detalhe já nessa data — que mostra o mesmo valor.
   */
  precoNaData?: PrecoNaData | null;
  /** Se o usuário logado já favoritou este roteiro (false quando deslogado). */
  initialFavorito?: boolean;
  /** Média/total de avaliações do roteiro; null = sem avaliações (exibe o badge "Novo"). */
  avaliacaoResumo?: AvaliacaoResumoCard | null;
  /**
   * Selo "Cancelamento grátis" (SPEC §125.6) — `ate` é o prazo na data da busca (null = sem data).
   * null = não mostra (sem cancelamento grátis, prazo passado ou fora da busca).
   */
  cancelamentoGratis?: { ate: string | null } | null;
}) {
  const router = useRouter();
  const t = useTranslations('Cards');
  const tCancelamento = useTranslations('Cancelamento');
  const f = useFormatos();
  const { traduzir } = useCatalogo();
  const [, startTransition] = useTransition();
  const [favorito, setFavorito] = useState(initialFavorito);

  function handleFavoritar(e: React.MouseEvent) {
    // O coração fica dentro do <Link> do card — não navegar ao clicar.
    e.preventDefault();
    e.stopPropagation();
    const anterior = favorito;
    setFavorito(!anterior);
    startTransition(async () => {
      const res = await alternarFavorito(roteiro.id);
      if (!res.ok) {
        setFavorito(anterior);
        if (res.error === 'nao_autenticado') {
          router.push(
            `/entrar?redirect_to=${encodeURIComponent(window.location.pathname + window.location.search)}`,
          );
        }
      } else {
        setFavorito(res.favorito);
      }
    });
  }

  const img = getPrimaryImage(roteiro.roteiro_imagens);
  const localidade = roteiro.municipios
    ? roteiro.municipios.estados
      ? `${roteiro.municipios.nome}, ${roteiro.municipios.estados.uf}`
      : roteiro.municipios.nome
    : null;

  const href = hrefRoteiro(roteiro.id, query, precoNaData);
  const precoInfo = precoExibicaoRoteiro(roteiro, precoNaData);
  const duracao = f.duracao(roteiro.duracao_horas) ?? roteiro.duracao;

  return (
    <Link
      href={href}
      className="group block rounded-2xl overflow-hidden bg-white border border-slate-100 hover:border-slate-200 hover:shadow-xl transition-all duration-300"
    >
      {/* Image */}
      <div className="relative h-52 overflow-hidden bg-slate-100">
        {img ? (
          <Image
            src={img}
            alt={roteiro.nome}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-500"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <MapPin className="w-10 h-10 text-slate-200" />
          </div>
        )}

        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {/* Location tag */}
        {localidade && (
          <div className="absolute bottom-3 left-3">
            <span className="bg-marinho/85 backdrop-blur-sm text-white text-[10px] font-semibold px-2.5 py-1 rounded-full">
              {localidade}
            </span>
          </div>
        )}

        {/* Selo "Novo": sem avaliações ainda (mesmo critério do "Novo no Boatzy" do detalhe) */}
        {!avaliacaoResumo && (
          <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-white/95 backdrop-blur-sm px-2.5 py-1 text-[10px] font-bold text-marinho shadow-sm">
            <Sparkles className="h-3 w-3 text-turquesa-escuro" />
            {t('novo')}
          </span>
        )}

        {/* Favorite */}
        <button
          type="button"
          onClick={handleFavoritar}
          aria-label={favorito ? t('removerFavorito') : t('adicionarFavorito')}
          aria-pressed={favorito}
          className="absolute top-3 right-3 h-8 w-8 rounded-full bg-white/80 backdrop-blur-sm flex items-center justify-center hover:bg-white hover:scale-110 transition-all"
        >
          <svg
            className={`h-4 w-4 transition-colors ${favorito ? 'text-red-500' : 'text-slate-500'}`}
            fill={favorito ? 'currentColor' : 'none'}
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
        </button>
      </div>

      {/* Content */}
      <div className="p-4">
        {/* Meta row */}
        <div className="flex items-center gap-3 mb-2 text-xs text-slate-500">
          {roteiro.embarcacao?.embarcacao_tipo && (
            <span className="flex items-center gap-1">
              <Ship className="h-3 w-3" />
              {traduzir('tipo', roteiro.embarcacao.embarcacao_tipo.nome)}
            </span>
          )}
          {roteiro.quantidade_pessoas && (
            <span className="flex items-center gap-1">
              <Users className="h-3 w-3" />
              {f.pessoas(roteiro.quantidade_pessoas)}
            </span>
          )}
          {duracao && (
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {duracao}
            </span>
          )}
        </div>

        <h3 className="text-sm font-semibold text-marinho leading-snug line-clamp-2 group-hover:text-turquesa-escuro transition-colors mb-3">
          {roteiro.nome}
        </h3>

        {cancelamentoGratis && (
          <p className="-mt-1.5 mb-3 flex items-center gap-1 text-[11px] font-semibold text-turquesa-escuro">
            <ShieldCheck className="h-3 w-3 shrink-0" />
            {cancelamentoGratis.ate
              ? tCancelamento('card.gratisAte', { data: f.data(cancelamentoGratis.ate, { day: '2-digit', month: '2-digit' }) })
              : tCancelamento('gratis')}
          </p>
        )}

        {/* Price row */}
        <div className="flex items-end justify-between pt-3 border-t border-slate-50">
          {precoInfo ? (
            <div>
              <span className="block text-[9px] text-slate-400 uppercase tracking-wide">{f.rotuloPreco(precoInfo)}</span>
              <span className="text-base font-bold text-marinho">
                {f.preco(precoInfo.valor)}
              </span>
              <span className="text-xs text-slate-400 ml-1">{f.unidadePreco(precoInfo.modelo)}</span>
            </div>
          ) : (
            <span className="text-xs text-slate-400 italic">{t('consultePreco')}</span>
          )}
          {avaliacaoResumo && (
            <span
              className="inline-flex items-center gap-1 text-xs font-semibold text-marinho"
              title={t('avaliacoes', { count: avaliacaoResumo.total })}
            >
              <Star className="h-3.5 w-3.5 fill-destaque text-destaque" />
              {f.numero(avaliacaoResumo.media, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}
              <span className="font-normal text-slate-400">({avaliacaoResumo.total})</span>
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
