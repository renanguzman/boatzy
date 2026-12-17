'use client';

import { CalendarRange, CheckCircle2, Clock, Info, Lock, Ruler, Star } from 'lucide-react';
import {
  opcoesDePolitica,
  politicasDePico,
  type EmbarcacaoPolitica,
  type PeriodoPico,
  type Politica,
} from '@/lib/cancelamento/regras';
import { descricaoParaUsuario } from '@/lib/cancelamento/descricao';
import { formatarData, formatarDataHora, hojeISO } from '@/lib/datas';

export type ValorPolitica = {
  /** Só no passeio: true = usa a política (e o pico) da embarcação. */
  herdar: boolean;
  politicaId: string;
  picoId: string | null;
};

type ComprimentoEmbarcacao = Pick<EmbarcacaoPolitica, 'comprimento' | 'comprimento_unidade' | 'comprimento_conferido_em'>;

/**
 * Escolha da política de cancelamento no painel (SPEC §125): na embarcação (todos os passeios
 * dela herdam) ou no passeio (política própria, opcional). Mudanças valem só para reservas novas.
 */
export default function SeletorPolitica({
  politicas, periodos, modo, valor, onChange, embarcacao, politicaAtualId, solicitada, daEmbarcacao, passeiosQueHerdam,
}: {
  politicas: Politica[];
  periodos: PeriodoPico[];
  modo: 'embarcacao' | 'passeio';
  valor: ValorPolitica;
  onChange: (v: ValorPolitica) => void;
  /** Comprimento como está no formulário (conferência só vale se não mudou). null = passeio sem embarcação. */
  embarcacao: ComprimentoEmbarcacao | null;
  /** Política gravada hoje (pode estar inativa: continua aparecendo para manter). */
  politicaAtualId?: string | null;
  /** Pedido aguardando a conferência do comprimento (embarcação). */
  solicitada?: { id: string; em: string | null } | null;
  /** Passeio: política e pico da embarcação vinculada, para a opção "usar a da embarcação". */
  daEmbarcacao?: { nome: string; picoNome: string | null } | null;
  /** Embarcação: passeios dela sem política própria (herdam a escolha). */
  passeiosQueHerdam?: number;
}) {
  const opcoes = opcoesDePolitica(politicas, embarcacao, { noPasseio: modo === 'passeio' });
  const atualInativa = politicaAtualId ? politicas.find((p) => p.id === politicaAtualId && (!p.ativa || !p.versao)) : null;
  const pico = politicasDePico(politicas);
  const selecionada = politicas.find((p) => p.id === valor.politicaId) ?? null;
  const hoje = hojeISO();
  const proximos = periodos.filter((p) => p.ativo && p.data_fim >= hoje).slice(0, 3);
  const herdando = modo === 'passeio' && valor.herdar;

  function escolher(id: string) {
    const p = politicas.find((x) => x.id === id);
    // A política de pico não faz sentido quando a escolhida já é ela mesma.
    const picoId = p?.liberada_em_pico && valor.picoId === id ? null : valor.picoId;
    onChange({ herdar: false, politicaId: id, picoId });
  }

  return (
    <div className="space-y-5">
      {modo === 'passeio' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { herdar: true, titulo: 'Usar a da embarcação', texto: daEmbarcacao ? `${daEmbarcacao.nome}${daEmbarcacao.picoNome ? ` · ${daEmbarcacao.picoNome} nas datas de pico` : ''}` : 'Vincule uma embarcação ao passeio.' },
            { herdar: false, titulo: 'Política própria deste passeio', texto: 'Escolha abaixo uma política diferente da embarcação.' },
          ].map((o) => (
            <label
              key={String(o.herdar)}
              className={`flex cursor-pointer gap-3 rounded-xl border p-3.5 text-sm transition ${
                valor.herdar === o.herdar ? 'border-[#0B2447] bg-[#0B2447]/5' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <input
                type="radio"
                className="mt-0.5 accent-[#0B2447]"
                checked={valor.herdar === o.herdar}
                onChange={() => onChange({
                  ...valor,
                  herdar: o.herdar,
                  politicaId: valor.politicaId || opcoes.find((x) => x.estado === 'disponivel')?.politica.id || '',
                })}
              />
              <span>
                <span className="block font-semibold text-[#0B2447]">{o.titulo}</span>
                <span className="block text-xs text-slate-500">{o.texto}</span>
              </span>
            </label>
          ))}
        </div>
      )}

      {!herdando && (
        <div className="space-y-2.5" role="radiogroup" aria-label="Política de cancelamento">
          {atualInativa && (
            <label className={`flex gap-3 rounded-xl border p-3.5 text-sm ${valor.politicaId === atualInativa.id ? 'border-[#0B2447] bg-[#0B2447]/5' : 'border-slate-200'}`}>
              <input type="radio" className="mt-0.5 accent-[#0B2447]" checked={valor.politicaId === atualInativa.id} onChange={() => escolher(atualInativa.id)} />
              <span>
                <span className="block font-semibold text-slate-700">{atualInativa.nome} <span className="text-xs font-normal text-slate-500">(descontinuada — a atual)</span></span>
              </span>
            </label>
          )}
          {opcoes.map(({ politica: p, estado, motivo }) => {
            const marcada = valor.politicaId === p.id;
            const pendente = solicitada?.id === p.id;
            const desabilitada = estado === 'indisponivel' && !marcada;
            return (
              <label
                key={p.id}
                className={`flex gap-3 rounded-xl border p-3.5 text-sm transition ${
                  desabilitada ? 'cursor-not-allowed border-slate-100 bg-slate-50 opacity-70'
                    : marcada ? 'cursor-pointer border-[#0B2447] bg-[#0B2447]/5' : 'cursor-pointer border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  className="mt-0.5 accent-[#0B2447]"
                  checked={marcada}
                  disabled={desabilitada}
                  onChange={() => escolher(p.id)}
                />
                <span className="flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[#0B2447]">{p.nome}</span>
                    {p.padrao && (
                      <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        <Star className="w-3 h-3" /> Padrão
                      </span>
                    )}
                    {p.comprimento_minimo_pes != null && (
                      <span className="flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                        <Ruler className="w-3 h-3" /> a partir de {p.comprimento_minimo_pes.toLocaleString('pt-BR')} pés
                      </span>
                    )}
                    {estado === 'indisponivel' && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                  </span>
                  <span className="mt-0.5 block text-slate-600">{descricaoParaUsuario(p)}</span>
                  {pendente ? (
                    <span className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                      <Clock className="w-3.5 h-3.5" /> Aguardando a conferência do comprimento
                      {solicitada?.em ? ` (pedido em ${formatarDataHora(solicitada.em)})` : ''}. Até lá, vale a atual.
                    </span>
                  ) : motivo ? (
                    <span className={`mt-1.5 block text-xs ${estado === 'conferencia' ? 'text-amber-700' : 'text-slate-500'}`}>{motivo}</span>
                  ) : null}
                </span>
              </label>
            );
          })}
        </div>
      )}

      {!herdando && pico.length > 0 && !(pico.length === 1 && selecionada?.id === pico[0].id) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-sm">
          <label className="flex items-start gap-2.5">
            <input
              type="checkbox"
              className="mt-0.5 accent-[#0B2447]"
              checked={!!valor.picoId}
              onChange={(e) => onChange({ ...valor, picoId: e.target.checked ? pico.find((p) => p.id !== valor.politicaId)?.id ?? null : null })}
            />
            <span>
              <span className="flex items-center gap-1.5 font-semibold text-[#0B2447]">
                <CalendarRange className="w-4 h-4" /> Usar uma política mais rígida nas datas de pico
              </span>
              <span className="block text-xs text-slate-600 mt-0.5">
                Nas datas de alta procura definidas pela Boatzy, as reservas novas seguem a política escolhida aqui — vale
                para qualquer embarcação.
              </span>
            </span>
          </label>
          {valor.picoId && pico.length > 1 && (
            <select
              className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              value={valor.picoId}
              onChange={(e) => onChange({ ...valor, picoId: e.target.value })}
            >
              {pico.filter((p) => p.id !== valor.politicaId).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          )}
          {valor.picoId && pico.length === 1 && (
            <p className="mt-2 text-xs text-slate-600">
              Nas datas de pico: <strong>{pico[0].nome}</strong> — {descricaoParaUsuario(pico[0])}
            </p>
          )}
          {proximos.length > 0 && (
            <p className="mt-2 text-xs text-slate-500">
              Próximas datas de pico: {proximos.map((p) => `${p.nome} (${formatarData(p.data_inicio, { day: '2-digit', month: '2-digit' })} a ${formatarData(p.data_fim, { day: '2-digit', month: '2-digit' })})`).join(' · ')}
            </p>
          )}
        </div>
      )}

      <p className="flex items-start gap-2 text-xs text-slate-500">
        <Info className="w-4 h-4 flex-shrink-0" />
        <span>
          A política vale só para as <strong>reservas novas</strong>; as já feitas seguem a política aceita pelo cliente.
          {modo === 'embarcacao' && passeiosQueHerdam != null && passeiosQueHerdam > 0 && (
            <> {passeiosQueHerdam === 1 ? '1 passeio desta embarcação usa' : `${passeiosQueHerdam} passeios desta embarcação usam`} esta política.</>
          )}
        </span>
      </p>
      {modo === 'embarcacao' && embarcacao?.comprimento_conferido_em && (
        <p className="flex items-center gap-1.5 text-xs text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5" /> Comprimento conferido pela equipe Boatzy.
        </p>
      )}
    </div>
  );
}

