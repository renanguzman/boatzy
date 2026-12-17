'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle, AlertTriangle, CalendarClock, CheckCircle, ChevronRight, Copy, FileText, Languages,
  Loader2, Plus, Ruler, Scale, Trash2,
} from 'lucide-react';
import { salvarPolitica, type PoliticaPayload } from '../actions';
import {
  calcularArrependimentoAte,
  calcularPrazos,
  erroFaixas,
  faixaNoInstante,
  inicioDoPasseio,
  MAX_FAIXAS,
  type Faixa,
  type RegrasPolitica,
} from '@/lib/cancelamento/regras';
import { descricaoArrependimento, descricaoRegra } from '@/lib/cancelamento/descricao';
import { formatarDataHora, hojeISO } from '@/lib/datas';
import type { Idioma } from '@/i18n/config';
import { Field, inputCls, SectionCard } from './ui';

export type PoliticaInicial = {
  id: string;
  codigo: string;
  nome: string;
  nomeEn: string | null;
  nomeEs: string | null;
  ordem: number;
  padrao: boolean;
  ativa: boolean;
  comprimentoMinimoPes: number | null;
  liberadaEmPico: boolean;
  regras: RegrasPolitica;
  descricaoUsuario: string;
  descricaoUsuarioEn: string | null;
  descricaoUsuarioEs: string | null;
};

type LinhaFaixa = { valor: string; unidade: 'h' | 'd'; percentual: string };

const IDIOMAS: { idioma: Idioma; rotulo: string }[] = [
  { idioma: 'pt-BR', rotulo: 'Português' },
  { idioma: 'en-US', rotulo: 'Inglês' },
  { idioma: 'es', rotulo: 'Espanhol' },
];

const FAIXAS_NOVA: Faixa[] = [
  { antecedencia_horas: 168, percentual: 100 },
  { antecedencia_horas: 48, percentual: 50 },
  { antecedencia_horas: 0, percentual: 0 },
];

function paraLinha(f: Faixa): LinhaFaixa {
  const dias = f.antecedencia_horas >= 24 && f.antecedencia_horas % 24 === 0;
  return {
    valor: String(dias ? f.antecedencia_horas / 24 : f.antecedencia_horas),
    unidade: dias ? 'd' : 'h',
    percentual: String(f.percentual),
  };
}

function paraFaixa(l: LinhaFaixa, ultima: boolean): Faixa {
  const v = Number(l.valor.replace(',', '.'));
  return {
    antecedencia_horas: ultima ? 0 : (l.unidade === 'd' ? v * 24 : v),
    percentual: Number(l.percentual.replace(',', '.')),
  };
}

function slug(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
}

