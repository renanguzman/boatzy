'use client';

import { useState, useTransition, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Info, ClipboardCheck, Ruler, MapPin, ImageIcon, Sparkles,
  Loader2, AlertCircle, CheckCircle, ShieldCheck, Waves, ScrollText, FileCheck2, PenLine, CalendarX2,
} from 'lucide-react';
import GaleriaImagensEditor, { itensDeImagensSalvas, type GaleriaItem } from '@/components/painel/GaleriaImagensEditor';
import { enviarFotosNovas, mensagemFalhaEnvio, MENSAGEM_SEM_FOTOS } from '@/lib/galeria-upload';
import {
  atualizarEmbarcacao,
  atualizarComodidades,
  atualizarEquipamentosSeguranca,
  atualizarAcessorios,
  excluirImagem,
  atualizarImagens,
  atualizarPoliticaCancelamento,
  type AtualizarEmbarcacaoPayload,
} from '../actions';
import SeletorPolitica, {
  avisoEscolha, resumoPolitica, type DadosCancelamentoForm, type ValorPolitica,
} from '@/components/painel/cancelamento/SeletorPolitica';
import {
  salvarImagem,
  getMunicipiosByEstado,
  type DadosCopiaDetalhes,
  type DadosCopiaLocalizacao,
} from '../../../novo/actions';
import MapaPicker from '../../../novo/_components/MapaPicker';
import RegrasInput from '@/components/painel/RegrasInput';
import { normalizarRegras } from '@/lib/embarcacao-regras';
import type { EmbarcacaoStatus, ModalidadeCapitao } from '@/types/supabase';
import ConfirmarNovaAnaliseModal from '@/components/publicacao/ConfirmarNovaAnaliseModal';
import { COMPRIMENTO_UNIDADES, type ComprimentoUnidade } from '@/lib/comprimento';
import PreviewPublicacaoModal from '@/components/preview/PreviewPublicacaoModal';
import BotaoPreview from '@/components/preview/BotaoPreview';
import { montarPreviewEmbarcacao } from '@/components/preview/montar';
import IndicadorEtapas from '@/components/painel/etapas/IndicadorEtapas';
import RodapeEtapas from '@/components/painel/etapas/RodapeEtapas';
import RevisaoChecklist from '@/components/painel/etapas/RevisaoChecklist';
import { useEtapas } from '@/components/painel/etapas/useEtapas';
import EmbarcacaoCard from '@/components/ui/EmbarcacaoCard';
import { ETAPAS_EMBARCACAO, ETAPA_EMB, docRevisao, revisaoEmbarcacao } from '../../../_components/etapasEmbarcacao';
import CopiarDadosEmbarcacao, { type EmbarcacaoCopiavel } from '../../../_components/CopiarDadosEmbarcacao';
import EtapaDocumentacao, {
  RASCUNHOS_VAZIOS, type DocumentosEmbarcacaoAtuais, type RascunhosEmbarcacao,
} from '../../../_components/EtapaDocumentacao';
import { enviarArquivosDosRascunhos, erroDosRascunhos, registrarRascunhos } from '../../../../documentos/_lib/rascunhos';
import AssistenteDescricao from '@/components/painel/descricao/AssistenteDescricao';
import { avisoDescricaoEmbarcacao, fatosEmbarcacao } from '../../../_components/descricaoEmbarcacao';
import { useRascunhoCadastro } from '@/lib/rascunhos/useRascunhoCadastro';
import { chaveRascunho } from '@/lib/rascunhos/armazenamento';
import AvisoRascunho from '@/components/painel/rascunho/AvisoRascunho';
import StatusRascunho from '@/components/painel/rascunho/StatusRascunho';
import { VERSAO_RASCUNHO_EMBARCACAO, embarcacaoDoRascunho, rascunhoDaEmbarcacao } from '../../../_components/rascunhoEmbarcacao';

// ─── Tipos locais ─────────────────────────────────────────────────────────────

type Tipo      = { id: string; nome: string };
type Estado    = { id: number; uf: string; nome: string };
type Municipio = { id: number; nome: string };
type Comodidade = { id: string; nome: string };
type EquipamentoSeguranca = { id: string; nome: string };
type Acessorio = { id: string; nome: string };

