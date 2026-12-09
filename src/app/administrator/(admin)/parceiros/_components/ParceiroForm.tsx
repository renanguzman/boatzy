'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Handshake, Link2, Percent, Landmark, ChevronRight, Loader2, AlertCircle, CheckCircle, Copy, Check, Info,
} from 'lucide-react';
import { criarParceiro, atualizarParceiro, pesquisarGestoresVinculo, pesquisarMarinheirosVinculo, type ParceiroPayload } from '../actions';
import BuscaVinculo from './BuscaVinculo';
import { TIPOS_CHAVE_PIX } from '@/lib/recebimento-tipos';
import {
  BASE_COMISSAO_PERCENTUAL, REGRA_ABATIMENTO_COMISSAO, ROTULO_COMISSAO_TIPO, exemploComissao, resumoComissao,
  type RegraComissao,
} from '@/lib/parceiros';
import { maskCpfCnpj } from '@/lib/validators';
import type { OpcaoVinculo } from '../_lib/opcoes-vinculo';
import type { ParceiroComissaoTipo, PixTipoChave } from '@/types/supabase';

const inputCls = `w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800
  placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B2447]/20
  focus:border-[#0B2447]/40 transition bg-white`;
const selectCls = `${inputCls} appearance-none cursor-pointer`;