/** 'AAAA-MM-DD' somando dias a uma data (aritmética de calendário, sem fuso). */
function somarDias(iso: string, dias: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;

export default function PoliticaForm({ inicial, emUso }: {
  inicial?: PoliticaInicial;
  /** Embarcações + passeios que usam a política (aviso de que mudanças avisam os gestores). */
  emUso?: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  const [codigo, setCodigo] = useState(inicial?.codigo ?? '');
  const [codigoEditado, setCodigoEditado] = useState(!!inicial);
  const [nome, setNome] = useState(inicial?.nome ?? '');
  const [nomeEn, setNomeEn] = useState(inicial?.nomeEn ?? '');
  const [nomeEs, setNomeEs] = useState(inicial?.nomeEs ?? '');
  const [ordem, setOrdem] = useState(String(inicial?.ordem ?? 10));
  const [padrao, setPadrao] = useState(inicial?.padrao ?? false);
  const [ativa, setAtiva] = useState(inicial?.ativa ?? true);
  const [exigeComprimento, setExigeComprimento] = useState(inicial?.comprimentoMinimoPes != null);
  const [comprimento, setComprimento] = useState(String(inicial?.comprimentoMinimoPes ?? 36));
  const [liberadaEmPico, setLiberadaEmPico] = useState(inicial?.liberadaEmPico ?? false);
  const [linhas, setLinhas] = useState<LinhaFaixa[]>((inicial?.regras.faixas ?? FAIXAS_NOVA).map(paraLinha));
  const [arrHoras, setArrHoras] = useState(String(inicial?.regras.arrependimento_horas ?? 24));
  const [arrAntecedencia, setArrAntecedencia] = useState(String(inicial?.regras.arrependimento_antecedencia_horas ?? 48));
  const [credito, setCredito] = useState<'' | 'true' | 'false'>(
    inicial?.regras.permite_credito == null ? '' : inicial.regras.permite_credito ? 'true' : 'false',
  );
  const [textos, setTextos] = useState<Record<Idioma, string>>({
    'pt-BR': inicial?.descricaoUsuario ?? '',
    'en-US': inicial?.descricaoUsuarioEn ?? '',
    es: inicial?.descricaoUsuarioEs ?? '',
  });
  // Na criação, o texto para o usuário acompanha a regra até o admin editá-lo.
  const [sincronizado, setSincronizado] = useState<Record<Idioma, boolean>>({
    'pt-BR': !inicial, 'en-US': !inicial, es: !inicial,
  });

  const faixas = useMemo(() => linhas.map((l, i) => paraFaixa(l, i === linhas.length - 1)), [linhas]);
  const regras = useMemo<RegrasPolitica>(() => ({
    faixas,
    arrependimento_horas: Number(arrHoras),
    arrependimento_antecedencia_horas: Number(arrAntecedencia),
    permite_credito: credito === '' ? null : credito === 'true',
  }), [faixas, arrHoras, arrAntecedencia, credito]);
  const erroDasFaixas = erroFaixas(faixas);
  const regraValida = !erroDasFaixas && Number.isInteger(regras.arrependimento_horas) && Number.isInteger(regras.arrependimento_antecedencia_horas);
  const regraTexto = (idioma: Idioma) => (erroDasFaixas ? '' : descricaoRegra(regras, idioma));
  const textoEfetivo = (idioma: Idioma) => (sincronizado[idioma] ? regraTexto(idioma) : textos[idioma]);

  function mudarLinha(i: number, campo: keyof LinhaFaixa, valor: string) {
    setLinhas((ls) => ls.map((l, j) => (j === i ? { ...l, [campo]: valor } : l)));
  }

  function adicionarFaixa() {
    setLinhas((ls) => {
      if (ls.length >= MAX_FAIXAS) return ls;
      const penultima = ls.length >= 2 ? paraFaixa(ls[ls.length - 2], false).antecedencia_horas : 48;
      const nova: LinhaFaixa = { valor: String(Math.max(1, Math.floor(penultima / 2))), unidade: 'h', percentual: ls[ls.length - 1].percentual };
      return [...ls.slice(0, -1), nova, ls[ls.length - 1]];
    });
  }

  function copiarRegra(idioma: Idioma) {
    setTextos((t) => ({ ...t, [idioma]: regraTexto(idioma) }));
    setSincronizado((s) => ({ ...s, [idioma]: false }));
  }

  // ─── Simulador ───
  const hoje = hojeISO();
  const [simData, setSimData] = useState(somarDias(hoje, 10));
  const [simHora, setSimHora] = useState('09:00');
  const [simPagoData, setSimPagoData] = useState(hoje);
  const [simPagoHora, setSimPagoHora] = useState('10:00');
  const [simCancData, setSimCancData] = useState(somarDias(hoje, 5));
  const [simCancHora, setSimCancHora] = useState('12:00');

  const simulacao = useMemo(() => {
    if (!regraValida || !simData || !simPagoData || !simCancData) return null;
    const inicio = inicioDoPasseio(simData, simHora);
    const pagoEm = inicioDoPasseio(simPagoData, simPagoHora);
    const cancelEm = inicioDoPasseio(simCancData, simCancHora);
    if ([inicio, pagoEm, cancelEm].some((d) => Number.isNaN(d.getTime()))) return null;
    const prazos = calcularPrazos(inicio, regras);
    const arrAte = calcularArrependimentoAte(pagoEm, inicio, prazos.arrependimento);
    const faixa = faixaNoInstante(prazos, cancelEm);
    const peloArrependimento = !!arrAte && cancelEm >= pagoEm && cancelEm <= arrAte;
    return {
      prazos,
      arrAte,
      percentual: peloArrependimento ? 100 : faixa.percentual,
      peloArrependimento,
      antesDoPagamento: cancelEm < pagoEm,
    };
  }, [regraValida, regras, simData, simHora, simPagoData, simPagoHora, simCancData, simCancHora]);

  function salvar() {
    setErro(null);
    setSucesso(null);
    if (erroDasFaixas) return setErro(erroDasFaixas);
    const payload: PoliticaPayload = {
      codigo: inicial ? undefined : codigo,
      nome,
      nomeEn,
      nomeEs,
      ordem: Number(ordem),
      padrao,
      ativa,
      comprimentoMinimoPes: exigeComprimento ? Number(comprimento.replace(',', '.')) : null,
      liberadaEmPico,
      faixas,
      arrependimentoHoras: regras.arrependimento_horas,
      arrependimentoAntecedenciaHoras: regras.arrependimento_antecedencia_horas,
      permiteCredito: regras.permite_credito,
      descricaoUsuario: textoEfetivo('pt-BR'),
      descricaoUsuarioEn: textoEfetivo('en-US'),
      descricaoUsuarioEs: textoEfetivo('es'),
    };
    startTransition(async () => {
      const r = await salvarPolitica(inicial?.id ?? null, payload);
      if (!r.ok) return setErro(r.error);
      if (!inicial) {
        router.push(`/administrator/cancelamento/${r.id}`);
        return;
      }
      setSucesso(r.novaVersao
        ? `Salvo. Versão ${r.numero} publicada — vale para as reservas novas${emUso ? ' e os gestores foram avisados' : ''}.`
        : 'Salvo. As regras e os textos não mudaram, então a versão continua a mesma.');
      router.refresh();
    });
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
      <div className="xl:col-span-3 space-y-6">
        <SectionCard icon={FileText} title="Identificação">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Nome (título)" required>
              <input
                className={inputCls}
                value={nome}
                maxLength={60}
                onChange={(e) => {
                  setNome(e.target.value);
                  if (!codigoEditado) setCodigo(slug(e.target.value));
                }}
                placeholder="Ex.: Moderada"
              />
            </Field>
            <Field
              label="Código"
              required={!inicial}
              hint={inicial ? 'Fixo depois de criada.' : 'Identificador interno: minúsculas, números e "_".'}
            >
              <input
                className={inputCls}
                value={codigo}
                disabled={!!inicial}
                maxLength={40}
                onChange={(e) => { setCodigo(e.target.value); setCodigoEditado(true); }}
              />
            </Field>
            <Field label="Nome em inglês" hint="Vazio = mostra o nome em português.">
              <input className={inputCls} value={nomeEn} maxLength={60} onChange={(e) => setNomeEn(e.target.value)} />
            </Field>
            <Field label="Nome em espanhol" hint="Vazio = mostra o nome em português.">
              <input className={inputCls} value={nomeEs} maxLength={60} onChange={(e) => setNomeEs(e.target.value)} />
            </Field>
            <Field label="Ordem de exibição" hint="Menor aparece primeiro no painel e no site.">
              <input className={inputCls} type="number" min={0} max={999} value={ordem} onChange={(e) => setOrdem(e.target.value)} />
            </Field>
            <div className="space-y-3 pt-1">
              <label className="flex items-start gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  className="mt-0.5 accent-[#0B2447]"
                  checked={padrao}
                  disabled={inicial?.padrao}
                  onChange={(e) => setPadrao(e.target.checked)}
                />
                <span>
                  <strong>Política padrão</strong>
                  <span className="block text-xs text-slate-400">
                    {inicial?.padrao
                      ? 'Para trocar, marque outra política como padrão.'
                      : 'Usada em embarcações novas e quando a escolhida não pode ser aplicada.'}
                  </span>
                </span>
              </label>
              {inicial && !inicial.ativa && (
                <label className="flex items-start gap-2.5 text-sm text-slate-700">
                  <input type="checkbox" className="mt-0.5 accent-[#0B2447]" checked={ativa} onChange={(e) => setAtiva(e.target.checked)} />
                  <span>
                    <strong>Reativar</strong>
                    <span className="block text-xs text-slate-400">Volta a aparecer para os gestores escolherem.</span>
                  </span>
                </label>
              )}
            </div>
          </div>
        </SectionCard>

        <SectionCard icon={Scale} title="Regra de reembolso">
          <p className="text-sm text-slate-500 mb-4">
            Cada faixa diz quanto do valor pago volta para o cliente conforme a antecedência do cancelamento,
            contada a partir do horário de saída do passeio. O limite é inclusivo e a última faixa vale também
            no dia, depois do início e no não comparecimento.
          </p>
          <div className="space-y-2.5">
            {linhas.map((l, i) => {
              const ultima = i === linhas.length - 1;
              return (
                <div key={i} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5 text-sm">
                  <span className="w-6 text-xs font-bold text-slate-400">{i + 1}.</span>
                  {ultima ? (
                    <span className="text-slate-600">{linhas.length === 1 ? 'Em qualquer cancelamento' : 'Com menos que isso (até o fim)'}</span>
                  ) : (
                    <>
                      <span className="text-slate-600">Com pelo menos</span>
                      <input
                        className={`${inputCls} !w-20 !py-1.5`}
                        inputMode="numeric"
                        value={l.valor}
                        onChange={(e) => mudarLinha(i, 'valor', e.target.value)}
                        aria-label={`Antecedência da faixa ${i + 1}`}
                      />
                      <select
                        className={`${inputCls} !w-24 !py-1.5`}
                        value={l.unidade}
                        onChange={(e) => mudarLinha(i, 'unidade', e.target.value)}
                        aria-label={`Unidade da faixa ${i + 1}`}
                      >
                        <option value="h">horas</option>
                        <option value="d">dias</option>
                      </select>
                      <span className="text-slate-600">de antecedência</span>
                    </>
                  )}
                  <ChevronRight className="w-4 h-4 text-slate-300" />
                  <input
                    className={`${inputCls} !w-20 !py-1.5`}
                    inputMode="decimal"
                    value={l.percentual}
                    onChange={(e) => mudarLinha(i, 'percentual', e.target.value)}
                    aria-label={`Percentual da faixa ${i + 1}`}
                  />
                  <span className="text-slate-600">% de reembolso</span>
                  {!ultima && (
                    <button
                      type="button"
                      onClick={() => setLinhas((ls) => ls.filter((_, j) => j !== i))}
                      className="ml-auto rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label={`Remover faixa ${i + 1}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={adicionarFaixa}
              disabled={linhas.length >= MAX_FAIXAS}
              className="flex items-center gap-1.5 text-sm font-semibold text-[#0B2447] hover:underline disabled:opacity-40 disabled:no-underline"
            >
              <Plus className="w-4 h-4" /> Adicionar faixa
            </button>
            <span className="text-xs text-slate-400">Até {MAX_FAIXAS} faixas</span>
          </div>
          {erroDasFaixas && (
            <p className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" /> {erroDasFaixas}
            </p>
          )}

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Arrependimento (horas após o pagamento)" hint="100% de volta nessa janela. 0 = sem arrependimento.">
              <input className={inputCls} type="number" min={0} max={168} value={arrHoras} onChange={(e) => setArrHoras(e.target.value)} />
            </Field>
            <Field label="Se faltarem pelo menos (horas)" hint="Antecedência mínima do passeio para valer o arrependimento.">
              <input className={inputCls} type="number" min={0} value={arrAntecedencia} onChange={(e) => setArrAntecedencia(e.target.value)} />
            </Field>
            <Field label="Crédito na plataforma" hint="O crédito em si chega numa fase futura.">
              <select className={inputCls} value={credito} onChange={(e) => setCredito(e.target.value as typeof credito)}>
                <option value="">Não mencionar</option>
                <option value="false">Sem opção de crédito</option>
                <option value="true">Com opção de crédito</option>
              </select>
            </Field>
          </div>
        </SectionCard>

        <SectionCard icon={Ruler} title="Requisitos">
          <div className="space-y-4">
            <label className="flex items-start gap-2.5 text-sm text-slate-700">
              <input
                type="checkbox"
                className="mt-0.5 accent-[#0B2447]"
                checked={exigeComprimento}
                onChange={(e) => setExigeComprimento(e.target.checked)}
              />
              <span>
                <strong>Exige comprimento mínimo da embarcação</strong>
                <span className="block text-xs text-slate-400">
                  O gestor só aplica depois que a equipe conferir o comprimento no documento da embarcação.
                </span>
              </span>
            </label>
            {exigeComprimento && (
              <div className="ml-6 max-w-xs">
                <Field label="Comprimento mínimo (pés)" hint="36 pés ≈ 10,97 m.">
                  <input className={inputCls} inputMode="decimal" value={comprimento} onChange={(e) => setComprimento(e.target.value)} />
                </Field>
              </div>
            )}
            <label className="flex items-start gap-2.5 text-sm text-slate-700">
              <input
                type="checkbox"
                className="mt-0.5 accent-[#0B2447]"
                checked={liberadaEmPico}
                onChange={(e) => setLiberadaEmPico(e.target.checked)}
              />
              <span>
                <strong>Liberada nas datas de pico</strong>
                <span className="block text-xs text-slate-400">
                  Qualquer embarcação pode usá-la nas datas do calendário de pico, mesmo sem cumprir o requisito.
                </span>
              </span>
            </label>
          </div>
        </SectionCard>

        <SectionCard icon={Languages} title="Descrição para o usuário do site">
          <p className="text-sm text-slate-500 mb-4">
            Texto que o cliente lê no site, no checkout e nos e-mails. Pode ser a própria regra ou uma explicação
            mais clara. Em inglês e espanhol, vazio mostra a regra gerada no idioma.
          </p>
          <div className="space-y-4">
            {IDIOMAS.map(({ idioma, rotulo }) => (
              <Field
                key={idioma}
                label={rotulo}
                required={idioma === 'pt-BR'}
                hint={sincronizado[idioma] ? 'Acompanhando a regra gerada — edite para escrever o seu texto.' : undefined}
              >
                <div className="relative">
                  <textarea
                    className={`${inputCls} min-h-[84px] pr-28`}
                    maxLength={1000}
                    value={textoEfetivo(idioma)}
                    onChange={(e) => {
                      setTextos((t) => ({ ...t, [idioma]: e.target.value }));
                      setSincronizado((s) => ({ ...s, [idioma]: false }));
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => copiarRegra(idioma)}
                    disabled={!!erroDasFaixas}
                    className="absolute right-2 top-2 flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200 disabled:opacity-40"
                  >
                    <Copy className="w-3 h-3" /> Usar a regra
                  </button>
                </div>
              </Field>
            ))}
          </div>
        </SectionCard>
      </div>

      <div className="xl:col-span-2 space-y-6">
        <SectionCard icon={FileText} title="Regra gerada">
          {erroDasFaixas ? (
            <p className="text-sm text-slate-400">Corrija as faixas para ver a regra.</p>
          ) : (
            <dl className="space-y-3 text-sm">
              {IDIOMAS.map(({ idioma, rotulo }) => (
                <div key={idioma}>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">{rotulo}</dt>
                  <dd className="text-slate-700">{regraTexto(idioma)}</dd>
                  <dd className="text-xs text-slate-500 mt-0.5">{descricaoArrependimento(regras, idioma)}</dd>
                </div>
              ))}
            </dl>
          )}
        </SectionCard>

        <SectionCard icon={CalendarClock} title="Simulador">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Passeio">
              <input className={inputCls} type="date" value={simData} onChange={(e) => setSimData(e.target.value)} />
            </Field>
            <Field label="Saída">
              <input className={inputCls} type="time" value={simHora} onChange={(e) => setSimHora(e.target.value)} />
            </Field>
            <Field label="Pagamento">
              <input className={inputCls} type="date" value={simPagoData} onChange={(e) => setSimPagoData(e.target.value)} />
            </Field>
            <Field label="Hora">
              <input className={inputCls} type="time" value={simPagoHora} onChange={(e) => setSimPagoHora(e.target.value)} />
            </Field>
            <Field label="Cancelamento">
              <input className={inputCls} type="date" value={simCancData} onChange={(e) => setSimCancData(e.target.value)} />
            </Field>
            <Field label="Hora">
              <input className={inputCls} type="time" value={simCancHora} onChange={(e) => setSimCancHora(e.target.value)} />
            </Field>
          </div>
          {simulacao && (
            <div className="mt-4 space-y-3 text-sm">
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                {simulacao.prazos.faixas.map((f, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="text-slate-600">
                      {f.ate ? `até ${formatarDataHora(f.ate)}` : 'depois disso (inclui não comparecimento)'}
                    </span>
                    <strong className="text-[#0B2447]">{pct(f.percentual)}</strong>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-slate-500">
                {simulacao.arrAte
                  ? `Arrependimento: 100% até ${formatarDataHora(simulacao.arrAte)}.`
                  : 'Arrependimento não se aplica a este pagamento.'}
              </p>
              <div className="rounded-xl bg-[#0B2447]/5 px-3 py-2.5">
                {simulacao.antesDoPagamento ? (
                  <span className="text-slate-600">Cancelamento antes do pagamento: nada a devolver.</span>
                ) : (
                  <span className="text-slate-700">
                    Cancelando em {formatarDataHora(inicioDoPasseio(simCancData, simCancHora))}:{' '}
                    <strong className="text-[#0B2447]">{pct(simulacao.percentual)}</strong> do valor pago
                    {simulacao.peloArrependimento ? ' (arrependimento)' : ''}.
                  </span>
                )}
              </div>
            </div>
          )}
        </SectionCard>

        {inicial && (emUso ?? 0) > 0 && (
          <p className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-sm text-amber-800">
            <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            Em uso por {emUso} {emUso === 1 ? 'embarcação ou passeio' : 'embarcações e passeios'}. Mudar a regra, o nome
            ou os textos publica uma versão nova: vale só para as reservas novas e os gestores são avisados.
          </p>
        )}

        {erro && (
          <p className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" /> {erro}
          </p>
        )}
        {sucesso && (
          <p className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 text-sm text-emerald-800">
            <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" /> {sucesso}
          </p>
        )}

        <button
          type="button"
          onClick={salvar}
          disabled={pending}
          className="w-full flex items-center justify-center gap-2 bg-[#0B2447] hover:bg-[#0B3D91] text-white text-sm font-semibold px-5 py-3 rounded-xl transition-colors shadow-md shadow-[#0B2447]/10 disabled:opacity-60"
        >
          {pending && <Loader2 className="w-4 h-4 animate-spin" />}
          {inicial ? 'Salvar alterações' : 'Criar política'}
        </button>
      </div>
    </div>
  );
}