type EmbarcacaoData = {
  id: string;
  nome: string; descricao: string | null;
  embarcacao_tipo_id: string | null;
  status: EmbarcacaoStatus;
  modalidade_capitao: ModalidadeCapitao | null;
  capacidade: number | null; comprimento: number | null;
  comprimento_unidade: ComprimentoUnidade | null;
  quartos: number | null;
  banheiros: number | null; tripulacao: number | null;
  municipio_id: number | null; estado_id: number | null;
  latitude: number | null; longitude: number | null;
  cep: string | null; bairro: string | null; logradouro: string | null;
  logradouro_numero: string | null; complemento: string | null;
  /** Regras a bordo (`embarcacao.regras`), na ordem de exibição. */
  regras: string[];
  embarcacao_imagens: { id: string; url_imagem: string; titulo: string | null; principal: boolean; ordem: number }[];
};

type Props = {
  embarcacao: EmbarcacaoData;
  tipos: Tipo[]; estados: Estado[];
  municipiosIniciais: Municipio[];
  comodidades: Comodidade[];
  comodidadesIniciais: string[];
  equipamentosSeguranca: EquipamentoSeguranca[];
  equipamentosSegurancaIniciais: string[];
  acessorios: Acessorio[];
  acessoriosIniciais: string[];
  /** Rota de retorno após salvar/cancelar (o admin reutiliza o form com outra rota). */
  voltarHref?: string;
  /**
   * Pipeline de aprovação: true quando quem edita é o gestor e a embarcação
   * está Ativa — mudar campo sensível tira do site até nova aprovação.
   */
  avisarNovaAnalise?: boolean;
  /** Outras embarcações do gestor (sem esta) — origem do "copiar de outra embarcação" nas etapas Detalhes/Localização. */
  embarcacoesParaCopiar?: EmbarcacaoCopiavel[];
  /**
   * Etapa Documentos (só o gestor dono): documentos ativos e dados para a leitura.
   * Ausente na edição pelo admin — a etapa mostra onde ver a documentação (`hrefDocumentacao`).
   */
  documentacao?: { atuais: DocumentosEmbarcacaoAtuais; proprietarioSugerido: string };
  hrefDocumentacao?: string;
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

export default function EditarEmbarcacaoForm({
  embarcacao, tipos, estados, municipiosIniciais,
  comodidades, comodidadesIniciais,
  equipamentosSeguranca, equipamentosSegurancaIniciais,
  acessorios, acessoriosIniciais,
  voltarHref = '/painel/embarcacoes',
  avisarNovaAnalise = false,
  embarcacoesParaCopiar = [],
  documentacao,
  hrefDocumentacao,
  usuarioId,
  cancelamento,
}: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const numeroInputRef = useRef<HTMLInputElement>(null);

  // ── Form base ──────────────────────────────────────────────────────────────
  const [form, setForm] = useState<Omit<AtualizarEmbarcacaoPayload, 'municipio_id' | 'regras'> & {
    municipio_id: string; estado_id: string;
  }>({
    nome:        embarcacao.nome,
    descricao:   embarcacao.descricao   ?? '',
    embarcacao_tipo_id:      embarcacao.embarcacao_tipo_id      ?? '',
    modalidade_capitao: embarcacao.modalidade_capitao ?? 'sem_capitao',
    capacidade:  embarcacao.capacidade  != null ? String(embarcacao.capacidade)  : '',
    comprimento: embarcacao.comprimento != null ? String(embarcacao.comprimento) : '',
    comprimento_unidade: embarcacao.comprimento_unidade ?? 'm',
    quartos:     embarcacao.quartos     != null ? String(embarcacao.quartos)     : '',
    banheiros:   embarcacao.banheiros   != null ? String(embarcacao.banheiros)   : '',
    tripulacao:  embarcacao.tripulacao  != null ? String(embarcacao.tripulacao)  : '',
    estado_id:   embarcacao.estado_id   != null ? String(embarcacao.estado_id)   : '',
    municipio_id: embarcacao.municipio_id != null ? String(embarcacao.municipio_id) : '',
    latitude:    embarcacao.latitude    != null ? String(embarcacao.latitude)    : '',
    longitude:   embarcacao.longitude   != null ? String(embarcacao.longitude)   : '',
    cep:               embarcacao.cep               ?? '',
    bairro:            embarcacao.bairro            ?? '',
    logradouro:        embarcacao.logradouro         ?? '',
    logradouro_numero: embarcacao.logradouro_numero  ?? '',
    complemento:       embarcacao.complemento        ?? '',
  });

  // ── Municipios ─────────────────────────────────────────────────────────────
  const [municipios, setMunicipios]               = useState<Municipio[]>(municipiosIniciais);
  const [loadingMunicipios, setLoadingMunicipios] = useState(false);
  const [cepLoading, setCepLoading]               = useState(false);
  const [cepError,   setCepError]                 = useState<string | null>(null);

  // ── Regras a bordo (tags) ──────────────────────────────────────────────────
  const [regras, setRegras] = useState<string[]>(embarcacao.regras ?? []);

  // ── Equipamentos de segurança ──────────────────────────────────────────────
  const [equipamentosSelecionados, setEquipamentosSelecionados] = useState<string[]>(equipamentosSegurancaIniciais);

  function toggleEquipamento(id: string) {
    setEquipamentosSelecionados(prev =>
      prev.includes(id) ? prev.filter(e => e !== id) : [...prev, id],
    );
  }

  // ── Acessórios ─────────────────────────────────────────────────────────────
  const [acessoriosSelecionados, setAcessoriosSelecionados] = useState<string[]>(acessoriosIniciais);

  function toggleAcessorio(id: string) {
    setAcessoriosSelecionados(prev =>
      prev.includes(id) ? prev.filter(a => a !== id) : [...prev, id],
    );
  }

  // ── Comodidades ────────────────────────────────────────────────────────────
  const [comodidadesSelecionadas, setComodidadesSelecionadas] = useState<string[]>(comodidadesIniciais);

  function toggleComodidade(id: string) {
    setComodidadesSelecionadas(prev =>
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id],
    );
  }

  // ── Imagens (salvas + novas, na ordem da galeria) ──────────────────────────
  const [imagens, setImagens] = useState<GaleriaItem[]>(
    () => itensDeImagensSalvas(embarcacao.embarcacao_imagens),
  );

  // ── Documentos da embarcação (novos/renovados — gravados ao salvar) ─────────
  const [documentos, setDocumentos] = useState<RascunhosEmbarcacao>(RASCUNHOS_VAZIOS);

  // ── Política de cancelamento (SPEC §125) — um pedido pendente aparece como a escolha ─
  const [politica, setPolitica] = useState<ValorPolitica | null>(() => {
    const id = cancelamento?.solicitada?.id ?? cancelamento?.atual.politicaId;
    return id ? { herdar: false, politicaId: id, picoId: cancelamento?.atual.picoId ?? null } : null;
  });
  // A conferência do comprimento só vale para o comprimento que foi conferido.
  const comprimentoMudou =
    form.comprimento !== (embarcacao.comprimento != null ? String(embarcacao.comprimento) : '') ||
    form.comprimento_unidade !== (embarcacao.comprimento_unidade ?? 'm');
  const comprimentoPolitica = {
    comprimento: form.comprimento ? Number(form.comprimento) : null,
    comprimento_unidade: form.comprimento_unidade,
    comprimento_conferido_em: comprimentoMudou ? null : cancelamento?.conferidoEm ?? null,
  };

  // ── Feedback ───────────────────────────────────────────────────────────────
  const [feedback,   setFeedback]   = useState<{ type: 'error' | 'success'; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmarAnalise, setConfirmarAnalise] = useState<string[] | null>(null);

  // ── Pré-visualização (mesmo layout da página pública) ──────────────────────
  const [previewAberto, setPreviewAberto] = useState(false);

  // ── Etapas (wizard) ─────────────────────────────────────────────────────────
  const etapas = useEtapas(ETAPAS_EMBARCACAO.length, { todasVisitadas: true, ids: ETAPAS_EMBARCACAO.map(e => e.id) });

  // ── Rascunho automático neste aparelho (SPEC §107) — alterações ainda não salvas ──
  const rascunho = useRascunhoCadastro({
    chave: usuarioId ? chaveRascunho(usuarioId, 'embarcacao', embarcacao.id) : null,
    versao: VERSAO_RASCUNHO_EMBARCACAO,
    conferirServidor: true,
    ...rascunhoDaEmbarcacao({
      form, regras, equipamentos: equipamentosSelecionados, acessorios: acessoriosSelecionados,
      comodidades: comodidadesSelecionadas, imagens, documentos, politica,
    }),
    etapa: { atual: etapas.atual, visitadas: etapas.visitadas },
    aplicar: (dados, arquivos, etapa) => {
      const r = embarcacaoDoRascunho(dados, arquivos, {
        equipamentos: equipamentosSeguranca, acessorios, comodidades,
        idsImagens: new Set(embarcacao.embarcacao_imagens.map(i => i.id)),
      });
      setForm(f => ({ ...f, ...r.form }));
      setRegras(r.regras);
      setEquipamentosSelecionados(r.equipamentos);
      setAcessoriosSelecionados(r.acessorios);
      setComodidadesSelecionadas(r.comodidades);
      setImagens(r.imagens);
      setDocumentos(r.documentos);
      if (r.politica && cancelamento) setPolitica(r.politica);
      setCepError(null);
      setFeedback(null);
      const estadoId = r.form.estado_id;
      if (!estadoId) setMunicipios([]);
      else if (estadoId !== form.estado_id) void carregarMunicipios(parseInt(estadoId, 10));
      if (etapa) etapas.restaurar(etapa);
      return r.perdidos;
    },
  });
  const revisao = revisaoEmbarcacao({
    form, tipos, estados, municipios, comodidadesSelecionadas, imagens,
    documentacao: documentacao
      ? {
          inscricao: docRevisao(documentos.inscricao, documentacao.atuais.inscricao),
          dpem: docRevisao(documentos.dpem, documentacao.atuais.dpem),
        }
      : null,
    politica: cancelamento && politica
      ? {
          resumo: resumoPolitica(cancelamento.politicas, politica, null, cancelamento.solicitada?.id),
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

  // ─── Helpers de form ───────────────────────────────────────────────────────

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
      const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      const mun = muns.find(m => norm(m.nome) === norm(data.localidade ?? ''));
      if (mun) setField('municipio_id', String(mun.id));

      if (data.logradouro && data.bairro) {
        setTimeout(() => numeroInputRef.current?.focus(), 50);
      }
    } catch {
      setCepError('Erro ao consultar o CEP. Preencha manualmente.');
    } finally {
      setCepLoading(false);
    }
  }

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

  // ─── Imagens ───────────────────────────────────────────────────────────────

  function atualizarImagem(key: string, patch: Partial<GaleriaItem>) {
    setImagens(prev => prev.map(it => (it.key === key ? { ...it, ...patch } : it)));
  }

  // ─── Submit ────────────────────────────────────────────────────────────────

  /** Campos sensíveis alterados (espelha `publicacao_snapshot` — exigem nova aprovação). */
  function camposSensiveisAlterados(): string[] {
    const num = (v: number | null) => (v != null ? String(v) : '');
    const txt = (v: string | null) => (v ?? '').trim();
    const campos: string[] = [];
    if (form.nome.trim() !== embarcacao.nome.trim()) campos.push('nome');
    if (form.descricao.trim() !== txt(embarcacao.descricao)) campos.push('descricao');
    if (form.embarcacao_tipo_id !== (embarcacao.embarcacao_tipo_id ?? '')) campos.push('embarcacao_tipo_id');
    if (form.modalidade_capitao !== (embarcacao.modalidade_capitao ?? 'sem_capitao')) campos.push('modalidade_capitao');
    if (form.capacidade !== num(embarcacao.capacidade)) campos.push('capacidade');
    if (form.comprimento !== num(embarcacao.comprimento) || form.comprimento_unidade !== (embarcacao.comprimento_unidade ?? 'm')) campos.push('comprimento');
    if (form.quartos !== num(embarcacao.quartos)) campos.push('quartos');
    if (form.banheiros !== num(embarcacao.banheiros)) campos.push('banheiros');
    if (form.tripulacao !== num(embarcacao.tripulacao)) campos.push('tripulacao');
    if (
      form.municipio_id !== num(embarcacao.municipio_id) ||
      form.latitude !== num(embarcacao.latitude) || form.longitude !== num(embarcacao.longitude) ||
      form.cep.replace(/\D/g, '') !== (embarcacao.cep ?? '').replace(/\D/g, '') ||
      form.bairro.trim() !== txt(embarcacao.bairro) || form.logradouro.trim() !== txt(embarcacao.logradouro) ||
      form.logradouro_numero.trim() !== txt(embarcacao.logradouro_numero) || form.complemento.trim() !== txt(embarcacao.complemento)
    ) campos.push('localizacao');
    const idsMantidos = new Set(imagens.map(i => i.id).filter(Boolean));
    if (imagens.some(i => i.file) || embarcacao.embarcacao_imagens.some(i => !idsMantidos.has(i.id))) campos.push('fotos');
    // Regras: incluir/alterar reenvia para análise; zerar a lista não (mesma regra do snapshot no banco).
    const regrasNovas = normalizarRegras(regras);
    if (regrasNovas.length > 0 && regrasNovas.join('\n') !== (embarcacao.regras ?? []).join('\n')) campos.push('regras');
    return campos;
  }

  /** Nome e descrição: confere antes de perguntar sobre a nova análise. */
  function camposObrigatoriosOk(): boolean {
    if (!form.nome.trim()) {
      setFeedback({ type: 'error', msg: 'Informe o nome da embarcação.' });
      etapas.ir(ETAPA_EMB.informacoes);
      return false;
    }
    if (!form.descricao.trim()) {
      setFeedback({ type: 'error', msg: 'Escreva a descrição da embarcação — se preferir, toque em "Escrever com ajuda".' });
      etapas.ir(ETAPA_EMB.detalhes);
      return false;
    }
    return true;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setFeedback(null);
    if (!camposObrigatoriosOk()) return;
    if (avisarNovaAnalise) {
      const campos = camposSensiveisAlterados();
      if (campos.length > 0) { setConfirmarAnalise(campos); return; }
    }
    void salvar();
  }

  async function salvar() {
    const enviandoParaAnalise = !!confirmarAnalise;
    setConfirmarAnalise(null);
    setFeedback(null);
    if (!camposObrigatoriosOk()) return;
    if (imagens.length === 0) {
      setFeedback({ type: 'error', msg: MENSAGEM_SEM_FOTOS });
      etapas.ir(ETAPA_EMB.fotos);
      return;
    }
    const docsNovos = [documentos.inscricao, documentos.dpem];
    const erroDocs = erroDosRascunhos(docsNovos);
    if (erroDocs) {
      setFeedback({ type: 'error', msg: erroDocs });
      etapas.ir(ETAPA_EMB.documentacao);
      return;
    }
    setSubmitting(true);

    // 0. Envia as fotos novas antes de tudo: se alguma falhar, nada é salvo.
    const envio = await enviarFotosNovas({
      itens: imagens, endpoint: '/api/painel/embarcacoes/upload',
      entidadeId: embarcacao.id, atualizar: atualizarImagem,
    });
    if (envio.falhas > 0) {
      setFeedback({ type: 'error', msg: mensagemFalhaEnvio(envio.falhas) });
      etapas.ir(ETAPA_EMB.fotos);
      setSubmitting(false);
      return;
    }

    // 0b. Arquivos dos documentos novos também sobem antes (bucket privado).
    const falhaArquivoDoc = await enviarArquivosDosRascunhos(docsNovos);
    if (falhaArquivoDoc) {
      setFeedback({ type: 'error', msg: falhaArquivoDoc });
      etapas.ir(ETAPA_EMB.documentacao);
      setSubmitting(false);
      return;
    }

    // 1. Atualizar campos base
    const result = await atualizarEmbarcacao(embarcacao.id, {
      nome: form.nome, descricao: form.descricao,
      embarcacao_tipo_id: form.embarcacao_tipo_id,
      modalidade_capitao: form.modalidade_capitao as ModalidadeCapitao,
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
      setFeedback({ type: 'error', msg: result.error ?? 'Erro ao atualizar.' });
      setSubmitting(false);
      return;
    }

    // 2. Atualizar equipamentos de segurança
    await atualizarEquipamentosSeguranca(embarcacao.id, equipamentosSelecionados);

    // 3. Atualizar acessórios
    await atualizarAcessorios(embarcacao.id, acessoriosSelecionados);

    // 4. Atualizar comodidades
    await atualizarComodidades(embarcacao.id, comodidadesSelecionadas);

    // 4b. Política de cancelamento (depois do comprimento: mudar o comprimento derruba a conferência)
    let politicaSolicitada = false;
    if (cancelamento && politica?.politicaId) {
      const r = await atualizarPoliticaCancelamento(embarcacao.id, { politicaId: politica.politicaId, picoId: politica.picoId });
      if (!r.ok) {
        setFeedback({ type: 'error', msg: `Os dados foram salvos, mas a política de cancelamento não: ${r.error}` });
        etapas.ir(ETAPA_EMB.cancelamento);
        setSubmitting(false);
        return;
      }
      politicaSolicitada = r.solicitada;
    }

    // 3. Excluir as imagens salvas que saíram da galeria
    const idsMantidos = new Set(imagens.map(i => i.id).filter(Boolean));
    for (const img of embarcacao.embarcacao_imagens.filter(i => !idsMantidos.has(i.id))) {
      await excluirImagem(embarcacao.id, img.id);
    }

    // 4. Título, ordem e principal das imagens salvas (a posição na lista é a ordem)
    await atualizarImagens(
      embarcacao.id,
      imagens.flatMap((it, ordem) =>
        it.id ? [{ id: it.id, titulo: it.titulo, ordem, principal: it.principal }] : []),
    );

    // 5. Registra as fotos novas (já no storage), cada uma com a sua posição
    const falhasRegistro: string[] = [];
    for (let ordem = 0; ordem < imagens.length; ordem++) {
      const item = imagens[ordem];
      if (!item.file) continue;
      const salvo = await salvarImagem({
        embarcacaoId: embarcacao.id, urlImagem: envio.urls[item.key],
        titulo: item.titulo, principal: item.principal, ordem,
      });
      if (!salvo.ok) falhasRegistro.push(salvo.error ?? 'erro desconhecido');
    }
    if (falhasRegistro.length > 0) {
      setFeedback({
        type: 'error',
        msg: `Os dados foram salvos, mas ${falhasRegistro.length === 1 ? '1 foto não pôde ser registrada' : `${falhasRegistro.length} fotos não puderam ser registradas`} (${falhasRegistro[0]}). Recarregue a página para conferir a galeria e envie a foto novamente.`,
      });
      setSubmitting(false);
      return;
    }

    // 6. Documentos novos/renovados (arquivos já enviados no passo 0b)
    const docs = await registrarRascunhos(docsNovos, { embarcacaoId: embarcacao.id });
    if (docs.falhas.length > 0) {
      // Os gravados saem do formulário (nova tentativa não repete) e o resumo da etapa é recarregado.
      setDocumentos(d => ({
        inscricao: d.inscricao && docs.salvos.includes(d.inscricao.id) ? null : d.inscricao,
        dpem: d.dpem && docs.salvos.includes(d.dpem.id) ? null : d.dpem,
      }));
      router.refresh();
      setFeedback({ type: 'error', msg: `Os dados foram salvos, mas o documento não (${docs.falhas.join('; ')}). Confira na etapa Documentos e salve de novo.` });
      etapas.ir(ETAPA_EMB.documentacao);
      setSubmitting(false);
      return;
    }

    void rascunho.limpar();
    setFeedback({
      type: 'success',
      msg: (enviandoParaAnalise
        ? 'Alterações salvas e enviadas para análise. A embarcação volta ao site após a aprovação.'
        : 'Embarcação atualizada com sucesso!')
        + (politicaSolicitada ? ' A política de cancelamento escolhida vale depois que a equipe Boatzy conferir o comprimento.' : ''),
    });
    setTimeout(() => router.replace(voltarHref), 1200);
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <form onSubmit={handleSubmit} onKeyDown={bloquearEnter} className="space-y-6 max-w-4xl">
      <div ref={etapas.topoRef} className="scroll-mt-6">
        <IndicadorEtapas etapas={ETAPAS_EMBARCACAO} atual={etapas.atual} visitadas={etapas.visitadas} onIr={etapas.ir} />
      </div>

      <AvisoRascunho rascunho={rascunho} modo="editar" entidade="embarcação" artigo="a" />


      <div hidden={etapas.atual !== ETAPA_EMB.informacoes} className="space-y-6">
      {/* ── 1. Informações gerais ──────────────────────────────────────────── */}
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

      {/* ── 2. Especificações técnicas ─────────────────────────────────────── */}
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

      {/* ── 3. Equipamentos de segurança ──────────────────────────────────── */}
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

      {/* ── 4. Acessórios ─────────────────────────────────────────────────── */}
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

      {/* ── 5. Comodidades ────────────────────────────────────────────────── */}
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

      {/* ── Descrição — depois dos detalhes: os fatos vêm antes do texto (e alimentam o assistente) ─ */}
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

      {/* ── 6. Localização ────────────────────────────────────────────────── */}
      <SectionCard icon={MapPin} title="Localização" subtitle="Onde sua embarcação fica a maior parte do tempo">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1.5">CEP</label>
            <div className="relative max-w-xs">
              <input
                className={`${inputCls} ${cepError ? 'border-red-300 focus:ring-red-200 focus:border-red-400' : ''}`}
                placeholder="00000-000" maxLength={9}
                value={form.cep} onChange={e => handleCepChange(e.target.value)} />
              {cepLoading && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-[#0B2447]" />}
            </div>
            {cepError
              ? <p className="mt-1 text-xs text-red-500">{cepError}</p>
              : <p className="mt-1 text-xs text-slate-400">Preencha o CEP para completar o endereço automaticamente.</p>
            }
          </div>
          <Field label="Estado">
            <select className={selectCls} value={form.estado_id} onChange={e => handleEstadoChange(e.target.value)}>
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
              {loadingMunicipios && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-slate-400" />}
            </div>
          </Field>
          <Field label="Bairro">
            <input className={inputCls} placeholder="ex: Beira Mar"
              value={form.bairro} onChange={e => setField('bairro', e.target.value)} />
          </Field>
          <Field label="Logradouro">
            <input className={inputCls} placeholder="ex: Av. Atlântica"
              value={form.logradouro} onChange={e => setField('logradouro', e.target.value)} />
          </Field>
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
      {/* ── 6. Imagens ────────────────────────────────────────────────────── */}
      <SectionCard icon={ImageIcon} title="Imagens">
        <GaleriaImagensEditor
          items={imagens}
          onChange={setImagens}
          disabled={submitting}
          exemploTitulo="Proa do iate"
        />
      </SectionCard>

      </div>

      {/* ── 7. Documentos da embarcação ───────────────────────────────────── */}
      <div hidden={etapas.atual !== ETAPA_EMB.documentacao} className="space-y-6">
        {documentacao ? (
          <EtapaDocumentacao
            rascunhos={documentos}
            onChange={setDocumentos}
            atuais={documentacao.atuais}
            nomeEmbarcacao={form.nome}
            embarcacoesConhecidas={[form.nome, ...embarcacoesParaCopiar.map(e => e.nome)].filter(n => n.trim())}
            proprietarioSugerido={documentacao.proprietarioSugerido}
            onUsarNome={nome => setField('nome', nome)}
            desabilitado={submitting}
          />
        ) : (
          <SectionCard icon={FileCheck2} title="Documentos">
            <p className="text-sm text-slate-600">
              Os documentos da embarcação (TIE, seguro DPEM…) são enviados pelo gestor, no cadastro da embarcação ou no menu Documentos do painel.
            </p>
            {hrefDocumentacao && (
              <Link href={hrefDocumentacao} className="mt-3 inline-block text-sm font-semibold text-teal-700 hover:underline">
                Ver a documentação desta embarcação
              </Link>
            )}
          </SectionCard>
        )}
      </div>

      {/* ── 8. Política de cancelamento (SPEC §125) ───────────────────────── */}
      <div hidden={etapas.atual !== ETAPA_EMB.cancelamento} className="space-y-6">
        <SectionCard icon={CalendarX2} title="Política de cancelamento">
          {cancelamento && politica ? (
            <>
              <p className="mb-4 text-sm text-slate-600">
                Define quanto o cliente recebe de volta se cancelar. Todos os passeios desta embarcação seguem esta
                política, a menos que você escolha outra no próprio passeio.
              </p>
              <SeletorPolitica
                politicas={cancelamento.politicas}
                periodos={cancelamento.periodos}
                modo="embarcacao"
                valor={politica}
                onChange={setPolitica}
                embarcacao={comprimentoPolitica}
                politicaAtualId={cancelamento.atual.politicaId}
                solicitada={cancelamento.solicitada}
                passeiosQueHerdam={cancelamento.passeiosQueHerdam}
              />
            </>
          ) : (
            <p className="text-sm text-slate-600">As políticas de cancelamento ainda não estão disponíveis.</p>
          )}
        </SectionCard>
      </div>

      {/* ── 9. Revisão ───────────────────────────────────────────────────── */}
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

      {/* ── Feedback ──────────────────────────────────────────────────────── */}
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
        modo="editar"
        rotuloSalvar="Salvar alterações"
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

      {confirmarAnalise && (
        <ConfirmarNovaAnaliseModal
          campos={confirmarAnalise}
          onConfirmar={() => void salvar()}
          onCancelar={() => setConfirmarAnalise(null)}
        />
      )}
    </form>
  );
}
