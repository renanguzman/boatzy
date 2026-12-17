'use client';

import { useState, useTransition, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Info, ClipboardCheck, Ruler, MapPin, ImageIcon,
  Loader2, AlertCircle, CheckCircle, Sparkles, ShieldCheck, Waves, ScrollText, PenLine, CalendarX2,
} from 'lucide-react';
import GaleriaImagensEditor, { type GaleriaItem } from '@/components/painel/GaleriaImagensEditor';
import { enviarFotosNovas, mensagemFalhaEnvio, MENSAGEM_SEM_FOTOS } from '@/lib/galeria-upload';
import {
  criarEmbarcacao,
  salvarComodidades,
  salvarEquipamentosSeguranca,
  salvarAcessorios,
  getMunicipiosByEstado,
  type CriarEmbarcacaoPayload,
  type DadosCopiaDetalhes,
  type DadosCopiaLocalizacao,
} from '../actions';
import MapaPicker from './MapaPicker';
import { atualizarPoliticaCancelamento } from '../../[id]/editar/actions';
import SeletorPolitica, {
  avisoEscolha, resumoPolitica, type DadosCancelamentoForm, type ValorPolitica,
} from '@/components/painel/cancelamento/SeletorPolitica';
import RegrasInput from '@/components/painel/RegrasInput';
import type { ModalidadeCapitao } from '@/types/supabase';
import { COMPRIMENTO_UNIDADES, type ComprimentoUnidade } from '@/lib/comprimento';
import PreviewPublicacaoModal from '@/components/preview/PreviewPublicacaoModal';
import BotaoPreview from '@/components/preview/BotaoPreview';
import { montarPreviewEmbarcacao } from '@/components/preview/montar';
import IndicadorEtapas from '@/components/painel/etapas/IndicadorEtapas';
import RodapeEtapas from '@/components/painel/etapas/RodapeEtapas';
import RevisaoChecklist from '@/components/painel/etapas/RevisaoChecklist';
import { useEtapas } from '@/components/painel/etapas/useEtapas';
import EmbarcacaoCard from '@/components/ui/EmbarcacaoCard';
import { ETAPAS_EMBARCACAO, ETAPA_EMB, docRevisao, revisaoEmbarcacao } from '../../_components/etapasEmbarcacao';
import CopiarDadosEmbarcacao, { type EmbarcacaoCopiavel } from '../../_components/CopiarDadosEmbarcacao';
import EtapaDocumentacao, { RASCUNHOS_VAZIOS, type RascunhosEmbarcacao } from '../../_components/EtapaDocumentacao';
import AssistenteDescricao from '@/components/painel/descricao/AssistenteDescricao';
import { avisoDescricaoEmbarcacao, fatosEmbarcacao } from '../../_components/descricaoEmbarcacao';
import { enviarArquivosDosRascunhos, erroDosRascunhos, registrarRascunhos } from '../../../documentos/_lib/rascunhos';
import { useRascunhoCadastro } from '@/lib/rascunhos/useRascunhoCadastro';
import { chaveRascunho } from '@/lib/rascunhos/armazenamento';
import AvisoRascunho from '@/components/painel/rascunho/AvisoRascunho';
import StatusRascunho from '@/components/painel/rascunho/StatusRascunho';
import { VERSAO_RASCUNHO_EMBARCACAO, embarcacaoDoRascunho, rascunhoDaEmbarcacao } from '../../_components/rascunhoEmbarcacao';

// ─── Tipos ────────────────────────────────────────────────────────────────────

type Tipo      = { id: string; nome: string };
type Estado    = { id: number; uf: string; nome: string };
type Municipio = { id: number; nome: string };

type Comodidade = { id: string; nome: string };
type EquipamentoSeguranca = { id: string; nome: string };
type Acessorio = { id: string; nome: string };

type Props = {
  tipos: Tipo[];
  estados: Estado[];
  comodidades: Comodidade[];
  equipamentosSeguranca: EquipamentoSeguranca[];
  acessorios: Acessorio[];
  /** Outras embarcações do gestor — origem do "copiar de outra embarcação" nas etapas Detalhes/Localização. */
  embarcacoesParaCopiar?: EmbarcacaoCopiavel[];
  /** Nome do gestor — proprietário sugerido no TIE (a frente do documento não traz). */
  proprietarioSugerido?: string;
  /** Usuário logado — chave do rascunho automático neste aparelho (SPEC §107). Sem ele, desligado. */
  usuarioId?: string;
  /** Etapa Cancelamento (SPEC §125). null/ausente = sem políticas cadastradas (etapa só informa). */
  cancelamento?: DadosCancelamentoForm | null;
};

// ─── Helpers de UI ────────────────────────────────────────────────────────────

const inputCls = `w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800
  placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B2447]/20
  focus:border-[#0B2447]/40 transition bg-white`;
const selectCls = `${inputCls} appearance-none cursor-pointer`;

