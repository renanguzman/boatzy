import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, History } from 'lucide-react';
import { supabaseAdmin } from '@/lib/supabase';
import { carregarPoliticas, usoDasPoliticas } from '@/lib/cancelamento/server';
import { faixasDeJson } from '@/lib/cancelamento/regras';
import { formatarDataHora } from '@/lib/datas';
import PoliticaForm, { type PoliticaInicial } from '../_components/PoliticaForm';
import { SectionCard } from '../_components/ui';
import DesativarPolitica from '../_components/DesativarPolitica';

export const metadata = { title: 'Política de cancelamento — Admin Boatzy' };

export default async function EditarPoliticaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [politicas, uso, { data: versoes }] = await Promise.all([
    carregarPoliticas(),
    usoDasPoliticas(),
    supabaseAdmin
      .from('politica_cancelamento_versao')
      .select('id, numero, nome, faixas, descricao_regra, descricao_usuario, publicada_em, publicada_por')
      .eq('politica_id', id)
      .order('numero', { ascending: false }),
  ]);
  const p = politicas.find((x) => x.id === id);
  if (!p || !p.versao) notFound();

  const u = uso[id];
  const emUso = u ? u.embarcacoes + u.passeios + u.pico : 0;

  const autores = [...new Set((versoes ?? []).map((v) => v.publicada_por).filter(Boolean))] as string[];
  const { data: admins } = autores.length
    ? await supabaseAdmin.from('users').select('id, name').in('id', autores)
    : { data: [] as { id: string; name: string | null }[] };
  const nomeAdmin = new Map((admins ?? []).map((a) => [a.id, a.name]));

  const inicial: PoliticaInicial = {
    id: p.id,
    codigo: p.codigo,
    nome: p.nome,
    nomeEn: p.nome_en,
    nomeEs: p.nome_es,
    ordem: p.ordem,
    padrao: p.padrao,
    ativa: p.ativa,
    comprimentoMinimoPes: p.comprimento_minimo_pes,
    liberadaEmPico: p.liberada_em_pico,
    regras: {
      faixas: p.versao.faixas,
      arrependimento_horas: p.versao.arrependimento_horas,
      arrependimento_antecedencia_horas: p.versao.arrependimento_antecedencia_horas,
      permite_credito: p.versao.permite_credito,
    },
    descricaoUsuario: p.versao.descricao_usuario,
    descricaoUsuarioEn: p.versao.descricao_usuario_en,
    descricaoUsuarioEs: p.versao.descricao_usuario_es,
  };

  const substitutas = politicas
    .filter((x) => x.id !== id && x.ativa && x.versao && x.comprimento_minimo_pes == null)
    .map((x) => ({ id: x.id, nome: x.nome, padrao: x.padrao }));

  return (
    <div className="p-4 sm:p-8">
      <Link href="/administrator/cancelamento" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#0B2447]">
        <ArrowLeft className="w-4 h-4" /> Políticas
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0B2447]">{p.nome}</h1>
          <p className="text-sm text-slate-500">
            {p.ativa ? 'Ativa' : 'Inativa'}{p.padrao ? ' · padrão' : ''} · versão {p.versao.numero} publicada em{' '}
            {formatarDataHora(p.versao.publicada_em)}
          </p>
        </div>
        {p.ativa && !p.padrao && <DesativarPolitica politicaId={p.id} nome={p.nome} emUso={emUso} substitutas={substitutas} />}
      </div>

      <PoliticaForm inicial={inicial} emUso={emUso} />

      <div className="mt-6">
        <SectionCard icon={History} title="Versões">
          <p className="mb-4 text-sm text-slate-500">
            Cada reserva guarda a versão que o cliente aceitou. Versões publicadas não mudam.
          </p>
          <ol className="divide-y divide-slate-100">
            {(versoes ?? []).map((v) => (
              <li key={v.id} className="py-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <strong className="text-[#0B2447]">Versão {v.numero} — {v.nome}</strong>
                  <span className="text-xs text-slate-400">
                    {formatarDataHora(v.publicada_em)}
                    {v.publicada_por ? ` · ${nomeAdmin.get(v.publicada_por) ?? 'admin'}` : ' · cadastro inicial'}
                  </span>
                </div>
                <p className="text-slate-700">{v.descricao_regra}</p>
                {v.descricao_usuario !== v.descricao_regra && (
                  <p className="text-xs text-slate-500 mt-0.5">Para o usuário: {v.descricao_usuario}</p>
                )}
                <p className="text-[11px] text-slate-400 mt-0.5">{faixasDeJson(v.faixas).length} faixas</p>
              </li>
            ))}
          </ol>
        </SectionCard>
      </div>
    </div>
  );
}
