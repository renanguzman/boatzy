import Sidebar from '@/components/painel/Sidebar';
import Header from '@/components/painel/Header';
import AtualizarAoVivo from '@/components/painel/AtualizarAoVivo';
import SolicitacaoGestor from '@/components/painel/SolicitacaoGestor';
import AlertaDocumentos from '@/components/painel/documentos/AlertaDocumentos';
import { getResumoDocumentos, habilitacaoDoGestor } from '@/lib/documentos/server';
import { TutorialProvider } from '@/components/painel/TutorialPainel';
import { MenuMobileProvider } from '@/components/painel/MenuMobile';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { ultimaSolicitacaoGestor } from '@/lib/solicitacao-gestor';
import { whatsappConfigurado } from '@/lib/whatsapp/cliente';
import { statusVerificacaoWhatsapp } from '@/lib/whatsapp/verificacao';
import VerificarCelularGestor from '@/components/painel/VerificarCelularGestor';
import { getMunicipiosByEstado } from '@/lib/conta-actions';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getVinculosEquipe } from '@/lib/equipe-acesso';
import { HEADER_SOLICITAR_GESTOR } from '@/lib/painel-destino';
import type { UserRole } from '@/types/supabase';

export default async function GestaoLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Busca roles diretamente no banco — fonte da verdade.
  let roles: UserRole[] = [];
  if (user) {
    const { data: rows } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);
    roles = (rows ?? []).map((r) => r.role);
  }

  const canAccess = roles.includes('gestor') || roles.includes('admin');

  // Painel da equipe (SPEC §122): vínculos de equipe com acesso liberado (aceitos ou pendentes).
  const vinculosEquipe = user ? await getVinculosEquipe(user.id) : [];

  // Badges da sidebar: mensagens de chat não lidas e solicitações de reserva pendentes.
  let naoLidas = 0;
  let pendentes = 0;
  let docs = { vencidos: 0, venceEmBreve: 0, urgentes: 0 };
  let perfilPendente = false;
  let recebimentoPendente = false;
  if (user && canAccess) {
    const [{ data }, { count }, resumoDocs, { data: perfilOperador }, { count: recebimentos }] = await Promise.all([
      supabaseAdmin.rpc('chat_total_nao_lidas', { p_gestor: user.id }),
      supabaseAdmin
        .from('reserva')
        .select('id', { count: 'exact', head: true })
        .eq('owner_id', user.id)
        .eq('status', 'pendente'),
      // Documentos vencidos/vencendo: badge do menu e faixa do topo (SPEC §95.6).
      getResumoDocumentos(user.id),
      // Perfil de operador (SPEC §99): sem perfil, em rascunho, devolvido ou retirado = ação do gestor.
      supabaseAdmin.from('operador_perfil').select('status').eq('owner_id', user.id).maybeSingle(),
      // Dados de recebimento (SPEC §101): sem eles o repasse não sai.
      supabaseAdmin.from('gestor_recebimento').select('id', { count: 'exact', head: true }).eq('owner_id', user.id).eq('ativo', true),
    ]);
    naoLidas = Number(data ?? 0);
    pendentes = count ?? 0;
    docs = resumoDocs;
    perfilPendente = !perfilOperador || ['rascunho', 'devolvido', 'retirado'].includes(perfilOperador.status);
    recebimentoPendente = (recebimentos ?? 0) === 0;
  }

  // Sem o papel de gestor: o acesso é pedido e só vem com a aprovação do admin (SPEC §62).
  if (!canAccess) {
    if (!user) redirect('/painel/login');

    // Membro da equipe sem papel de gestor vai para o painel da equipe — exceto em
    // `/painel?solicitar=1` (quer pedir acesso de gestor; link no painel da equipe).
    if (vinculosEquipe.length > 0 && (await headers()).get(HEADER_SOLICITAR_GESTOR) !== '1') {
      redirect('/painel/atendimentos');
    }

    const ultima = await ultimaSolicitacaoGestor(user.id);
    const [{ data: estados }, { data: perfil }, municipiosIniciais, gestorCondutor] = await Promise.all([
      supabaseAdmin.from('estados').select('id, uf, nome').order('nome'),
      supabaseAdmin.from('users').select('name, phone, cpf_cnpj').eq('id', user.id).maybeSingle(),
      ultima?.status === 'recusada' ? getMunicipiosByEstado(ultima.estadoId) : Promise.resolve([]),
      // Habilitação enviada num pedido anterior (SPEC §95.10).
      ultima ? habilitacaoDoGestor(user.id) : Promise.resolve({ documento: null }),
    ]);

    return (
      <SolicitacaoGestor
        estados={estados ?? []}
        municipiosIniciais={municipiosIniciais}
        perfil={{ nome: perfil?.name ?? '', telefone: perfil?.phone ?? null, documento: perfil?.cpf_cnpj ?? null }}
        ultima={ultima}
        habilitacao={gestorCondutor.documento}
      />
    );
  }

  // Gestor precisa ter o celular confirmado por código no WhatsApp (SPEC §113): é nele que chegam as
  // solicitações e os avisos de pagamento. Só admin (sem o papel de gestor) passa direto. Sem o
  // provedor de WhatsApp configurado ninguém receberia o código, então não bloqueia.
  if (user && roles.includes('gestor') && whatsappConfigurado()) {
    const celular = await statusVerificacaoWhatsapp(user.id);
    if (!celular.verificado) return <VerificarCelularGestor celularAtual={celular.telefone} />;
  }

  return (
    <MenuMobileProvider>
      <TutorialProvider>
        {/* h-dvh: no Safari/Chrome mobile acompanha a barra de endereço (h-screen corta o rodapé). */}
        <div className="painel-shell flex h-dvh overflow-hidden bg-[#F8F9FB]">
          <Sidebar
            naoLidas={naoLidas}
            pendentes={pendentes}
            userId={user?.id ?? null}
            documentos={{ alerta: docs.vencidos + docs.venceEmBreve, vencidos: docs.vencidos }}
            perfilPendente={perfilPendente}
            recebimentoPendente={recebimentoPendente}
            temEquipe={vinculosEquipe.length > 0}
          />
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            <Header />
            <AlertaDocumentos vencidos={docs.vencidos} urgentes={docs.urgentes} />
            <AtualizarAoVivo />
            <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain pb-[env(safe-area-inset-bottom)]" data-tour="dashboard-content">
              {children}
            </main>
          </div>
        </div>
      </TutorialProvider>
    </MenuMobileProvider>
  );
}
