'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AlertCircle, CheckCircle2, Handshake, Loader2 } from 'lucide-react';
import { validarCodigoParceiro, type IndicacaoReserva as IndicacaoValor } from '../actions';
import { INDICACAO_OUTRO_MAX, ORIGENS_INDICACAO, normalizarCodigoParceiro } from '@/lib/parceiros';
import type { IndicacaoOrigem } from '@/types/supabase';

type EstadoCodigo =
  | { tipo: 'ocioso' }
  | { tipo: 'validando' }
  | { tipo: 'ok' }
  | { tipo: 'erro'; mensagem: string };

type Props = {
  /** Valor atual para enviar com a reserva (`null` = cliente não informou nada). */
  onChange: (valor: IndicacaoValor | null) => void;
  disabled?: boolean;
};

const TAMANHO_CODIGO = 6;

const campoCls =
  'w-full rounded-xl border border-turquesa/30 bg-white px-3.5 py-2.5 text-sm text-grafite placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-marinho/20 focus:border-marinho/40 transition disabled:bg-slate-50 disabled:text-slate-400';

/**
 * Campo opcional "Indicação" do checkout (SPEC §114): como o cliente conheceu o Boatzy.
 * "Parceiro Boatzy" pede o código e o confere na hora (só diz se existe); Instagram/Facebook/Google
 * só registram; "Outro" abre um texto livre. A atribuição final é revalidada no servidor.
 */
export default function IndicacaoReserva({ onChange, disabled }: Props) {
  const t = useTranslations('ConfirmarReserva.indicacao');
  const [origem, setOrigem] = useState<IndicacaoOrigem | ''>('');
  const [codigo, setCodigo] = useState('');
  const [outro, setOutro] = useState('');
  const [estado, setEstado] = useState<EstadoCodigo>({ tipo: 'ocioso' });
  const consulta = useRef(0);

  // Sobe o valor para o pai a cada mudança.
  useEffect(() => {
    if (!origem) onChange(null);
    else if (origem === 'parceiro') onChange({ origem, codigo });
    else if (origem === 'outro') onChange({ origem, outro });
    else onChange({ origem });
    // `onChange` é estável no pai (setState).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [origem, codigo, outro]);

  async function validar(valor: string) {
    const normalizado = normalizarCodigoParceiro(valor);
    if (!normalizado) {
      setEstado({ tipo: 'ocioso' });
      return;
    }
    const minha = ++consulta.current;
    setEstado({ tipo: 'validando' });
    const resultado = await validarCodigoParceiro(normalizado);
    if (minha !== consulta.current) return; // o cliente já mudou o código
    setEstado(resultado.ok ? { tipo: 'ok' } : { tipo: 'erro', mensagem: resultado.error });
  }

  function handleCodigo(valor: string) {
    const normalizado = normalizarCodigoParceiro(valor);
    setCodigo(normalizado);
    consulta.current++; // invalida consulta em andamento
    setEstado({ tipo: 'ocioso' });
    // Ao completar os 6 caracteres, confere sem esperar o campo perder o foco.
    if (normalizado.length === TAMANHO_CODIGO) void validar(normalizado);
  }

  function handleOrigem(valor: string) {
    setOrigem(valor as IndicacaoOrigem | '');
    consulta.current++;
    setEstado({ tipo: 'ocioso' });
    setCodigo('');
    setOutro('');
  }

  return (
    // Seção própria, em tom turquesa (o cupom é branco/cinza) para não se confundir com ele.
    <section className="mt-6 rounded-2xl border border-turquesa/30 bg-turquesa/5 p-5" aria-labelledby="indicacao-titulo">
      <div className="flex items-start gap-3 mb-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-turquesa/15 text-turquesa-escuro">
          <Handshake className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 id="indicacao-titulo" className="text-sm font-bold text-marinho">
            {t('titulo')} <span className="font-normal text-slate-500">({t('opcional')})</span>
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{t('descricao')}</p>
        </div>
      </div>
      <label htmlFor="indicacao-origem" className="sr-only">{t('titulo')}</label>
      <select
        id="indicacao-origem"
        value={origem}
        disabled={disabled}
        onChange={(e) => handleOrigem(e.target.value)}
        className={`${campoCls} cursor-pointer`}
      >
        <option value="">{t('selecione')}</option>
        {ORIGENS_INDICACAO.map((o) => (
          <option key={o} value={o}>{t(`origem.${o}`)}</option>
        ))}
      </select>

      {origem === 'parceiro' && (
        <div className="mt-2">
          <div className="relative">
            <input
              type="text"
              value={codigo}
              disabled={disabled}
              maxLength={16}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-invalid={estado.tipo === 'erro'}
              placeholder={t('codigoParceiro')}
              onChange={(e) => handleCodigo(e.target.value)}
              onBlur={() => { if (estado.tipo === 'ocioso' && codigo) void validar(codigo); }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void validar(codigo);
                }
              }}
              className={`${campoCls} pr-10 font-mono uppercase tracking-wide placeholder:font-sans placeholder:tracking-normal placeholder:normal-case ${
                estado.tipo === 'ok' ? 'border-turquesa focus:border-turquesa' : estado.tipo === 'erro' ? 'border-red-300' : ''
              }`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2" aria-hidden>
              {estado.tipo === 'validando' && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
              {estado.tipo === 'ok' && <CheckCircle2 className="h-4 w-4 text-turquesa-escuro" />}
              {estado.tipo === 'erro' && <AlertCircle className="h-4 w-4 text-red-500" />}
            </span>
          </div>
          <p className="mt-1.5 min-h-4 text-xs font-medium" role="status" aria-live="polite">
            {estado.tipo === 'validando' && <span className="text-slate-400">{t('verificando')}</span>}
            {estado.tipo === 'ok' && (
              <span className="flex items-center gap-1.5 text-turquesa-escuro">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> {t('encontrado')}
              </span>
            )}
            {estado.tipo === 'erro' && (
              <span className="flex items-center gap-1.5 text-red-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {estado.mensagem}
              </span>
            )}
          </p>
        </div>
      )}

      {origem === 'outro' && (
        <input
          type="text"
          value={outro}
          disabled={disabled}
          maxLength={INDICACAO_OUTRO_MAX}
          placeholder={t('outroPlaceholder')}
          onChange={(e) => setOutro(e.target.value)}
          className={`${campoCls} mt-2`}
        />
      )}
    </section>
  );
}