/** Resumo da escolha para a etapa Revisão. */
export function resumoPolitica(politicas: Politica[], valor: ValorPolitica, daEmbarcacao?: { nome: string } | null, solicitadaId?: string | null): string {
  if (valor.herdar) return daEmbarcacao ? `Usa a da embarcação (${daEmbarcacao.nome})` : 'Usa a da embarcação';
  const nome = politicas.find((p) => p.id === valor.politicaId)?.nome ?? '—';
  const pico = valor.picoId ? politicas.find((p) => p.id === valor.picoId)?.nome : null;
  const pedido = solicitadaId && solicitadaId === valor.politicaId ? ' (aguardando conferência)' : '';
  return `${nome}${pedido}${pico ? ` · ${pico} nas datas de pico` : ''}`;
}

/** O que a página entrega ao formulário (embarcação ou passeio) para a etapa Cancelamento. */
export type DadosCancelamentoForm = {
  politicas: Politica[];
  periodos: PeriodoPico[];
  /** Gravado hoje. Embarcação nova: a padrão. Passeio: null = usa a da embarcação. */
  atual: { politicaId: string | null; picoId: string | null };
  /** Embarcação: pedido aguardando a conferência do comprimento. */
  solicitada: { id: string; em: string | null } | null;
  /** Embarcação: quando o comprimento gravado foi conferido. */
  conferidoEm: string | null;
  /** Embarcação: passeios dela sem política própria. */
  passeiosQueHerdam?: number;
};