function SectionCard({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm">
      {/* Sem overflow-hidden no cartão: a lista do combobox precisa poder sair dele. */}
      <div className="flex items-center gap-2.5 px-6 py-4 border-b border-slate-100 bg-slate-50/50 rounded-t-2xl">
        <Icon className="w-4 h-4 text-[#0B2447]" />
        <h2 className="text-sm font-bold text-[#0B2447] tracking-wide uppercase">{title}</h2>
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

export type ParceiroInicial = {
  id: string;
  nome: string;
  codigo: string;
  ativo: boolean;
  gestorId: string | null;
  equipeMembroId: string | null;
  comissaoTipo: ParceiroComissaoTipo;
  comissaoValor: number | null;
  pixTipoChave: PixTipoChave | null;
  pixChave: string | null;
  titularNome: string | null;
  titularDocumento: string | null;
  observacao: string | null;
  indicacoes: number;
};

type FormState = {
  nome: string;
  ativo: boolean;
  gestorId: string;
  equipeMembroId: string;
  comissaoTipo: ParceiroComissaoTipo;
  comissaoValor: string;
  pixTipoChave: PixTipoChave;
  pixChave: string;
  titularNome: string;
  titularDocumento: string;
  observacao: string;
};

function estadoInicial(p?: ParceiroInicial): FormState {
  return {
    nome: p?.nome ?? '',
    ativo: p?.ativo ?? true,
    gestorId: p?.gestorId ?? '',
    equipeMembroId: p?.equipeMembroId ?? '',
    // Padrão: taxa fixa.
    comissaoTipo: p?.comissaoTipo ?? 'fixa',
    comissaoValor: p?.comissaoValor != null ? String(p.comissaoValor) : '',
    pixTipoChave: p?.pixTipoChave ?? 'cpf',
    pixChave: p?.pixChave ?? '',
    titularNome: p?.titularNome ?? '',
    titularDocumento: p?.titularDocumento ? maskCpfCnpj(p.titularDocumento) : '',
    observacao: p?.observacao ?? '',
  };
}

type Props = {
  /** Vínculo já salvo (edição) — só os rótulos; as listas são buscadas ao digitar. */
  gestorInicial?: OpcaoVinculo | null;
  marinheiroInicial?: OpcaoVinculo | null;
  /** Comissão padrão global (Taxas → Taxas de Parceiros) — vale quando o parceiro não tem comissão própria. */
  comissaoPadrao: RegraComissao;
  parceiro?: ParceiroInicial; // presente = modo edição
};

export default function ParceiroForm({ gestorInicial = null, marinheiroInicial = null, comissaoPadrao, parceiro }: Props) {
  const router = useRouter();
  const editando = !!parceiro;

  const [form, setForm] = useState<FormState>(estadoInicial(parceiro));
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiado, setCopiado] = useState(false);

  function setField<K extends keyof FormState>(k: K, v: FormState[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  const [gestorSel, setGestorSel] = useState<OpcaoVinculo | null>(gestorInicial);
  const [marinheiroSel, setMarinheiroSel] = useState<OpcaoVinculo | null>(marinheiroInicial);

  function handleGestor(o: OpcaoVinculo | null) {
    setGestorSel(o);
    setForm((f) => ({ ...f, gestorId: o?.id ?? '' }));
    // Trocar o gestor descarta um marinheiro que não seja da equipe dele.
    if (marinheiroSel && marinheiroSel.gestorId !== o?.id) {
      setMarinheiroSel(null);
      setForm((f) => ({ ...f, equipeMembroId: '' }));
    }
  }

  // Escolher o marinheiro já seleciona o gestor dono dele.
  function handleMarinheiro(o: OpcaoVinculo | null) {
    setMarinheiroSel(o);
    setForm((f) => ({ ...f, equipeMembroId: o?.id ?? '' }));
    if (o?.gestorId && o.gestorId !== gestorSel?.id) {
      setForm((f) => ({ ...f, gestorId: o.gestorId! }));
      // Rótulo do gestor dono: o subtítulo traz "Equipe de {nome}".
      setGestorSel({ id: o.gestorId, titulo: o.subtitulo.replace(/^Equipe de /, ''), subtitulo: 'Gestor da equipe' });
    }
  }

  async function copiarCodigo() {
    if (!parceiro) return;
    try {
      await navigator.clipboard.writeText(parceiro.codigo);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1500);
    } catch { /* sem permissão de área de transferência */ }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setFeedback(null);
    setSubmitting(true);

    const payload: ParceiroPayload = {
      nome: form.nome,
      gestorId: form.gestorId || null,
      equipeMembroId: form.equipeMembroId || null,
      comissaoTipo: form.comissaoTipo,
      comissaoValor: form.comissaoValor,
      pixTipoChave: form.pixTipoChave,
      pixChave: form.pixChave,
      titularNome: form.titularNome,
      titularDocumento: form.titularDocumento,
      observacao: form.observacao,
      ativo: form.ativo,
    };

    const result = editando ? await atualizarParceiro(parceiro!.id, payload) : await criarParceiro(payload);
    if (!result.ok) {
      setFeedback({ type: 'error', msg: result.error });
      setSubmitting(false);
      return;
    }

    setFeedback({
      type: 'success',
      msg: editando ? 'Parceiro atualizado com sucesso!' : `Parceiro cadastrado! Código gerado: ${result.codigo}`,
    });
    setSubmitting(false);
    setTimeout(() => router.push('/administrator/parceiros'), editando ? 1200 : 2200);
  }

  const percentual = form.comissaoTipo === 'percentual';
  const valorDigitado = Number(form.comissaoValor.replace(',', '.'));
  const temValor = form.comissaoValor.trim() !== '' && Number.isFinite(valorDigitado);
  // Regra que vai valer: a própria (se preenchida) ou o padrão global.
  const regraEfetiva: RegraComissao = temValor ? { tipo: form.comissaoTipo, valor: valorDigitado } : comissaoPadrao;
  const exemplo = exemploComissao(regraEfetiva);
  const padraoTexto = comissaoPadrao.valor != null
    ? `${resumoComissao(comissaoPadrao.tipo, comissaoPadrao.valor)} (${comissaoPadrao.tipo === 'fixa' ? 'taxa fixa' : '% da comissão do Boatzy'})`
    : null;
  const tipoPix = TIPOS_CHAVE_PIX.find((t) => t.valor === form.pixTipoChave);

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">

      {/* ── Identificação ───────────────────────────────────────────────── */}
      <SectionCard icon={Handshake} title="Identificação">
        <div className="grid grid-cols-1 gap-5">
          <Field label="Nome do parceiro" required>
            <input
              className={inputCls}
              placeholder="ex: Marina X"
              maxLength={120}
              value={form.nome}
              onChange={(e) => setField('nome', e.target.value)}
              required
            />
          </Field>

          {parceiro && (
            <Field label="Código do parceiro" hint="Gerado pelo sistema e não pode ser alterado. É o que o cliente digita em “Indicação”.">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-mono text-base font-bold tracking-widest text-[#0B2447]">
                  {parceiro.codigo}
                </span>
                <button
                  type="button"
                  onClick={copiarCodigo}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                >
                  {copiado ? <><Check className="w-3.5 h-3.5 text-emerald-600" /> Copiado</> : <><Copy className="w-3.5 h-3.5" /> Copiar</>}
                </button>
                <span className="text-xs text-slate-400">
                  {parceiro.indicacoes} {parceiro.indicacoes === 1 ? 'reserva indicada' : 'reservas indicadas'}
                </span>
              </div>
            </Field>
          )}

          <label className="flex items-center gap-3 cursor-pointer w-fit">
            <button
              type="button"
              role="switch"
              aria-checked={form.ativo}
              onClick={() => setField('ativo', !form.ativo)}
              className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors ${form.ativo ? 'bg-emerald-500' : 'bg-slate-300'}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${form.ativo ? 'translate-x-4' : 'translate-x-0.5'}`} />
            </button>
            <span className="text-sm font-medium text-slate-700">{form.ativo ? 'Ativo' : 'Desativado'}</span>
          </label>
          {!form.ativo && (
            <p className="-mt-3 text-xs text-slate-400">
              Parceiro desativado não é aceito em novas reservas; as indicações anteriores continuam registradas.
            </p>
          )}
        </div>
      </SectionCard>

      {/* ── Vínculo ─────────────────────────────────────────────────────── */}
      <SectionCard icon={Link2} title="Vínculo (opcional)">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="Gestor" hint="O parceiro não pode usar o próprio código nas reservas.">
            <BuscaVinculo
              valor={gestorSel}
              onChange={handleGestor}
              buscar={pesquisarGestoresVinculo}
              placeholder="Buscar gestor por nome ou e-mail…"
              vazio="Nenhum gestor encontrado."
            />
          </Field>

          <Field label="Marinheiro" hint={marinheiroSel ? marinheiroSel.subtitulo + '.' : gestorSel ? `Mostrando só a equipe de ${gestorSel.titulo}.` : 'Membro da equipe com função de marinheiro.'}>
            <BuscaVinculo
              valor={marinheiroSel}
              onChange={handleMarinheiro}
              buscar={(q) => pesquisarMarinheirosVinculo(q, gestorSel?.id ?? null)}
              dependencia={gestorSel?.id ?? null}
              placeholder="Buscar marinheiro pelo nome…"
              vazio="Nenhum marinheiro encontrado."
            />
          </Field>
        </div>
      </SectionCard>

      {/* ── Comissão ────────────────────────────────────────────────────── */}
      <SectionCard icon={Percent} title="Comissão do parceiro">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="Tipo de comissão" required>
            <div className="grid grid-cols-2 gap-2">
              {(['fixa', 'percentual'] as const).map((tipo) => (
                <button
                  key={tipo}
                  type="button"
                  aria-pressed={form.comissaoTipo === tipo}
                  onClick={() => setField('comissaoTipo', tipo)}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                    form.comissaoTipo === tipo
                      ? 'border-[#0B2447] bg-[#0B2447] text-white'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {ROTULO_COMISSAO_TIPO[tipo]}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-400">Padrão: taxa fixa por reserva.</p>
          </Field>

          <Field
            label={percentual ? 'Porcentagem da comissão do Boatzy (%)' : 'Valor por reserva (R$)'}
            hint={padraoTexto
              ? `Em branco = usa o padrão global: ${padraoTexto}.`
              : 'Em branco = usa o padrão global, que ainda não foi definido (Taxas → Taxas de Parceiros).'}
          >
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400 font-medium">{percentual ? '%' : 'R$'}</span>
              <input
                className={`${inputCls} pl-10`}
                type="number"
                min="0"
                max={percentual ? 100 : undefined}
                step="0.01"
                placeholder="padrão global"
                value={form.comissaoValor}
                onChange={(e) => setField('comissaoValor', e.target.value)}
              />
            </div>
          </Field>
        </div>

        <div className="mt-4 flex gap-2.5 rounded-xl bg-sky-50 border border-sky-100 px-4 py-3 text-xs text-sky-800">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            {percentual ? <p><strong>{BASE_COMISSAO_PERCENTUAL}</strong></p> : null}
            <p>{REGRA_ABATIMENTO_COMISSAO}</p>
            {exemplo && <p className="font-medium">{exemplo}</p>}
            <p>Quando a comissão do Boatzy na reserva for menor que a do parceiro, o admin será avisado.</p>
          </div>
        </div>
      </SectionCard>

      {/* ── Pix ─────────────────────────────────────────────────────────── */}
      <SectionCard icon={Landmark} title="Dados para depósito (Pix)">
        <p className="mb-4 text-xs text-slate-400">
          Opcional agora, mas necessário para pagar a comissão. Preencha todos os campos ou deixe em branco.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="Tipo da chave">
            <select className={selectCls} value={form.pixTipoChave} onChange={(e) => setField('pixTipoChave', e.target.value as PixTipoChave)}>
              {TIPOS_CHAVE_PIX.map((t) => <option key={t.valor} value={t.valor}>{t.rotulo}</option>)}
            </select>
          </Field>
          <Field label="Chave Pix">
            <input
              className={inputCls}
              placeholder={tipoPix?.dica}
              value={form.pixChave}
              onChange={(e) => setField('pixChave', e.target.value)}
            />
          </Field>
          <Field label="Nome do titular">
            <input className={inputCls} maxLength={120} value={form.titularNome} onChange={(e) => setField('titularNome', e.target.value)} />
          </Field>
          <Field label="CPF/CNPJ do titular">
            <input
              className={inputCls}
              inputMode="numeric"
              placeholder="000.000.000-00"
              value={form.titularDocumento}
              onChange={(e) => setField('titularDocumento', maskCpfCnpj(e.target.value))}
            />
          </Field>
        </div>

        <div className="mt-5">
          <Field label="Observação" hint="Nota interna — não aparece para o cliente.">
            <textarea
              className={`${inputCls} min-h-20`}
              maxLength={500}
              value={form.observacao}
              onChange={(e) => setField('observacao', e.target.value)}
            />
          </Field>
        </div>
      </SectionCard>

      {feedback && (
        <div className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm ${
          feedback.type === 'error' ? 'bg-red-50 border border-red-200 text-red-700' : 'bg-emerald-50 border border-emerald-200 text-emerald-700'
        }`}>
          {feedback.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle className="w-4 h-4 shrink-0" />}
          {feedback.msg}
        </div>
      )}

      <div className="flex items-center justify-end gap-3 pb-4">
        <button
          type="button"
          onClick={() => router.push('/administrator/parceiros')}
          disabled={submitting}
          className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={submitting || !form.nome.trim()}
          className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0B2447] hover:bg-[#0B3D91] text-white text-sm font-semibold transition shadow-md shadow-[#0B2447]/10 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting
            ? <><Loader2 className="w-4 h-4 animate-spin" /> Salvando...</>
            : <><ChevronRight className="w-4 h-4" /> {editando ? 'Salvar alterações' : 'Cadastrar parceiro'}</>}
        </button>
      </div>
    </form>
  );
}