function SectionCard({ icon: Icon, title, subtitle, children }: {
  icon: React.ElementType; title: string; subtitle?: string; children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="flex items-start gap-2.5 px-4 sm:px-6 py-4 border-b border-slate-100 bg-slate-50/50">
        <Icon className="w-4 h-4 mt-0.5 shrink-0 text-[#0B2447]" />
        <h2 className="text-sm leading-5">
          <span className="font-bold text-[#0B2447] tracking-wide uppercase">{title}</span>
          {subtitle && <span className="ml-1.5 font-normal text-slate-500">({subtitle})</span>}
        </h2>
      </div>
      <div className="p-4 sm:p-6">{children}</div>
    </div>
  );
}

function Field({ label, required, hint, className, children }: {
  label: string; required?: boolean; hint?: string; className?: string; children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────────

export default function NovaEmbarcacaoForm({
  tipos, estados, comodidades, equipamentosSeguranca, acessorios, embarcacoesParaCopiar = [], proprietarioSugerido = '',
  usuarioId,
  cancelamento,
}: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const numeroInputRef = useRef<HTMLInputElement>(null);

  // ── Form base ────────────────────────────────────────────────────────────
  const [form, setForm] = useState<Omit<CriarEmbarcacaoPayload, 'municipio_id' | 'id' | 'imagens' | 'regras'> & {
    municipio_id: string; estado_id: string;
  }>({
    nome: '', descricao: '',
    embarcacao_tipo_id: '',
    modalidade_capitao: 'com_capitao' as ModalidadeCapitao,
    capacidade: '', comprimento: '', comprimento_unidade: 'm', quartos: '', banheiros: '', tripulacao: '',
    estado_id: '', municipio_id: '',
    latitude: '', longitude: '',
    cep: '', bairro: '', logradouro: '', logradouro_numero: '', complemento: '',
  });

  // ── Municipios ────────────────────────────────────────────────────────────
  const [municipios, setMunicipios]               = useState<Municipio[]>([]);
  const [loadingMunicipios, setLoadingMunicipios] = useState(false);

  // ── CEP lookup ────────────────────────────────────────────────────────────
  const [cepLoading, setCepLoading] = useState(false);
  const [cepError,   setCepError]   = useState<string | null>(null);

  // ── Regras a bordo (tags) ────────────────────────────────────────────────
  const [regras, setRegras] = useState<string[]>([]);

  // ── Equipamentos de segurança ─────────────────────────────────────────────
  const [equipamentosSelecionados, setEquipamentosSelecionados] = useState<string[]>([]);

  function toggleEquipamento(id: string) {
    setEquipamentosSelecionados(prev =>
      prev.includes(id) ? prev.filter(e => e !== id) : [...prev, id],
    );
  }

  // ── Acessórios ───────────────────────────────────────────────────────────
  const [acessoriosSelecionados, setAcessoriosSelecionados] = useState<string[]>([]);

  function toggleAcessorio(id: string) {
    setAcessoriosSelecionados(prev =>
      prev.includes(id) ? prev.filter(a => a !== id) : [...prev, id],
    );
  }

  // ── Comodidades ──────────────────────────────────────────────────────────
  const [comodidadesSelecionadas, setComodidadesSelecionadas] = useState<string[]>([]);

  function toggleComodidade(id: string) {
    setComodidadesSelecionadas(prev =>
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id],
    );
  }

  // ── Imagens ───────────────────────────────────────────────────────────────
  const [imagens, setImagens] = useState<GaleriaItem[]>([]);

  // ── Documentos da embarcação (TIE/TIEM/PRPM e DPEM — gravados após a embarcação) ──
  const [documentos, setDocumentos] = useState<RascunhosEmbarcacao>(RASCUNHOS_VAZIOS);

  // ── Política de cancelamento (SPEC §125) — começa na padrão ──────────────────
  const [politica, setPolitica] = useState<ValorPolitica | null>(() =>
    cancelamento?.atual.politicaId ? { herdar: false, politicaId: cancelamento.atual.politicaId, picoId: null } : null);
  const comprimentoPolitica = {
    comprimento: form.comprimento ? Number(form.comprimento) : null,
    comprimento_unidade: form.comprimento_unidade,
    comprimento_conferido_em: null,
  };

  // ── Feedback ──────────────────────────────────────────────────────────────
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // ── Pré-visualização (mesmo layout da página pública) ──────────────────────
  const [previewAberto, setPreviewAberto] = useState(false);

  // Id da nova embarcação, gerado no 1º salvar e mantido nas novas tentativas (e no
  // rascunho): as fotos sobem para a pasta dela ANTES de o registro existir.
  const [novoId, setNovoId] = useState<string | null>(null);

  // ── Etapas (wizard) ─────────────────────────────────────────────────────────
  const etapas = useEtapas(ETAPAS_EMBARCACAO.length, { ids: ETAPAS_EMBARCACAO.map(e => e.id) });

  // ── Rascunho automático neste aparelho (SPEC §107) ──────────────────────────
  const rascunho = useRascunhoCadastro({
    chave: usuarioId ? chaveRascunho(usuarioId, 'embarcacao', 'novo') : null,
    versao: VERSAO_RASCUNHO_EMBARCACAO,
    ...rascunhoDaEmbarcacao({
      form, regras, equipamentos: equipamentosSelecionados, acessorios: acessoriosSelecionados,
      comodidades: comodidadesSelecionadas, imagens, documentos, politica, novoId,
    }),
    etapa: { atual: etapas.atual, visitadas: etapas.visitadas },
    aplicar: (dados, arquivos, etapa) => {
      const r = embarcacaoDoRascunho(dados, arquivos, { equipamentos: equipamentosSeguranca, acessorios, comodidades });
      setForm(f => ({ ...f, ...r.form }));
      setRegras(r.regras);
      setEquipamentosSelecionados(r.equipamentos);
      setAcessoriosSelecionados(r.acessorios);
      setComodidadesSelecionadas(r.comodidades);
      setImagens(r.imagens);
      setDocumentos(r.documentos);
      if (r.politica && cancelamento) setPolitica(r.politica);
      setNovoId(r.novoId ?? null);
      setCepError(null);
      setFeedback(null);
      const estadoId = r.form.estado_id;
      if (!estadoId) setMunicipios([]);
      else if (estadoId !== form.estado_id || municipios.length === 0) void carregarMunicipios(parseInt(estadoId, 10));
      if (etapa) etapas.restaurar(etapa);
      return r.perdidos;
    },
  });
  const revisao = revisaoEmbarcacao({
    form, tipos, estados, municipios, comodidadesSelecionadas, imagens,
    documentacao: { inscricao: docRevisao(documentos.inscricao, null), dpem: docRevisao(documentos.dpem, null) },
    politica: cancelamento && politica
      ? {
          resumo: resumoPolitica(cancelamento.politicas, politica),
          aviso: avisoEscolha(cancelamento.politicas, politica, comprimentoPolitica, 'embarcacao', cancelamento.atual.politicaId),
        }
      : null,
    ir: etapas.ir,
  });

  // Enter num campo não envia o cadastro no meio das etapas.
  function bloquearEnter(e: React.KeyboardEvent<HTMLFormElement>) {
    if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') e.preventDefault();
  }
  const previewDados = previewAberto
    ? montarPreviewEmbarcacao({
        form, tipos, estados, municipios, comodidades, comodidadesSelecionadas,
        equipamentosSeguranca, equipamentosSegurancaSelecionados: equipamentosSelecionados,
        acessorios, acessoriosSelecionados,
        regras,
        imagens,
      })
    : null;

  // ─── Helpers de form ──────────────────────────────────────────────────────

  function setField<K extends keyof typeof form>(k: K, v: typeof form[K]) {
    setForm(f => ({ ...f, [k]: v }));
  }

  async function carregarMunicipios(estadoId: number): Promise<Municipio[]> {
    setLoadingMunicipios(true);
    const data = await getMunicipiosByEstado(estadoId);
    setMunicipios(data);
    setLoadingMunicipios(false);
    return data;
  }

  function handleEstadoChange(estadoId: string) {
    setField('estado_id', estadoId);
    setField('municipio_id', '');
    setMunicipios([]);
    if (!estadoId) return;
    startTransition(() => { carregarMunicipios(parseInt(estadoId, 10)); });
  }

  async function handleCepChange(raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    const masked = digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
    setField('cep', masked);
    setCepError(null);

    if (digits.length !== 8) return;

    setCepLoading(true);
    try {
      const res  = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      if (!res.ok) throw new Error();
      const data = await res.json() as Record<string, string>;

      if (data.erro) {
        setCepError('CEP não encontrado. Verifique o número digitado ou preencha o endereço manualmente.');
        return;
      }

      if (data.logradouro) setField('logradouro', data.logradouro);
      if (data.bairro)     setField('bairro',     data.bairro);

      const estado = estados.find(e => e.uf === data.uf);
      if (!estado) return;

      setField('estado_id',   String(estado.id));
      setField('municipio_id', '');
      setMunicipios([]);

      const muns = await carregarMunicipios(estado.id);

      const norm = (s: string) =>
        s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      const localidade = norm(data.localidade ?? '');
      const mun = muns.find(m => norm(m.nome) === localidade);
      if (mun) setField('municipio_id', String(mun.id));

      // Se logradouro foi preenchido, leva o foco direto para o campo Número
      if (data.logradouro && data.bairro) {
        setTimeout(() => numeroInputRef.current?.focus(), 50);
      }
    } catch {
      setCepError('Erro ao consultar o CEP. Preencha manualmente.');
    } finally {
      setCepLoading(false);
    }
  }

  // Chamada quando o usuário sai do campo Número — usa endereço completo para maior precisão
  function geocodificarEndereco() {
    if (!form.logradouro || !form.logradouro_numero) return;
    if (typeof window === 'undefined' || !window.google?.maps?.Geocoder) return;

    const partes = [
      form.logradouro,
      form.logradouro_numero,
      form.bairro,
      form.cep.replace(/\D/g, ''),
      'Brasil',
    ].filter(Boolean).join(', ');

    const geocoder = new window.google.maps.Geocoder();
    geocoder.geocode({ address: partes }, (results, status) => {
      if (status === 'OK' && results?.[0]) {
        const loc = results[0].geometry.location;
        setField('latitude',  loc.lat().toFixed(7));
        setField('longitude', loc.lng().toFixed(7));
      }
    });
  }

  // ─── Copiar de outra embarcação (etapas Detalhes e Localização) ───────────

  function copiarDetalhes(d: DadosCopiaDetalhes) {
    setForm(f => ({
      ...f,
      capacidade: d.capacidade, tripulacao: d.tripulacao,
      comprimento: d.comprimento, comprimento_unidade: d.comprimento_unidade,
      quartos: d.quartos, banheiros: d.banheiros,
    }));
    setRegras(d.regras);
    setEquipamentosSelecionados(d.equipamentos.map(i => i.id));
    setAcessoriosSelecionados(d.acessorios.map(i => i.id));
    setComodidadesSelecionadas(d.comodidades.map(i => i.id));
  }

  async function copiarLocalizacao(d: DadosCopiaLocalizacao) {
    setCepError(null);
    setForm(f => ({
      ...f,
      cep: d.cep, estado_id: d.estado_id, municipio_id: '',
      bairro: d.bairro, logradouro: d.logradouro,
      logradouro_numero: d.logradouro_numero, complemento: d.complemento,
      latitude: d.latitude, longitude: d.longitude,
    }));
    setMunicipios([]);
    if (!d.estado_id) return;
    await carregarMunicipios(parseInt(d.estado_id, 10));
    setField('municipio_id', d.municipio_id);
  }

  // ─── Imagens ──────────────────────────────────────────────────────────────

  function atualizarImagem(key: string, patch: Partial<GaleriaItem>) {
    setImagens(prev => prev.map(it => (it.key === key ? { ...it, ...patch } : it)));
  }

  // ─── Submit ───────────────────────────────────────────────────────────────

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setFeedback(null);
    if (!form.nome.trim()) {
      setFeedback({ type: 'error', msg: 'Informe o nome da embarcação.' });
      etapas.ir(ETAPA_EMB.informacoes);
      return;
    }
    if (!form.descricao.trim()) {
      setFeedback({ type: 'error', msg: 'Escreva a descrição da embarcação — se preferir, toque em "Escrever com ajuda".' });
      etapas.ir(ETAPA_EMB.detalhes);
      return;
    }
    if (imagens.length === 0) {
      setFeedback({ type: 'error', msg: MENSAGEM_SEM_FOTOS });
      etapas.ir(ETAPA_EMB.fotos);
      return;
    }
    const erroDocs = erroDosRascunhos([documentos.inscricao, documentos.dpem]);
    if (erroDocs) {
      setFeedback({ type: 'error', msg: erroDocs });
      etapas.ir(ETAPA_EMB.documentacao);
      return;
    }
    setSubmitting(true);
    const embarcacaoIdNovo = novoId ?? crypto.randomUUID();
    if (!novoId) setNovoId(embarcacaoIdNovo);

    // 1. Envia as fotos primeiro: se alguma falhar, nada é salvo.
    const envio = await enviarFotosNovas({
      itens: imagens, endpoint: '/api/painel/embarcacoes/upload',
      entidadeId: embarcacaoIdNovo, atualizar: atualizarImagem,
    });
    if (envio.falhas > 0) {
      setFeedback({ type: 'error', msg: mensagemFalhaEnvio(envio.falhas) });
      etapas.ir(ETAPA_EMB.fotos);
      setSubmitting(false);
      return;
    }

    // 1b. Arquivos dos documentos também sobem antes (bucket privado): se falhar, nada é salvo.
    const falhaArquivoDoc = await enviarArquivosDosRascunhos([documentos.inscricao, documentos.dpem]);
    if (falhaArquivoDoc) {
      setFeedback({ type: 'error', msg: falhaArquivoDoc });
      etapas.ir(ETAPA_EMB.documentacao);
      setSubmitting(false);
      return;
    }

    // 2. Cria a embarcação já com as fotos (a ordem da lista é a da galeria).
    const result = await criarEmbarcacao({
      id: embarcacaoIdNovo,
      imagens: imagens.map((it, ordem) => ({ url: envio.urls[it.key], titulo: it.titulo, principal: it.principal, ordem })),
      nome: form.nome, descricao: form.descricao,
      embarcacao_tipo_id: form.embarcacao_tipo_id,
      modalidade_capitao: form.modalidade_capitao,
      capacidade: form.capacidade, comprimento: form.comprimento,
      comprimento_unidade: form.comprimento_unidade,
      quartos: form.quartos,
      banheiros: form.banheiros, tripulacao: form.tripulacao,
      municipio_id: form.municipio_id,
      latitude: form.latitude, longitude: form.longitude,
      cep: form.cep, bairro: form.bairro, logradouro: form.logradouro,
      logradouro_numero: form.logradouro_numero, complemento: form.complemento,
      regras,
    });

    if (!result.ok) {
      setFeedback({ type: 'error', msg: result.error });
      setSubmitting(false);
      return;
    }

    const { embarcacaoId } = result;
    // Daqui em diante o registro existe: rascunho reaberto não envia de novo (leva à edição).
    void rascunho.marcarCriado(embarcacaoId);

    // 3. Salvar equipamentos de segurança
    if (equipamentosSelecionados.length > 0) {
      await salvarEquipamentosSeguranca(embarcacaoId, equipamentosSelecionados);
    }

    // 4. Salvar acessórios
    if (acessoriosSelecionados.length > 0) {
      await salvarAcessorios(embarcacaoId, acessoriosSelecionados);
    }

    // 5. Salvar comodidades
    if (comodidadesSelecionadas.length > 0) {
      await salvarComodidades(embarcacaoId, comodidadesSelecionadas);
    }

    // 5b. Política de cancelamento (a embarcação nasce com a padrão). Falha aqui não perde o
    //     cadastro: o gestor ajusta depois na edição.
    let avisoPolitica = '';
    if (cancelamento && politica?.politicaId && (politica.politicaId !== cancelamento.atual.politicaId || politica.picoId)) {
      const r = await atualizarPoliticaCancelamento(embarcacaoId, { politicaId: politica.politicaId, picoId: politica.picoId });
      avisoPolitica = !r.ok
        ? ` A política de cancelamento não foi salva (${r.error}) — ajuste na edição da embarcação.`
        : r.solicitada ? ' A política de cancelamento escolhida vale depois que a equipe conferir o comprimento.' : '';
    }

    // 6. Documentos da embarcação (arquivos já enviados no passo 1b)
    const { falhas: falhasDocs } = await registrarRascunhos([documentos.inscricao, documentos.dpem], { embarcacaoId });
    if (falhasDocs.length > 0) {
      void rascunho.limpar();
      // A embarcação já existe: leva à edição, na etapa Documentos, para enviar de novo.
      setFeedback({
        type: 'error',
        msg: `Embarcação enviada para análise, mas o documento não foi salvo (${falhasDocs.join('; ')}). Abrindo a edição para você enviar de novo…`,
      });
      setTimeout(() => router.replace(`/painel/embarcacoes/${embarcacaoId}/editar#documentacao`), 3500);
      return;
    }

    void rascunho.limpar();
    setFeedback({
      type: 'success',
      msg: (documentos.inscricao
        ? 'Embarcação enviada para análise! A equipe Boatzy confere os dados e o documento e avisa você por e-mail.'
        : 'Embarcação salva e enviada para análise. Falta o documento (TIE): sem ele, a equipe Boatzy não consegue aprovar.')
        + avisoPolitica,
    });
    // Primeira embarcação: volta ao Início, que mostra o próximo passo.
    setTimeout(() => router.replace(embarcacoesParaCopiar.length === 0 ? '/painel' : '/painel/embarcacoes'), documentos.inscricao ? 1200 : 2500);
  }

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <form onSubmit={handleSubmit} onKeyDown={bloquearEnter} className="space-y-6 max-w-4xl">
      <div ref={etapas.topoRef} className="scroll-mt-6">
        <IndicadorEtapas etapas={ETAPAS_EMBARCACAO} atual={etapas.atual} visitadas={etapas.visitadas} onIr={etapas.ir} />
      </div>

      <AvisoRascunho rascunho={rascunho} modo="novo" entidade="embarcação" artigo="a"
        hrefCriado={id => `/painel/embarcacoes/${id}/editar`} />


      <div hidden={etapas.atual !== ETAPA_EMB.informacoes} className="space-y-6">
      {/* ── 1. Informações gerais ────────────────────────────────────────── */}
      <SectionCard icon={Info} title="Informações gerais">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="md:col-span-2">
            <Field label="Nome da embarcação" required>
              <input className={inputCls} placeholder="ex: Lancha Azul Horizon"
                value={form.nome} onChange={e => setField('nome', e.target.value)} />
            </Field>
          </div>
          <Field label="Tipo">
            <select className={selectCls} value={form.embarcacao_tipo_id}
              onChange={e => setField('embarcacao_tipo_id', e.target.value)}>
              <option value="">Selecione o tipo</option>
              {tipos.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </Field>
          <Field label="Capitão">
            <select className={selectCls} value={form.modalidade_capitao}
              onChange={e => setField('modalidade_capitao', e.target.value as ModalidadeCapitao)}>
              <option value="com_capitao">Com capitão obrigatório</option>
            </select>
          </Field>
        </div>
      </SectionCard>

      </div>

      <div hidden={etapas.atual !== ETAPA_EMB.detalhes} className="space-y-6">
      <CopiarDadosEmbarcacao etapa="detalhes" embarcacoes={embarcacoesParaCopiar} onCopiar={copiarDetalhes} />

      {/* ── 2. Especificações técnicas ───────────────────────────────────── */}
      <SectionCard icon={Ruler} title="Especificações técnicas">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-5">
          <Field label="Capacidade (pessoas)">
            <input className={inputCls} type="number" min="1" placeholder="ex: 12"
              value={form.capacidade} onChange={e => setField('capacidade', e.target.value)} />
          </Field>
          <Field label="Tripulação">
            <input className={inputCls} type="number" min="0" placeholder="ex: 3"
              value={form.tripulacao} onChange={e => setField('tripulacao', e.target.value)} />
          </Field>
          <Field label="Comprimento" className="col-span-2 md:col-span-1">
            <div className="flex rounded-xl border border-slate-200 bg-white overflow-hidden transition
              focus-within:ring-2 focus-within:ring-[#0B2447]/20 focus-within:border-[#0B2447]/40">
              <input className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-slate-800
                placeholder:text-slate-400 focus:outline-none"
                type="number" min="0" step="0.01"
                placeholder={form.comprimento_unidade === 'pes' ? 'ex: 28' : 'ex: 8.50'}
                value={form.comprimento} onChange={e => setField('comprimento', e.target.value)} />
              <select aria-label="Unidade do comprimento"
                className="shrink-0 border-l border-slate-200 bg-slate-50 pl-3 pr-2 text-sm font-medium
                  text-slate-700 cursor-pointer focus:outline-none"
                value={form.comprimento_unidade}
                onChange={e => setField('comprimento_unidade', e.target.value as ComprimentoUnidade)}>
                {COMPRIMENTO_UNIDADES.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
              </select>
            </div>
          </Field>
          <Field label="Quartos">
            <input className={inputCls} type="number" min="0" placeholder="ex: 3"
              value={form.quartos} onChange={e => setField('quartos', e.target.value)} />
          </Field>
          <Field label="Banheiros">
            <input className={inputCls} type="number" min="0" placeholder="ex: 1"
              value={form.banheiros} onChange={e => setField('banheiros', e.target.value)} />
          </Field>
        </div>
      </SectionCard>

      {/* ── Regras a bordo (definidas pelo dono; aparecem em destaque no site) ─ */}
      <SectionCard icon={ScrollText} title="Regras a bordo">
        <p className="text-xs text-slate-400 mb-4">
          Regras que os passageiros devem respeitar durante o passeio (ex.: proibido fumar, não é permitido
          levar animais). Elas aparecem em destaque na página da embarcação e dos roteiros.
        </p>
        <RegrasInput value={regras} onChange={setRegras} />
      </SectionCard>

      {/* ── 3. Equipamentos de segurança ─────────────────────────────────── */}
      {equipamentosSeguranca.length > 0 && (
        <SectionCard icon={ShieldCheck} title="Equipamentos de Segurança">
          <p className="text-xs text-slate-400 mb-4">
            Selecione os equipamentos de segurança disponíveis a bordo desta embarcação.
          </p>
          <div className="flex flex-wrap gap-2">
            {equipamentosSeguranca.map(e => {
              const ativo = equipamentosSelecionados.includes(e.id);
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => toggleEquipamento(e.id)}
                  className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition-all ${
                    ativo
                      ? 'bg-[#0B2447] text-white border-[#0B2447] shadow-sm shadow-[#0B2447]/20'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-[#0B2447]/40 hover:text-[#0B2447]'
                  }`}
                >
                  {e.nome}
                </button>
              );
            })}
          </div>
          {equipamentosSelecionados.length > 0 && (
            <p className="mt-3 text-xs text-slate-400">
              {equipamentosSelecionados.length} equipamento{equipamentosSelecionados.length > 1 ? 's' : ''} selecionado{equipamentosSelecionados.length > 1 ? 's' : ''}.
            </p>
          )}
        </SectionCard>
      )}

      {/* ── 4. Acessórios ────────────────────────────────────────────────── */}
      {acessorios.length > 0 && (
        <SectionCard icon={Waves} title="Acessórios da Embarcação">
          <p className="text-xs text-slate-400 mb-4">
            Selecione os acessórios disponíveis a bordo desta embarcação.
          </p>
          <div className="flex flex-wrap gap-2">
            {acessorios.map(a => {
              const ativo = acessoriosSelecionados.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggleAcessorio(a.id)}
                  className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition-all ${
                    ativo
                      ? 'bg-[#0B2447] text-white border-[#0B2447] shadow-sm shadow-[#0B2447]/20'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-[#0B2447]/40 hover:text-[#0B2447]'
                  }`}
                >
                  {a.nome}
                </button>
              );
            })}
          </div>
          {acessoriosSelecionados.length > 0 && (
            <p className="mt-3 text-xs text-slate-400">
              {acessoriosSelecionados.length} acessório{acessoriosSelecionados.length > 1 ? 's' : ''} selecionado{acessoriosSelecionados.length > 1 ? 's' : ''}.
            </p>
          )}
        </SectionCard>
      )}

      {/* ── 5. Comodidades ───────────────────────────────────────────────── */}
      {comodidades.length > 0 && (
        <SectionCard icon={Sparkles} title="Comodidades">
          <p className="text-xs text-slate-400 mb-4">
            Selecione as comodidades disponíveis a bordo desta embarcação.
          </p>
          <div className="flex flex-wrap gap-2">
            {comodidades.map(c => {
              const ativo = comodidadesSelecionadas.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleComodidade(c.id)}
                  className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition-all ${
                    ativo
                      ? 'bg-[#0B2447] text-white border-[#0B2447] shadow-sm shadow-[#0B2447]/20'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-[#0B2447]/40 hover:text-[#0B2447]'
                  }`}
                >
                  {c.nome}
                </button>
              );
            })}
          </div>
          {comodidadesSelecionadas.length > 0 && (
            <p className="mt-3 text-xs text-slate-400">
              {comodidadesSelecionadas.length} comodidade{comodidadesSelecionadas.length > 1 ? 's' : ''} selecionada{comodidadesSelecionadas.length > 1 ? 's' : ''}.
            </p>
          )}
        </SectionCard>
      )}

      {/* ── 6. Descrição — depois dos detalhes: os fatos vêm antes do texto (e alimentam o assistente) ─ */}
      <SectionCard icon={PenLine} title="Descrição">
        <Field label="O que o cliente vai ler sobre a embarcação" required>
          <textarea className={`${inputCls} resize-y`} rows={5}
            placeholder="Para quem ela é ideal, o que tem de especial, como é o conforto a bordo…"
            value={form.descricao} onChange={e => setField('descricao', e.target.value)} />
          <AssistenteDescricao
            alvo="embarcacao"
            valorAtual={form.descricao}
            fatos={fatosEmbarcacao({
              form, tipos, estados, municipios,
              comodidades, comodidadesSelecionadas,
              equipamentos: equipamentosSeguranca, equipamentosSelecionados,
              acessorios, acessoriosSelecionados, regras,
            })}
            aviso={avisoDescricaoEmbarcacao(form, comodidadesSelecionadas)}
            onAplicar={texto => setField('descricao', texto)}
          />
        </Field>
      </SectionCard>

      </div>

      <div hidden={etapas.atual !== ETAPA_EMB.localizacao} className="space-y-6">
      <CopiarDadosEmbarcacao etapa="localizacao" embarcacoes={embarcacoesParaCopiar} onCopiar={copiarLocalizacao} />

      {/* ── 5. Localização ──────────────────────────────────────────────── */}
      <SectionCard icon={MapPin} title="Localização" subtitle="Onde sua embarcação fica a maior parte do tempo">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

          {/* CEP — linha inteira */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1.5">CEP</label>
            <div className="relative max-w-xs">
              <input
                className={`${inputCls} ${cepError ? 'border-red-300 focus:ring-red-200 focus:border-red-400' : ''}`}
                placeholder="00000-000" maxLength={9}
                value={form.cep} onChange={e => handleCepChange(e.target.value)} />
              {cepLoading && (
                <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-[#0B2447]" />
              )}
            </div>
            {cepError
              ? <p className="mt-1 text-xs text-red-500">{cepError}</p>
              : <p className="mt-1 text-xs text-slate-400">Preencha o CEP para completar o endereço automaticamente.</p>
            }
          </div>

          {/* Estado | Município */}
          <Field label="Estado">
            <select className={selectCls} value={form.estado_id}
              onChange={e => handleEstadoChange(e.target.value)}>
              <option value="">Selecione o estado</option>
              {estados.map(e => <option key={e.id} value={e.id}>{e.nome} ({e.uf})</option>)}
            </select>
          </Field>
          <Field label="Município">
            <div className="relative">
              <select
                className={`${selectCls} ${!form.estado_id ? 'opacity-50 cursor-not-allowed' : ''}`}
                value={form.municipio_id}
                onChange={e => setField('municipio_id', e.target.value)}
                disabled={!form.estado_id || loadingMunicipios}>
                <option value="">
                  {loadingMunicipios ? 'Carregando...' : !form.estado_id ? 'Selecione o estado primeiro' : 'Selecione o município'}
                </option>
                {municipios.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
              </select>
              {loadingMunicipios && (
                <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-slate-400" />
              )}
            </div>
          </Field>

          {/* Bairro | Logradouro */}
          <Field label="Bairro">
            <input className={inputCls} placeholder="ex: Beira Mar"
              value={form.bairro} onChange={e => setField('bairro', e.target.value)} />
          </Field>
          <Field label="Logradouro">
            <input className={inputCls} placeholder="ex: Av. Atlântica"
              value={form.logradouro} onChange={e => setField('logradouro', e.target.value)} />
          </Field>

          {/* Número | Complemento */}
          <Field label="Número">
            <input ref={numeroInputRef} className={inputCls} placeholder="ex: 1500"
              value={form.logradouro_numero}
              onChange={e => setField('logradouro_numero', e.target.value)}
              onBlur={geocodificarEndereco} />
          </Field>
          <Field label="Complemento">
            <input className={inputCls} placeholder="ex: Marina Sul, Vaga 42"
              value={form.complemento} onChange={e => setField('complemento', e.target.value)} />
          </Field>

          {/* Mapa — ponto exato de atracação */}
          <div className="md:col-span-2 mt-1">
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Localização no mapa
            </label>
            <MapaPicker
              lat={form.latitude}
              lng={form.longitude}
              onChange={(lat, lng) => {
                setField('latitude', lat);
                setField('longitude', lng);
              }}
            />
          </div>

        </div>
      </SectionCard>

      </div>

      <div hidden={etapas.atual !== ETAPA_EMB.fotos} className="space-y-6">
      {/* ── 5. Imagens ──────────────────────────────────────────────────── */}
      <SectionCard icon={ImageIcon} title="Imagens">
        <GaleriaImagensEditor
          items={imagens}
          onChange={setImagens}
          disabled={submitting}
          exemploTitulo="Proa do iate"
        />
      </SectionCard>

      </div>

      {/* ── 6. Documentos da embarcação ─────────────────────────────────── */}
      <div hidden={etapas.atual !== ETAPA_EMB.documentacao} className="space-y-6">
        <EtapaDocumentacao
          rascunhos={documentos}
          onChange={setDocumentos}
          nomeEmbarcacao={form.nome}
          embarcacoesConhecidas={[form.nome, ...embarcacoesParaCopiar.map(e => e.nome)].filter(n => n.trim())}
          proprietarioSugerido={proprietarioSugerido}
          onUsarNome={nome => setField('nome', nome)}
          desabilitado={submitting}
        />
      </div>

      {/* ── 7. Política de cancelamento (SPEC §125) ───────────────────────── */}
      <div hidden={etapas.atual !== ETAPA_EMB.cancelamento} className="space-y-6">
        <SectionCard icon={CalendarX2} title="Política de cancelamento">
          {cancelamento && politica ? (
            <>
              <p className="mb-4 text-sm text-slate-600">
                Define quanto o cliente recebe de volta se cancelar. Todos os passeios desta embarcação seguem esta
                política, a menos que você escolha outra no próprio passeio. Se não souber, mantenha a padrão.
              </p>
              <SeletorPolitica
                politicas={cancelamento.politicas}
                periodos={cancelamento.periodos}
                modo="embarcacao"
                valor={politica}
                onChange={setPolitica}
                embarcacao={comprimentoPolitica}
                politicaAtualId={cancelamento.atual.politicaId}
              />
            </>
          ) : (
            <p className="text-sm text-slate-600">As políticas de cancelamento ainda não estão disponíveis.</p>
          )}
        </SectionCard>
      </div>

      {/* ── 8. Revisão ───────────────────────────────────────────────────── */}
      <div hidden={etapas.atual !== ETAPA_EMB.revisao} className="space-y-6">
        <SectionCard icon={ClipboardCheck} title="Revisão">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 sm:gap-6">
            <div className="lg:col-span-3">
              <RevisaoChecklist itens={revisao.itens} />
            </div>
            <div className="lg:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Como aparece na busca</p>
              <div inert className="select-none">
                <EmbarcacaoCard embarcacao={revisao.card} />
              </div>
              <BotaoPreview onClick={() => setPreviewAberto(true)} className="w-full mt-3" />
            </div>
          </div>
        </SectionCard>
      </div>

      {/* ── Feedback ─────────────────────────────────────────────────────── */}
      {feedback && (
        <div className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm ${
          feedback.type === 'error'
            ? 'bg-red-50 border border-red-200 text-red-700'
            : 'bg-emerald-50 border border-emerald-200 text-emerald-700'
        }`}>
          {feedback.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle className="w-4 h-4 shrink-0" />}
          {feedback.msg}
        </div>
      )}

      {/* ── Rodapé fixo ─────────────────────────────────────────────────── */}
      <RodapeEtapas
        atual={etapas.atual}
        total={ETAPAS_EMBARCACAO.length}
        labelAtual={ETAPAS_EMBARCACAO[etapas.atual].label}
        proximoLabel={etapas.ehUltima ? null : ETAPAS_EMBARCACAO[etapas.atual + 1].label}
        modo="novo"
        rotuloSalvar="Enviar para análise"
        onVoltar={etapas.anterior}
        onProximo={etapas.proxima}
        onPreview={() => setPreviewAberto(true)}
        submitting={submitting}
        podeSalvar
        status={<StatusRascunho rascunho={rascunho} />}
      />

      <PreviewPublicacaoModal
        aberto={previewAberto}
        onFechar={() => setPreviewAberto(false)}
        tipo="embarcacao"
        dados={previewDados}
      />
    </form>
  );
}