/**
 * Aviso da Revisão sobre a escolha (null = vale ao salvar). Política com comprimento ainda não
 * conferido vira pedido; abaixo do mínimo não pode ser salva.
 */
export function avisoEscolha(
  politicas: Politica[],
  valor: ValorPolitica,
  embarcacao: ComprimentoEmbarcacao | null,
  modo: 'embarcacao' | 'passeio',
  politicaAtualId?: string | null,
): string | null {
  if (valor.herdar || !valor.politicaId || valor.politicaId === politicaAtualId) return null;
  const opcao = opcoesDePolitica(politicas, embarcacao, { noPasseio: modo === 'passeio' }).find((o) => o.politica.id === valor.politicaId);
  if (!opcao) return 'política indisponível — escolha outra.';
  if (opcao.estado === 'conferencia') return 'vale depois que a equipe Boatzy conferir o comprimento.';
  if (opcao.estado === 'indisponivel') return opcao.motivo ?? 'não disponível.';
  return null;
}

/** Embarcação do gestor com a política dela (para o passeio herdar ou validar o requisito). */
export type EmbarcacaoComPolitica = ComprimentoEmbarcacao & { id: string; politicaId: string; picoId: string | null };

/** Etapa Cancelamento do passeio. `atual.politicaId` null = usa a da embarcação. */
export type DadosCancelamentoRoteiro = {
  politicas: Politica[];
  periodos: PeriodoPico[];
  atual: { politicaId: string | null; picoId: string | null };
  embarcacoes: EmbarcacaoComPolitica[];
};

/** Estado inicial do seletor no passeio. */
export function valorInicialRoteiro(d: DadosCancelamentoRoteiro | null | undefined): ValorPolitica | null {
  if (!d) return null;
  return d.atual.politicaId
    ? { herdar: false, politicaId: d.atual.politicaId, picoId: d.atual.picoId }
    : { herdar: true, politicaId: '', picoId: null };
}

/** O que o passeio herda da embarcação escolhida (ou a padrão, sem embarcação). */
export function politicaDaEmbarcacao(d: DadosCancelamentoRoteiro, embarcacaoId: string): { nome: string; picoNome: string | null } {
  const emb = d.embarcacoes.find((e) => e.id === embarcacaoId);
  const nome = (id: string | null) => (id ? d.politicas.find((p) => p.id === id)?.nome ?? null : null);
  if (!emb) return { nome: `${nome(d.politicas.find((p) => p.padrao)?.id ?? null) ?? 'Padrão'} (padrão — sem embarcação vinculada)`, picoNome: null };
  return { nome: nome(emb.politicaId) ?? '—', picoNome: nome(emb.picoId) };
}
