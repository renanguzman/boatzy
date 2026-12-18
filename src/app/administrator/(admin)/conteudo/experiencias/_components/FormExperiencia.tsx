'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, CheckCircle2, ExternalLink, Eye, Globe, Loader2, Save } from 'lucide-react';
import { IDIOMAS, NOMES_IDIOMA, type Idioma } from '@/i18n/config';
import {
  LIMITES,
  META_DESCRICAO_IDEAL,
  REGIOES_PILAR,
  SEO_TITULO_IDEAL,
  errosExperiencia,
  normalizarExperiencia,
  pendenciasTraducao,
  slugificar,
  type Bloco,
  type CampoTexto,
  type DadosExperiencia,
  type ErroExperiencia,
  type ImagemRef,
  type TextosExperiencia,
} from '@/lib/experiencias/modelo';
import { salvarExperiencia } from '../actions';
import BotaoExcluirExperiencia from './BotaoExcluirExperiencia';
import CampoImagem from './CampoImagem';
import EditorBlocos, { inputCls } from './EditorBlocos';

export type ExperienciaInicial = DadosExperiencia & {
  atualizadoEm: string;
  publicadoEm: string | null;
  slugsAnteriores: string[];
};

const PT: Idioma = 'pt-BR';

function Secao({ titulo, descricao, children }: { titulo: string; descricao?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-base font-bold text-[#0B2447]">{titulo}</h2>
      {descricao && <p className="mt-0.5 text-xs text-slate-500">{descricao}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function Campo({
  rotulo,
  obrigatorio,
  dica,
  erros,
  contador,
  children,
}: {
  rotulo: string;
  obrigatorio?: boolean;
  dica?: React.ReactNode;
  erros?: string[];
  contador?: { atual: number; ideal: number };
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1 flex items-end justify-between gap-2">
        <span className="text-xs font-semibold text-slate-600">
          {rotulo}
          {obrigatorio && <span className="ml-0.5 text-red-500">*</span>}
        </span>
        {contador && (
          <span
            className={`text-[11px] tabular-nums ${
              contador.atual > contador.ideal ? 'text-amber-600' : 'text-slate-400'
            }`}
            title={`O Google costuma mostrar até ~${contador.ideal} caracteres.`}
          >
            {contador.atual}/{contador.ideal}
          </span>
        )}
      </div>
      {children}
      {dica && <p className="mt-1 text-xs text-slate-400">{dica}</p>}
      {erros?.map((m) => <p key={m} className="mt-1 text-xs text-red-600">{m}</p>)}
    </div>
  );
}

const listaDeTexto = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
const numeroOuNulo = (s: string): number | null => {
  const t = s.trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : Number.NaN;
};

/** Cadastro e edição de uma experiência (SPEC §131.3). */
export default function FormExperiencia({
  id: idInicial,
  inicial,
  proximaOrdem,
}: {
  id: string;
  inicial: ExperienciaInicial | null;
  proximaOrdem: number;
}) {
  const router = useRouter();
  const novo = !inicial;
  // Fixo: a página "nova" gera outro id a cada renderização no servidor.
  const [id] = useState(idInicial);

  const [dados, setDados] = useState<DadosExperiencia>(() => inicial ?? {
    slug: '',
    status: 'rascunho',
    ordem: proximaOrdem,
    mostrarNaHome: true,
    regioesPilar: [],
    destino: '',
    cidade: '',
    uf: 'SC',
    latitude: null,
    longitude: null,
    termosRoteiros: [],
    imagemCapa: null,
    imagemOg: null,
    textos: {},
    blocos: [],
  });
  // Campos digitados como texto livre (convertidos ao salvar).
  const [chaves, setChaves] = useState<Record<Idioma, string>>(() => {
    const r = {} as Record<Idioma, string>;
    for (const i of IDIOMAS) r[i] = (inicial?.textos[i]?.palavrasChave ?? []).join(', ');
    return r;
  });
  const [termos, setTermos] = useState(() => (inicial?.termosRoteiros ?? []).join(', '));
  const [lat, setLat] = useState(() => (inicial?.latitude ?? '').toString());
  const [lng, setLng] = useState(() => (inicial?.longitude ?? '').toString());

  const [idioma, setIdioma] = useState<Idioma>(PT);
  const [slugManual, setSlugManual] = useState(!novo);
  const [base, setBase] = useState<string | null>(inicial?.atualizadoEm ?? null);
  const [slugSalvo, setSlugSalvo] = useState<string | null>(inicial?.slug ?? null);
  const [statusSalvo, setStatusSalvo] = useState(inicial?.status ?? null);
  const [tentou, setTentou] = useState(false);
  const [erroServidor, setErroServidor] = useState<{ mensagem: string; erros: ErroExperiencia[] } | null>(null);
  const [salvoAgora, setSalvoAgora] = useState(false);
  const [salvando, iniciar] = useTransition();

  // Endereço gerado do destino (ou do título) enquanto ninguém mexeu nele.
  const tituloPt = dados.textos[PT]?.titulo ?? '';
  const slug = slugManual ? dados.slug : slugificar(dados.destino || tituloPt).slice(0, LIMITES.slug).replace(/-+$/, '');

  /** O que vai para o servidor. */
  const montar = (): DadosExperiencia => {
    const textos = { ...dados.textos };
    for (const i of IDIOMAS) {
      const lista = listaDeTexto(chaves[i]);
      if (textos[i] || lista.length) textos[i] = { ...textos[i], palavrasChave: lista };
    }
    return {
      ...dados,
      slug,
      termosRoteiros: listaDeTexto(termos),
      latitude: numeroOuNulo(lat),
      longitude: numeroOuNulo(lng),
      textos,
    };
  };
  const atual = montar();
  const normalizado = normalizarExperiencia(atual);
  const assinatura = JSON.stringify(normalizado);
  const [salvo, setSalvo] = useState<string | null>(() => (inicial ? JSON.stringify(normalizarExperiencia(inicial)) : null));
  const alterado = salvo !== assinatura && (salvo !== null || dados.blocos.length > 0 || !!tituloPt);

  // Avisa antes de sair com alterações não salvas.
  useEffect(() => {
    if (!alterado) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [alterado]);

  const errosLocais = errosExperiencia(normalizado);
  if (Number.isNaN(atual.latitude) || Number.isNaN(atual.longitude)) {
    errosLocais.unshift({ campo: 'coordenadas', mensagem: 'Latitude e longitude precisam ser números (ex.: -27.6977).' });
  }
  const erros = tentou ? [...errosLocais, ...(erroServidor?.erros ?? [])] : (erroServidor?.erros ?? []);
  const porCampo = new Map<string, string[]>();
  for (const e of erros) porCampo.set(e.campo, [...(porCampo.get(e.campo) ?? []), e.mensagem]);
  const errosDe = (campo: string) => porCampo.get(campo);

  const t = dados.textos[idioma] ?? {};
  const tPt = dados.textos[PT] ?? {};
  const ehPt = idioma === PT;
  const setTexto = (campo: CampoTexto, v: string) =>
    setDados((d) => ({ ...d, textos: { ...d.textos, [idioma]: { ...(d.textos[idioma] ?? {}), [campo]: v } } }));
  /** Campo de texto por idioma; fora do português, o original aparece como sugestão. */
  const valorTexto = (campo: CampoTexto) => (t as Partial<TextosExperiencia>)[campo] ?? '';
  const sugestao = (campo: CampoTexto, padrao?: string) => (ehPt ? padrao : tPt[campo] || padrao);
  const errosTexto = (campo: CampoTexto) => (ehPt ? errosDe(campo) : undefined);

  const pendencias = {} as Record<Idioma, number>;
  for (const i of IDIOMAS) pendencias[i] = pendenciasTraducao(normalizado, i);

  function salvar() {
    setTentou(true);
    setErroServidor(null);
    setSalvoAgora(false);
    if (errosLocais.length) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    iniciar(async () => {
      const r = await salvarExperiencia({ id, atualizadoEmBase: base, dados: normalizado });
      if (!r.ok) {
        setErroServidor({ mensagem: r.error, erros: r.erros ?? [] });
        return;
      }
      setSalvo(assinatura);
      setBase(r.atualizadoEm);
      setSlugSalvo(r.slug);
      setStatusSalvo(normalizado.status);
      setDados((d) => ({ ...d, slug: r.slug }));
      setSlugManual(true);
      setTentou(false);
      setSalvoAgora(true);
      if (novo) router.replace(`/administrator/conteudo/experiencias/${r.id}`);
    });
  }

  const tituloGoogle = (ehPt ? tPt.seoTitulo : t.seoTitulo || tPt.seoTitulo) || (ehPt ? tPt.titulo : t.titulo || tPt.titulo) || 'Título da matéria';
  const descricaoGoogle = (ehPt ? tPt.metaDescricao : t.metaDescricao || tPt.metaDescricao) || (ehPt ? tPt.resumo : t.resumo || tPt.resumo) || 'Descrição que aparece no resultado da busca.';
  const linkPagina = slugSalvo ? `/passeios/${slugSalvo}` : null;
  const publicadaNoSite = statusSalvo === 'publicado';

  return (
    <div className="p-4 pb-0 sm:p-8 sm:pb-0">
      {/* Cabeçalho */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link href="/administrator/conteudo/experiencias" className="mb-2 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#0B2447]">
            <ArrowLeft className="h-4 w-4" /> Experiências
          </Link>
          <h1 className="text-2xl font-bold text-[#0B2447] leading-tight">
            {novo ? 'Nova experiência' : tPt.titulo || 'Editar experiência'}
          </h1>
          {!novo && (
            <p className="mt-1 text-sm text-slate-500">
              {publicadaNoSite ? 'Publicada no site' : 'Rascunho — só administradores veem'}
              {inicial?.slugsAnteriores.length ? ` · endereços antigos redirecionam: ${inicial.slugsAnteriores.map((s) => `/passeios/${s}`).join(', ')}` : ''}
            </p>
          )}
        </div>
        {linkPagina && (
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={linkPagina}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              {publicadaNoSite ? <ExternalLink className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {publicadaNoSite ? 'Ver no site' : 'Pré-visualizar'}
            </a>
            <BotaoExcluirExperiencia
              id={id}
              titulo={tPt.titulo ?? ''}
              publicada={publicadaNoSite}
              aoExcluir="/administrator/conteudo/experiencias"
            />
          </div>
        )}
      </div>

      {/* Resumo dos problemas */}
      {(erroServidor || (tentou && errosLocais.length > 0)) && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p className="flex items-center gap-2 font-semibold">
            <AlertCircle className="h-4 w-4" />
            {erroServidor && !erroServidor.erros.length ? erroServidor.mensagem : 'Corrija antes de salvar:'}
          </p>
          {erros.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 pl-6">
              {[...new Set(erros.map((e) => e.mensagem))].map((m) => <li key={m}>{m}</li>)}
            </ul>
          )}
          {!ehPt && erros.length > 0 && (
            <button type="button" onClick={() => setIdioma(PT)} className="mt-2 text-xs font-semibold underline">
              Os campos obrigatórios estão em português — voltar para o português
            </button>
          )}
        </div>
      )}

      {/* Idioma */}
      <div className="mb-6 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Globe className="h-4 w-4 text-[#0B2447]" />
          <span className="mr-2 text-sm font-semibold text-[#0B2447]">Idioma dos textos:</span>
          {IDIOMAS.map((i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIdioma(i)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                idioma === i ? 'bg-[#0B2447] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {NOMES_IDIOMA[i].nome}
              {i === PT ? (
                <span className={`text-[10px] font-normal ${idioma === i ? 'text-white/70' : 'text-slate-400'}`}>obrigatório</span>
              ) : pendencias[i] > 0 ? (
                <span className={`rounded-full px-1.5 text-[10px] ${idioma === i ? 'bg-white/20' : 'bg-amber-100 text-amber-700'}`}>
                  {pendencias[i]} sem tradução
                </span>
              ) : null}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {ehPt
            ? 'O português é a versão principal (é a que o Google lê). Imagens, vídeos, destino e publicação valem para os 3 idiomas.'
            : `Traduza para ${NOMES_IDIOMA[idioma].nome}. O que ficar em branco aparece em português para quem usa o site nesse idioma — o texto original está como sugestão cinza em cada campo.`}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Secao titulo="Capa e chamada" descricao="O que aparece no topo da matéria, na home (Coleção de experiências) e na página /experiencias.">
            <Campo rotulo="Imagem de capa" obrigatorio erros={errosDe('imagemCapa')}>
              <CampoImagem
                experienciaId={id}
                valor={dados.imagemCapa}
                aoMudar={(img: ImagemRef | null) => setDados((d) => ({ ...d, imagemCapa: img }))}
                dica="Foto horizontal, de preferência com 1600 px ou mais de largura. Vale para os 3 idiomas."
              />
            </Campo>
            <Campo rotulo="Texto alternativo da capa (o que a foto mostra)" obrigatorio={ehPt} erros={errosTexto('altCapa')} dica="Lido por leitores de tela e pelo Google Imagens.">
              <input value={valorTexto('altCapa')} placeholder={sugestao('altCapa', 'Ex.: Lancha ancorada na água cristalina da Ilha do Campeche')} maxLength={LIMITES.altCapa} onChange={(e) => setTexto('altCapa', e.target.value)} className={inputCls} />
            </Campo>
            <Campo rotulo="Título da matéria" obrigatorio={ehPt} erros={errosTexto('titulo')} dica="Aparece em destaque (H1) na página e nos cards.">
              <input value={valorTexto('titulo')} placeholder={sugestao('titulo', 'Ex.: Ilha do Campeche: o Caribe brasileiro em um passeio de lancha')} maxLength={LIMITES.titulo} onChange={(e) => setTexto('titulo', e.target.value)} className={inputCls} />
            </Campo>
            <Campo rotulo="Título curto" obrigatorio={ehPt} erros={errosTexto('tituloCurto')} dica="Usado em links e na navegação (ex.: Passeio de lancha para a Ilha do Campeche).">
              <input value={valorTexto('tituloCurto')} placeholder={sugestao('tituloCurto')} maxLength={LIMITES.tituloCurto} onChange={(e) => setTexto('tituloCurto', e.target.value)} className={inputCls} />
            </Campo>
            <Campo rotulo="Resumo" obrigatorio={ehPt} erros={errosTexto('resumo')} dica="1 ou 2 frases: aparece nos cards da home, na listagem e nas páginas de passeio de lancha.">
              <textarea rows={3} value={valorTexto('resumo')} placeholder={sugestao('resumo')} maxLength={LIMITES.resumo} onChange={(e) => setTexto('resumo', e.target.value)} className={inputCls} />
            </Campo>
          </Secao>

          <Secao titulo="Conteúdo da matéria" descricao="Monte a matéria em blocos, na ordem em que aparecem. Títulos de seção (H2) organizam o texto e ajudam no Google.">
            {errosDe('blocos')?.map((m) => <p key={m} className="text-xs text-red-600">{m}</p>)}
            <EditorBlocos
              experienciaId={id}
              idioma={idioma}
              blocos={dados.blocos}
              aoMudar={(blocos: Bloco[]) => setDados((d) => ({ ...d, blocos }))}
              erros={porCampo}
            />
          </Secao>

          <Secao titulo="Google e compartilhamento (SEO)" descricao="Como a matéria aparece nas buscas e quando o link é compartilhado no WhatsApp e nas redes sociais.">
            <Campo
              rotulo="Endereço da página"
              obrigatorio
              erros={errosDe('slug')}
              dica={
                statusSalvo === 'publicado' && slugSalvo && slug !== slugSalvo
                  ? `Ao salvar, /passeios/${slugSalvo} passa a redirecionar para o novo endereço (o Google transfere a relevância).`
                  : novo && !slugManual
                    ? 'Gerado a partir do destino. Prefira palavras que as pessoas buscam (ex.: ilha-do-campeche).'
                    : 'Letras minúsculas, números e hífens. Evite mudar depois de publicada.'
              }
            >
              <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 focus-within:border-[#0B2447]">
                <span className="pl-3.5 text-sm text-slate-400 whitespace-nowrap">boatzy.app/passeios/</span>
                <input
                  value={slug}
                  maxLength={LIMITES.slug}
                  onChange={(e) => {
                    setSlugManual(true);
                    setDados((d) => ({ ...d, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') }));
                  }}
                  onBlur={() => setDados((d) => ({ ...d, slug: slugificar(d.slug) }))}
                  className="min-w-0 flex-1 rounded-r-xl bg-white px-2 py-2.5 font-mono text-sm text-slate-800 focus:outline-none"
                />
              </div>
            </Campo>

            <Campo
              rotulo="Título para o Google"
              obrigatorio={ehPt}
              erros={errosTexto('seoTitulo')}
              contador={{ atual: valorTexto('seoTitulo').length, ideal: SEO_TITULO_IDEAL }}
              dica="Comece pelo que a pessoa busca (ex.: Passeio de lancha na Ilha do Campeche | Boatzy)."
            >
              <input value={valorTexto('seoTitulo')} placeholder={sugestao('seoTitulo')} maxLength={LIMITES.seoTitulo} onChange={(e) => setTexto('seoTitulo', e.target.value)} className={inputCls} />
            </Campo>
            <Campo
              rotulo="Descrição para o Google"
              obrigatorio={ehPt}
              erros={errosTexto('metaDescricao')}
              contador={{ atual: valorTexto('metaDescricao').length, ideal: META_DESCRICAO_IDEAL }}
              dica="Um convite em 1 ou 2 frases, com o destino e o que a pessoa vai encontrar."
            >
              <textarea rows={2} value={valorTexto('metaDescricao')} placeholder={sugestao('metaDescricao')} maxLength={LIMITES.metaDescricao} onChange={(e) => setTexto('metaDescricao', e.target.value)} className={inputCls} />
            </Campo>

            {/* Prévia do resultado */}
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Prévia na busca do Google</p>
              <p className="truncate text-xs text-slate-600">boatzy.app › passeios › {slug || '…'}</p>
              <p className="mt-0.5 truncate text-lg leading-snug text-[#1a0dab]">{tituloGoogle}</p>
              <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">{descricaoGoogle}</p>
            </div>

            <Campo rotulo="Palavras-chave" dica="Separadas por vírgula: termos que as pessoas digitam no Google (ex.: passeio de lancha campeche, ilha do campeche como chegar). Até 12.">
              <input
                value={chaves[idioma]}
                placeholder={ehPt ? undefined : chaves[PT]}
                onChange={(e) => setChaves((c) => ({ ...c, [idioma]: e.target.value }))}
                className={inputCls}
              />
            </Campo>

            <Campo rotulo="Imagem para compartilhamento (opcional)" erros={errosDe('imagens')} dica="1200 × 630 px. Aparece no WhatsApp, Facebook e outras redes. Sem ela, usamos a capa.">
              <CampoImagem
                experienciaId={id}
                valor={dados.imagemOg}
                aoMudar={(img: ImagemRef | null) => setDados((d) => ({ ...d, imagemOg: img }))}
                proporcao="aspect-[1200/630]"
              />
            </Campo>
          </Secao>
        </div>

        <div className="space-y-6">
          <Secao titulo="Publicação">
            <div className="space-y-2">
              {(['rascunho', 'publicado'] as const).map((s) => (
                <label key={s} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${dados.status === s ? 'border-[#0B2447] bg-[#0B2447]/5' : 'border-slate-200'}`}>
                  <input type="radio" name="status" checked={dados.status === s} onChange={() => setDados((d) => ({ ...d, status: s }))} className="mt-0.5" />
                  <span>
                    <span className="block text-sm font-semibold text-[#0B2447]">{s === 'publicado' ? 'Publicada' : 'Rascunho'}</span>
                    <span className="block text-xs text-slate-500">
                      {s === 'publicado' ? 'Aparece no site e no Google.' : 'Fica fora do site; só administradores pré-visualizam.'}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            <label className="flex items-start gap-3 text-sm text-slate-700">
              <input type="checkbox" checked={dados.mostrarNaHome} onChange={(e) => setDados((d) => ({ ...d, mostrarNaHome: e.target.checked }))} className="mt-0.5" />
              <span>
                Mostrar na home
                <span className="block text-xs text-slate-500">Carrossel &quot;Coleção de experiências&quot;. A página /experiencias mostra todas.</span>
              </span>
            </label>
            <Campo rotulo="Ordem" dica="Menor aparece primeiro (home, /experiencias e páginas de passeio de lancha). A primeira da lista vira o destaque de /experiencias.">
              <input
                type="number"
                min={0}
                max={9999}
                value={dados.ordem}
                onChange={(e) => setDados((d) => ({ ...d, ordem: Math.max(0, Math.trunc(Number(e.target.value) || 0)) }))}
                className={inputCls}
              />
            </Campo>
            <div>
              <span className="mb-1 block text-xs font-semibold text-slate-600">Guia de destino nas páginas</span>
              {REGIOES_PILAR.map((r) => (
                <label key={r.valor} className="flex items-center gap-2 py-1 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={dados.regioesPilar.includes(r.valor)}
                    onChange={(e) =>
                      setDados((d) => ({
                        ...d,
                        regioesPilar: e.target.checked ? [...d.regioesPilar, r.valor] : d.regioesPilar.filter((x) => x !== r.valor),
                      }))
                    }
                  />
                  {r.rotulo}
                </label>
              ))}
              <p className="mt-1 text-xs text-slate-400">Lista a matéria na seção de destinos dessas páginas (links internos que ajudam o Google).</p>
            </div>
          </Secao>

          <Secao titulo="Destino" descricao="Vai para os dados estruturados (o Google entende que a matéria fala de um lugar) e para o selo de local nos cards.">
            <Campo rotulo="Destino" obrigatorio erros={errosDe('destino')}>
              <input value={dados.destino} placeholder="Ex.: Ilha do Campeche" maxLength={LIMITES.destino} onChange={(e) => setDados((d) => ({ ...d, destino: e.target.value }))} className={inputCls} />
            </Campo>
            <div className="grid grid-cols-[1fr_72px] gap-3">
              <Campo rotulo="Cidade">
                <input value={dados.cidade} placeholder="Florianópolis" maxLength={LIMITES.cidade} onChange={(e) => setDados((d) => ({ ...d, cidade: e.target.value }))} className={inputCls} />
              </Campo>
              <Campo rotulo="UF" erros={errosDe('uf')}>
                <input value={dados.uf} maxLength={2} onChange={(e) => setDados((d) => ({ ...d, uf: e.target.value.toUpperCase().replace(/[^A-Z]/g, '') }))} className={inputCls} />
              </Campo>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Campo rotulo="Latitude">
                <input value={lat} inputMode="decimal" placeholder="-27.6977" onChange={(e) => setLat(e.target.value)} className={inputCls} />
              </Campo>
              <Campo rotulo="Longitude">
                <input value={lng} inputMode="decimal" placeholder="-48.4752" onChange={(e) => setLng(e.target.value)} className={inputCls} />
              </Campo>
            </div>
            {errosDe('coordenadas')?.map((m) => <p key={m} className="-mt-2 text-xs text-red-600">{m}</p>)}
            <p className="-mt-2 text-xs text-slate-400">Opcional. No Google Maps, clique com o botão direito no lugar e copie os números.</p>
            <Campo rotulo="Passeios relacionados" dica="Palavras que aparecem no nome dos roteiros dos barcos (ex.: campeche). A matéria mostra até 3 roteiros que combinam, do mesmo estado.">
              <input value={termos} placeholder="Ex.: campeche" onChange={(e) => setTermos(e.target.value)} className={inputCls} />
            </Campo>
          </Secao>
        </div>
      </div>

      {/* Barra de salvar */}
      <div className="sticky bottom-0 z-20 -mx-4 mt-8 border-t border-slate-200 bg-white/95 backdrop-blur sm:-mx-8">
        <div className="flex flex-wrap items-center justify-end gap-3 px-4 py-3 sm:px-8">
          <span className="mr-auto text-xs text-slate-500">
            {salvando
              ? 'Salvando…'
              : salvoAgora && !alterado
                ? <span className="inline-flex items-center gap-1 text-emerald-600"><CheckCircle2 className="h-4 w-4" /> Salvo{statusSalvo === 'publicado' ? ' — o site já mostra a nova versão' : ''}.</span>
                : alterado
                  ? 'Alterações não salvas.'
                  : novo ? 'Preencha e salve. Dá para salvar como rascunho e publicar depois.' : 'Sem alterações.'}
          </span>
          <button
            type="button"
            onClick={salvar}
            disabled={salvando}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0B2447] px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#0B2447]/10 hover:bg-[#0B3D91] disabled:opacity-60"
          >
            {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {dados.status === 'publicado' ? (statusSalvo === 'publicado' ? 'Salvar alterações' : 'Salvar e publicar') : 'Salvar rascunho'}
          </button>
        </div>
      </div>
    </div>
  );
}
