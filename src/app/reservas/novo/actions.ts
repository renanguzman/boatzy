'use server';

import { after } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getMotivoPeriodoIndisponivel, somarDiasISO } from '@/lib/reservas';
import { motivoIndisponivel } from '@/lib/disponibilidade';
import { getTaxaEfetiva } from '@/lib/taxas';
import { expirarPedidosVencidosSemFalhar } from '@/lib/pagamentos/pedidos';
import { notificarGestorNovaSolicitacao } from '@/lib/emails/reserva-solicitada';
import { emailSolicitacaoRecebida } from '@/lib/emails/reserva-solicitada-cliente';
import { whatsappSolicitacaoGestor } from '@/lib/whatsapp/reserva';
import { whatsappConfigurado } from '@/lib/whatsapp/cliente';
import { statusVerificacaoWhatsapp } from '@/lib/whatsapp/verificacao';
import { capacidadeMaxima } from '@/lib/capacidade';
import { getFormatos } from '@/i18n/formatos-servidor';
import type { CupomTipoDesconto, IndicacaoOrigem, ReservaModalidadePreco } from '@/types/supabase';
import { ORIGENS_INDICACAO, INDICACAO_OUTRO_MAX, codigoParceiroValido, normalizarCodigoParceiro, resolverComissao } from '@/lib/parceiros';
import { getComissaoPadraoParceiro } from '@/lib/parceiros-config';
import type { ParceiroComissaoTipo } from '@/types/supabase';

/** Modelos aceitos em novas solicitações ('pessoa' existe no banco só para reservas antigas). */
export type ModalidadeReserva = Exclude<ReservaModalidadePreco, 'pessoa'>;
import { obterTermoParaAceite, validarAceite, gravarAceite, type AceitePreparado } from '@/lib/termos/aceite';
import { evidenciasAceitePolitica, snapshotPoliticaReserva } from '@/lib/cancelamento/server';
import type { AceiteErroCodigo, AceiteTermoCliente } from '@/lib/termos/tipos';
import { hojeISO, dataMaximaReservaISO } from '@/lib/datas';

/**
 * Toda solicitação nova é de roteiro: a embarcação não tem preço nem
 * disponibilidade próprios. Reservas antigas com `tipo = 'embarcacao'`
 * continuam existindo e sendo exibidas, mas não são mais criadas.
 */
export type IndicacaoReserva = {
  origem: IndicacaoOrigem;
  /** Código do parceiro — só com `origem = 'parceiro'`. */
  codigo?: string;
  /** Texto livre — só com `origem = 'outro'`. */
  outro?: string;
};

export type CriarReservaInput = {
  roteiroId: string;
  data: string; // 'yyyy-mm-dd'
  flex?: number;
  pessoas: number;
  adicionaisIds: string[]; // ids de roteiro_catalogo
  cupomCodigo?: string;
  /** Indicação (opcional) — como o cliente conheceu o Boatzy; com `origem = 'parceiro'` leva o código. SPEC §114. */
  indicacao?: IndicacaoReserva;
  /** Modelo de cobrança escolhido. Padrão 'roteiro'. */
  modalidade?: ModalidadeReserva;
  /** Quantidade de diárias — obrigatório quando `modalidade === 'diaria'`. */
  diarias?: number;
  /** Aceite do termo `reserva_cliente` feito na tela — obrigatório quando há versão vigente. */
  aceiteTermo?: AceiteTermoCliente;
  /**
   * Aceite da política de cancelamento (D14): a versão que a tela mostrou. Obrigatório quando o
   * passeio tem política; se a versão mudou, o envio é recusado para o cliente rever.
   */
  aceitePolitica?: { versaoId: string };
};

export type CriarReservaResult =
  | { ok: true; reservaId: string; aceite: { evidenciaHash: string; aceitoEm: string } | null }
  | {
      ok: false;
      error: string;
      aceiteCodigo?: AceiteErroCodigo | 'aceite_ausente' | 'politica_ausente' | 'politica_mudou';
      celularNaoVerificado?: true;
    };

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Dados resolvidos no servidor para montar a reserva. */
type AlvoResolvido = {
  nome: string;
  ownerId: string;
  roteiroId: string;
  embarcacaoId: string | null;
  /** Taxa de serviço efetiva (%) do gestor dono do alvo — específica ou geral (ver SPEC §14). */
  taxaPercent: number;
  /** Modelo de cobrança efetivamente resolvido. */
  modalidade: ModalidadeReserva;
  /** Valor unitário do modelo (dia ou diária) — snapshot gravado em `reserva.preco_base`. */
  precoUnitario: number | null;
  /** Multiplicador do subtotal: diárias, ou 1 (modelo Roteiro). */
  multiplicador: number;
  /** Diárias mínimas exigidas pelo roteiro no modelo Por Diária. */
  precoDiariaMinimo: number;
  /** Máximo de pessoas do grupo: menor entre a capacidade da embarcação e a do roteiro — ver src/lib/capacidade.ts. */
  capacidadeMaxima: number | null;
  /** Até quantos meses à frente o roteiro aceita reservas (`roteiro.janela_reserva_meses`). */
  janelaMeses: number;
};

type Adicional = { roteiro_catalogo_id: string; descricao: string; valor: number; tipo: 'produto' | 'servico' };

type ResolverAlvoInput = {
  roteiroId: string;
  adicionaisIds: string[];
  /** Modelo de cobrança escolhido. */
  modalidade: ModalidadeReserva;
  diarias?: number;
  pessoas: number;
  /**
   * Data da reserva ('yyyy-mm-dd'). No modelo Roteiro é ela que define o preço:
   * as regras do gestor (`roteiro_preco_regra`) sobrepõem `preco_base`. Sem
   * data, o preço resolvido é o `preco_base`.
   */
  data?: string;
};

type ResolverAlvoResult =
  | { ok: true; alvo: AlvoResolvido; adicionais: Adicional[] }
  | { ok: false; error: string };

/**
 * Preço do modelo Roteiro na data, com as regras do gestor aplicadas. Sem data
 * (prévia de cupom antes de escolher o dia) ou se a RPC falhar, usa
 * `preco_base` — o mesmo fallback que a própria função SQL adota.
 */
async function precoRoteiroNaData(
  roteiroId: string,
  data: string | undefined,
  precoBase: number | null,
): Promise<number | null> {
  const fallback = precoBase != null ? Number(precoBase) : null;
  if (!data || !ISO_DATE.test(data)) return fallback;

  const { data: valor, error } = await supabaseAdmin.rpc('get_preco_roteiro', {
    p_roteiro_id: roteiroId,
    p_data: data,
  });
  if (error) {
    console.error('[get_preco_roteiro]', error.message);
    return fallback;
  }
  return valor != null ? Number(valor) : fallback;
}

/**
 * Resolve o roteiro e seus adicionais no servidor —
 * fonte da verdade de preço/owner. Reaproveitado por `criarReserva` e pela
 * pré-visualização de cupom (`validarCupom`): nunca confiamos num subtotal
 * vindo do cliente.
 */
async function resolverAlvo(input: ResolverAlvoInput): Promise<ResolverAlvoResult> {
  const t = await getTranslations();
  if (!input.roteiroId) return { ok: false, error: t('ErrosReserva.roteiroInvalido') };
  const { data: roteiro, error: roteiroErr } = await supabaseAdmin
    .from('roteiro')
    .select(`
      id, nome, preco_base, owner_id, embarcacao_id, ativo, quantidade_pessoas,
      preco_diaria_ativo, preco_diaria_valor, preco_diaria_minimo, janela_reserva_meses,
      embarcacao ( capacidade )
    `)
    .eq('id', input.roteiroId)
    .eq('ativo', true)
    .single();
  if (roteiroErr || !roteiro) return { ok: false, error: t('Disponibilidade.inexistente') };

  if (input.modalidade === 'diaria' && !roteiro.preco_diaria_ativo) {
    return { ok: false, error: t('ErrosReserva.semDiaria') };
  }

  // No modelo Roteiro o preço do dia vem de `get_preco_roteiro`, que aplica as
  // regras do gestor (data específica > maior valor entre período anual/dia da
  // semana) com fallback em `preco_base` — a mesma função que o card de reserva
  // consulta ao escolher a data, para o cliente nunca ser cobrado um valor
  // diferente do que viu.
  const precoUnitario =
    input.modalidade === 'diaria'
      ? roteiro.preco_diaria_valor != null ? Number(roteiro.preco_diaria_valor) : null
      : await precoRoteiroNaData(roteiro.id, input.data, roteiro.preco_base);

  const multiplicador = input.modalidade === 'diaria' ? Math.max(1, input.diarias ?? 1) : 1;

  const alvo: AlvoResolvido = {
    nome: roteiro.nome,
    precoUnitario,
    multiplicador,
    ownerId: roteiro.owner_id,
    roteiroId: roteiro.id,
    embarcacaoId: roteiro.embarcacao_id,
    taxaPercent: await getTaxaEfetiva(roteiro.owner_id),
    modalidade: input.modalidade,
    precoDiariaMinimo: roteiro.preco_diaria_minimo || 1,
    capacidadeMaxima: capacidadeMaxima(
      roteiro.quantidade_pessoas,
      (roteiro.embarcacao as unknown as { capacidade: number | null } | null)?.capacidade,
    ),
    janelaMeses: roteiro.janela_reserva_meses,
  };

  // Reconstrói os adicionais selecionados a partir dos ids (snapshot dos valores atuais).
  let adicionais: Adicional[] = [];
  const ids = [...new Set(input.adicionaisIds)].filter(Boolean);
  if (ids.length > 0) {
    const { data: itens } = await supabaseAdmin
      .from('roteiro_catalogo')
      .select('id, valor_customizado, roteiro_id, catalogo ( descricao, valor, tipo )')
      .eq('roteiro_id', roteiro.id)
      .in('id', ids);

    adicionais = (itens ?? [])
      .filter((it) => it.catalogo)
      .map((it) => {
        const cat = it.catalogo as unknown as { descricao: string; valor: number; tipo: 'produto' | 'servico' };
        return {
          roteiro_catalogo_id: it.id,
          descricao: cat.descricao,
          valor: it.valor_customizado ?? cat.valor,
          tipo: cat.tipo,
        };
      });
  }

  return { ok: true, alvo, adicionais };
}

type CupomValidado = {
  id: string;
  codigo: string;
  tipoDesconto: CupomTipoDesconto;
  valor: number;
  /** Já aplicado o teto de desconto (quando percentual), mas ainda NÃO capado no total da reserva. */
  descontoValor: number;
};

type ValidarRegrasResult = { ok: true; cupom: CupomValidado } | { ok: false; error: string };

/**
 * Valida um código de cupom contra todas as regras de negócio (existência,
 * status, vigência, pedido mínimo, limites de uso) e calcula o desconto
 * bruto. Não grava nada — quem chama decide se registra tentativa/uso.
 */
async function validarRegrasCupom(codigoBruto: string, clienteId: string, subtotal: number): Promise<ValidarRegrasResult> {
  const codigo = codigoBruto.trim().toUpperCase().replace(/\s+/g, '');
  const [t, f] = await Promise.all([getTranslations('ErrosReserva.cupom'), getFormatos()]);
  if (!codigo) return { ok: false, error: t('informe') };

  const { data: cupom } = await supabaseAdmin
    .from('cupom')
    .select(`
      id, codigo, tipo_desconto, valor, valor_desconto_maximo, valor_minimo_pedido,
      data_inicio, data_fim, limite_uso_total, limite_uso_por_cliente, ativo
    `)
    .eq('codigo', codigo)
    .maybeSingle();

  if (!cupom) return { ok: false, error: t('invalido') };
  if (!cupom.ativo) return { ok: false, error: t('indisponivel') };

  const hoje = hojeISO(); // horário de Brasília (o servidor roda em UTC)
  if (cupom.data_inicio && cupom.data_inicio > hoje) return { ok: false, error: t('naoValido') };
  if (cupom.data_fim && cupom.data_fim < hoje) return { ok: false, error: t('expirou') };

  if (cupom.valor_minimo_pedido != null && subtotal < Number(cupom.valor_minimo_pedido)) {
    return {
      ok: false,
      error: t('minimo', { valor: f.moedaCentavos(Number(cupom.valor_minimo_pedido)) }),
    };
  }

  if (cupom.limite_uso_total != null) {
    const { count } = await supabaseAdmin
      .from('cupom_uso')
      .select('id', { count: 'exact', head: true })
      .eq('cupom_id', cupom.id);
    if ((count ?? 0) >= cupom.limite_uso_total) {
      return { ok: false, error: t('limiteUsos') };
    }
  }

  if (cupom.limite_uso_por_cliente != null) {
    const { count } = await supabaseAdmin
      .from('cupom_uso')
      .select('id', { count: 'exact', head: true })
      .eq('cupom_id', cupom.id)
      .eq('cliente_id', clienteId);
    if ((count ?? 0) >= cupom.limite_uso_por_cliente) {
      return { ok: false, error: t('limiteCliente') };
    }
  }

  const valor = Number(cupom.valor);
  let descontoValor = cupom.tipo_desconto === 'percentual' ? subtotal * (valor / 100) : valor;
  if (cupom.tipo_desconto === 'percentual' && cupom.valor_desconto_maximo != null) {
    descontoValor = Math.min(descontoValor, Number(cupom.valor_desconto_maximo));
  }

  return {
    ok: true,
    cupom: { id: cupom.id, codigo: cupom.codigo, tipoDesconto: cupom.tipo_desconto, valor, descontoValor },
  };
}

/** Leitura simples do estado de bloqueio — não consome tentativa. */
async function checarBloqueioCupom(clienteId: string): Promise<{ bloqueado: boolean; bloqueadoAte: string | null }> {
  const { data } = await supabaseAdmin
    .from('cupom_tentativa')
    .select('bloqueado_ate')
    .eq('cliente_id', clienteId)
    .maybeSingle();

  const bloqueadoAte = data?.bloqueado_ate ?? null;
  const bloqueado = bloqueadoAte != null && new Date(bloqueadoAte).getTime() > Date.now();
  return { bloqueado, bloqueadoAte: bloqueado ? bloqueadoAte : null };
}

// Mensagens no idioma do cliente: `ErrosReserva.cupom.bloqueado` e `.naoSeAplica` (esta não
// menciona a taxa de serviço, que o cliente não vê).

function arredondarCentavos(v: number): number {
  return Math.round(v * 100) / 100;
}

/**
 * O cupom sai SÓ da taxa de serviço (decisão D7, SPEC §20.8/§34): o desconto
 * nunca passa do valor da taxa, então o cliente paga no mínimo o valor dos
 * itens e o gestor recebe esse valor integral.
 */
function limitarDescontoATaxa(descontoCupom: number, taxaServico: number): number {
  return arredondarCentavos(Math.max(0, Math.min(descontoCupom, taxaServico)));
}

export type ValidarCupomInput = {
  roteiroId: string;
  adicionaisIds: string[];
  codigo: string;
  /** Modelo de cobrança escolhido — afeta o subtotal usado para validar o cupom. Padrão 'roteiro'. */
  modalidade?: ModalidadeReserva;
  diarias?: number;
  pessoas: number;
  /** Data escolhida: no modelo Roteiro define o preço sobre o qual o desconto incide. */
  data?: string;
};

export type ValidarCupomResult =
  | {
      ok: true;
      cupom: {
        codigo: string;
        tipoDesconto: CupomTipoDesconto;
        valor: number;
        descontoValor: number;
        /** true quando o desconto do cupom foi reduzido ao valor da taxa de serviço. */
        limitadoTaxa: boolean;
      };
    }
  | { ok: false; error: string; bloqueadoAte?: string };

/**
 * Pré-visualização do cupom (botão "Aplicar" em /reservas/novo) — mostra o
 * desconto na hora, mas não grava nada em `cupom_uso`. A validação final e
 * autoritativa é refeita em `criarReserva` no momento do envio.
 */
export async function validarCupom(input: ValidarCupomInput): Promise<ValidarCupomResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const t = await getTranslations('ErrosReserva.cupom');
  if (!user) return { ok: false, error: t('logado') };

  const bloqueio = await checarBloqueioCupom(user.id);
  if (bloqueio.bloqueado) {
    return { ok: false, error: t('bloqueado'), bloqueadoAte: bloqueio.bloqueadoAte! };
  }

  const alvoResult = await resolverAlvo({ ...input, modalidade: input.modalidade ?? 'roteiro' });
  if (!alvoResult.ok) return { ok: false, error: alvoResult.error };

  const { alvo, adicionais } = alvoResult;
  if (alvo.precoUnitario == null) {
    return { ok: false, error: t('semValor') };
  }

  const totalAdicionais = adicionais.reduce((sum, a) => sum + Number(a.valor), 0);
  const subtotal = alvo.precoUnitario * alvo.multiplicador + totalAdicionais;

  const resultado = await validarRegrasCupom(input.codigo, user.id, subtotal);

  const { data: tentativaRows } = await supabaseAdmin.rpc('registrar_tentativa_cupom', {
    p_cliente_id: user.id,
    p_sucesso: resultado.ok,
  });
  const status = tentativaRows?.[0];

  if (!resultado.ok) {
    if (status?.bloqueado) {
      return { ok: false, error: t('bloqueado'), bloqueadoAte: status.bloqueado_ate ?? undefined };
    }
    return { ok: false, error: resultado.error };
  }

  const taxaServicoBruta = Math.round(subtotal * (alvo.taxaPercent / 100));
  const descontoValor = limitarDescontoATaxa(resultado.cupom.descontoValor, taxaServicoBruta);
  if (descontoValor <= 0) return { ok: false, error: t('naoSeAplica') };

  return {
    ok: true,
    cupom: {
      codigo: resultado.cupom.codigo,
      tipoDesconto: resultado.cupom.tipoDesconto,
      valor: resultado.cupom.valor,
      descontoValor,
      limitadoTaxa: descontoValor < arredondarCentavos(resultado.cupom.descontoValor),
    },
  };
}

// ── Indicação (parceiro / origem) — SPEC §114 ─────────────────────────────

type ParceiroResolvido = { id: string; codigo: string; comissaoTipo: ParceiroComissaoTipo; comissaoValor: number | null };
type BuscaParceiroResult =
  | { ok: true; parceiro: ParceiroResolvido }
  | { ok: false; error: string; bloqueadoAte?: string };

/**
 * Procura um parceiro ativo pelo código digitado, com rate limit por cliente (5 códigos inexistentes
 * seguidos = 15 min) e a regra de autoindicação: o cliente não pode usar o código do próprio
 * parceiro (a conta vinculada a ele, ou o marinheiro vinculado que tem conta).
 */
async function buscarParceiroPorCodigo(codigoDigitado: string, clienteId: string): Promise<BuscaParceiroResult> {
  const t = await getTranslations('ErrosReserva.indicacao');
  const codigo = normalizarCodigoParceiro(codigoDigitado);
  if (!codigo) return { ok: false, error: t('codigoObrigatorio') };

  // Já bloqueado? Lê direto (a RPC de tentativa também conta/zera o contador, então só roda depois).
  const { data: estado } = await supabaseAdmin
    .from('parceiro_tentativa')
    .select('bloqueado_ate')
    .eq('cliente_id', clienteId)
    .maybeSingle();
  if (estado?.bloqueado_ate && new Date(estado.bloqueado_ate).getTime() > Date.now()) {
    return { ok: false, error: t('bloqueado'), bloqueadoAte: estado.bloqueado_ate };
  }

  // Formato inválido nunca existe — conta como tentativa errada (impede varredura por força bruta).
  type ParceiroLinha = {
    id: string; codigo: string; gestor_id: string | null; comissao_tipo: ParceiroComissaoTipo; comissao_valor: number | null;
    equipe_membro: { user_id: string | null } | null;
  };
  let parceiro = null as ParceiroLinha | null;
  if (codigoParceiroValido(codigo)) {
    const { data } = await supabaseAdmin
      .from('parceiro')
      .select('id, codigo, gestor_id, comissao_tipo, comissao_valor, equipe_membro:equipe_membro_id ( user_id )')
      .eq('codigo', codigo)
      .eq('ativo', true)
      .maybeSingle();
    parceiro = (data ?? null) as unknown as ParceiroLinha | null;
  }

  const { data: tentativa } = await supabaseAdmin.rpc('registrar_tentativa_parceiro', {
    p_cliente_id: clienteId,
    p_sucesso: !!parceiro,
  });
  const status = tentativa?.[0];

  if (!parceiro) {
    if (status?.bloqueado) return { ok: false, error: t('bloqueado'), bloqueadoAte: status.bloqueado_ate ?? undefined };
    return { ok: false, error: t('naoEncontrado') };
  }

  if (parceiro.gestor_id === clienteId || parceiro.equipe_membro?.user_id === clienteId) {
    return { ok: false, error: t('proprio') };
  }

  return {
    ok: true,
    parceiro: {
      id: parceiro.id, codigo: parceiro.codigo, comissaoTipo: parceiro.comissao_tipo,
      comissaoValor: parceiro.comissao_valor != null ? Number(parceiro.comissao_valor) : null,
    },
  };
}

type IndicacaoPronta = {
  origem: IndicacaoOrigem;
  outro: string | null;
  parceiroId: string | null;
  parceiroCodigo: string | null;
  /** Regra de comissão vigente na solicitação (snapshot, SPEC §116) — só com parceiro e com regra definida. */
  comissaoTipo: ParceiroComissaoTipo | null;
  comissaoValor: number | null;
};

/** Valida a indicação enviada e devolve o que gravar em `reserva` (`null` = cliente não informou). */
async function resolverIndicacao(
  entrada: IndicacaoReserva | undefined,
  clienteId: string,
): Promise<{ ok: true; indicacao: IndicacaoPronta | null } | { ok: false; error: string }> {
  if (!entrada || !entrada.origem) return { ok: true, indicacao: null };
  const t = await getTranslations('ErrosReserva.indicacao');

  if (!ORIGENS_INDICACAO.includes(entrada.origem)) return { ok: false, error: t('invalida') };

  if (entrada.origem === 'parceiro') {
    const busca = await buscarParceiroPorCodigo(entrada.codigo ?? '', clienteId);
    if (!busca.ok) return { ok: false, error: busca.error };
    // Congela a regra de hoje (a do parceiro ou, na falta dela, o padrão global): mudanças futuras não
    // alteram a comissão desta reserva. Sem nenhuma regra, fica sem snapshot e vale a regra vigente na liberação.
    const regra = resolverComissao(
      { tipo: busca.parceiro.comissaoTipo, valor: busca.parceiro.comissaoValor },
      await getComissaoPadraoParceiro(),
    );
    return {
      ok: true,
      indicacao: {
        origem: 'parceiro', outro: null, parceiroId: busca.parceiro.id, parceiroCodigo: busca.parceiro.codigo,
        comissaoTipo: regra.valor != null ? regra.tipo : null, comissaoValor: regra.valor,
      },
    };
  }

  if (entrada.origem === 'outro') {
    const outro = (entrada.outro ?? '').trim().replace(/\s+/g, ' ').slice(0, INDICACAO_OUTRO_MAX);
    return { ok: true, indicacao: { origem: 'outro', outro: outro || null, parceiroId: null, parceiroCodigo: null, comissaoTipo: null, comissaoValor: null } };
  }

  return { ok: true, indicacao: { origem: entrada.origem, outro: null, parceiroId: null, parceiroCodigo: null, comissaoTipo: null, comissaoValor: null } };
}

export type ValidarCodigoParceiroResult = { ok: true } | { ok: false; error: string; bloqueadoAte?: string };

/**
 * Confere o código do parceiro digitado em "Indicação" (/reservas/novo). Devolve só se existe — nunca
 * dados do parceiro. A atribuição final é refeita em `criarReserva`.
 */
export async function validarCodigoParceiro(codigo: string): Promise<ValidarCodigoParceiroResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const t = await getTranslations('ErrosReserva.indicacao');
  if (!user) return { ok: false, error: t('logado') };

  const busca = await buscarParceiroPorCodigo(codigo, user.id);
  if (!busca.ok) return { ok: false, error: busca.error, bloqueadoAte: busca.bloqueadoAte };
  return { ok: true };
}

export async function criarReserva(input: CriarReservaInput): Promise<CriarReservaResult> {
  // Cliente deve estar logado.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [t, f] = await Promise.all([getTranslations(), getFormatos()]);
  if (!user) return { ok: false, error: t('ErrosReserva.logadoReserva') };

  // Celular verificado por WhatsApp é obrigatório (SPEC §112). Só vale com o provedor configurado —
  // sem ele ninguém consegue receber o código e a reserva ficaria travada.
  if (whatsappConfigurado() && !(await statusVerificacaoWhatsapp(user.id)).verificado) {
    return { ok: false, error: t('ErrosReserva.celularNaoVerificado'), celularNaoVerificado: true };
  }

  // Validação dos campos obrigatórios.
  if (!input.data || !ISO_DATE.test(input.data)) return { ok: false, error: t('ErrosReserva.dataInvalida') };
  if (!input.pessoas || input.pessoas < 1) return { ok: false, error: t('Reservar.erros.informePessoas') };

  const modalidade: ModalidadeReserva = input.modalidade ?? 'roteiro';
  if (modalidade === 'diaria' && (!input.diarias || input.diarias < 1)) {
    return { ok: false, error: t('ErrosReserva.informeDiarias') };
  }

  const alvoResult = await resolverAlvo({ ...input, modalidade, pessoas: input.pessoas });
  if (!alvoResult.ok) return { ok: false, error: alvoResult.error };
  const { alvo, adicionais } = alvoResult;

  if (modalidade === 'diaria' && input.diarias! < alvo.precoDiariaMinimo) {
    return {
      ok: false,
      error: t('ErrosReserva.minimoDiarias', { count: alvo.precoDiariaMinimo }),
    };
  }
  // Capacidade da embarcação/roteiro — a tela já limita, mas a URL pode ser editada.
  if (alvo.capacidadeMaxima != null && input.pessoas > alvo.capacidadeMaxima) {
    return { ok: false, error: f.capacidadeExcedida(alvo.capacidadeMaxima) };
  }

  const dataFim = modalidade === 'diaria' ? somarDiasISO(input.data, input.diarias! - 1) : null;

  // Pedidos com prazo de pagamento vencido liberam a data antes da checagem.
  await expirarPedidosVencidosSemFalhar();

  // Disponibilidade da data (ou do intervalo, no Por Diária) pela mesma regra
  // do calendário do site — função SQL única: janela do roteiro, dias de
  // operação, dias/barco fechados pelo gestor e reservas do barco (um barco faz
  // um passeio por dia, em qualquer roteiro dele).
  const motivo = await getMotivoPeriodoIndisponivel(alvo.roteiroId, input.data, dataFim ?? input.data);
  if (motivo) {
    return { ok: false, error: t(`Disponibilidade.${motivoIndisponivel(motivo)}`, { data: f.data(dataMaximaReservaISO(alvo.janelaMeses)) }) };
  }

  // Cálculo (servidor) — mesma fórmula do resumo/BookingCard.
  const precoUnitario = alvo.precoUnitario;
  const totalAdicionais = adicionais.reduce((sum, a) => sum + Number(a.valor), 0);
  const subtotal = (precoUnitario != null ? precoUnitario * alvo.multiplicador : 0) + totalAdicionais;
  const taxaServico = precoUnitario != null ? Math.round(subtotal * (alvo.taxaPercent / 100)) : null;
  const totalBruto = precoUnitario != null && taxaServico != null ? subtotal + taxaServico : null;

  // Termo da reserva: se há versão vigente, o aceite é obrigatório e é
  // validado ANTES de criar a reserva (gravado logo após, com o id dela).
  // Sem versão vigente publicada, a reserva segue sem aceite.
  let aceitePreparado: AceitePreparado | null = null;
  const termoVigente = await obterTermoParaAceite('reserva_cliente', user.id);
  if (termoVigente) {
    if (!input.aceiteTermo) {
      return { ok: false, error: t('ErrosReserva.aceiteTermos'), aceiteCodigo: 'aceite_ausente' };
    }
    const validacao = await validarAceite({
      identificador: 'reserva_cliente',
      termoId: input.aceiteTermo.termoId,
      userId: user.id,
      contexto: { tipo: 'reserva' },
      evidencias: input.aceiteTermo.evidencias,
    });
    if (!validacao.ok) return { ok: false, error: validacao.error, aceiteCodigo: validacao.codigo };
    aceitePreparado = validacao;
  }

  // Política de cancelamento congelada na solicitação (SPEC §125): versão aplicada (do passeio ou
  // da embarcação, ou a de pico na data), datas-limite já calculadas e versão do texto jurídico.
  // Mudanças posteriores na política não alteram esta reserva. O aceite é obrigatório e precisa ser
  // da mesma versão (D14). Sem política (nenhuma cadastrada), segue sem gravar.
  const politica = await snapshotPoliticaReserva(alvo.roteiroId, input.data);
  if (politica) {
    if (!input.aceitePolitica?.versaoId) {
      return { ok: false, error: t('ErrosReserva.aceitePolitica'), aceiteCodigo: 'politica_ausente' };
    }
    if (input.aceitePolitica.versaoId !== politica.politica_versao_id) {
      return { ok: false, error: t('ErrosReserva.politicaMudou'), aceiteCodigo: 'politica_mudou' };
    }
  }
  const aceitePolitica = politica ? await evidenciasAceitePolitica() : null;

  // Cupom (opcional) — última validação antes de gravar; nunca confia na
  // pré-visualização feita pelo cliente em validarCupom.
  let cupomAplicado: { id: string; codigo: string } | null = null;
  let descontoValor = 0;

  if (input.cupomCodigo && input.cupomCodigo.trim()) {
    if (precoUnitario == null || totalBruto == null) {
      return { ok: false, error: t('ErrosReserva.cupom.semValor') };
    }

    const bloqueio = await checarBloqueioCupom(user.id);
    if (bloqueio.bloqueado) {
      return { ok: false, error: t('ErrosReserva.cupom.bloqueado') };
    }

    const resultado = await validarRegrasCupom(input.cupomCodigo, user.id, subtotal);
    await supabaseAdmin.rpc('registrar_tentativa_cupom', { p_cliente_id: user.id, p_sucesso: resultado.ok });

    if (!resultado.ok) {
      return { ok: false, error: resultado.error };
    }

    cupomAplicado = { id: resultado.cupom.id, codigo: resultado.cupom.codigo };
    descontoValor = limitarDescontoATaxa(resultado.cupom.descontoValor, taxaServico ?? 0);
    if (descontoValor <= 0) return { ok: false, error: t('ErrosReserva.cupom.naoSeAplica') };
  }

  // Indicação (opcional) — revalidada aqui; nunca confia no "check" mostrado ao cliente.
  const indicacaoResolvida = await resolverIndicacao(input.indicacao, user.id);
  if (!indicacaoResolvida.ok) return { ok: false, error: indicacaoResolvida.error };
  const indicacao = indicacaoResolvida.indicacao;

  const totalEstimado = totalBruto != null ? Math.max(0, totalBruto - descontoValor) : null;

  // Cria a reserva como 'pendente'.
  const { data: reserva, error: insertErr } = await supabaseAdmin
    .from('reserva')
    .insert({
      tipo: 'roteiro',
      roteiro_id: alvo.roteiroId,
      embarcacao_id: alvo.embarcacaoId,
      cliente_id: user.id,
      owner_id: alvo.ownerId,
      data_reserva: input.data,
      data_fim_reserva: dataFim,
      modalidade_preco: modalidade,
      quantidade_diarias: modalidade === 'diaria' ? input.diarias : null,
      flexibilidade: input.flex && input.flex > 0 ? input.flex : null,
      quantidade_pessoas: input.pessoas,
      item_nome: alvo.nome,
      preco_base: precoUnitario,
      total_adicionais: totalAdicionais,
      taxa_servico: taxaServico,
      // Sempre gravada, mesmo com preço "a combinar": a comissão cobrada no pagamento usa a
      // taxa efetiva do gestor no momento da SOLICITAÇÃO (decisão D7, SPEC §34).
      taxa_percent: alvo.taxaPercent,
      total_estimado: totalEstimado,
      cupom_id: cupomAplicado?.id ?? null,
      cupom_codigo: cupomAplicado?.codigo ?? null,
      desconto_valor: descontoValor,
      indicacao_origem: indicacao?.origem ?? null,
      indicacao_outro: indicacao?.outro ?? null,
      parceiro_id: indicacao?.parceiroId ?? null,
      parceiro_codigo: indicacao?.parceiroCodigo ?? null,
      parceiro_comissao_tipo: indicacao?.comissaoTipo ?? null,
      parceiro_comissao_valor: indicacao?.comissaoValor ?? null,
      ...(politica ?? {}),
      ...(aceitePolitica ?? {}),
      status: 'pendente',
    })
    .select('id')
    .single();

  if (insertErr || !reserva) {
    return { ok: false, error: insertErr?.message ?? t('ErrosReserva.falhaCriar') };
  }

  // Snapshot dos adicionais.
  if (adicionais.length > 0) {
    const { error: addErr } = await supabaseAdmin.from('reserva_adicional').insert(
      adicionais.map((a) => ({
        reserva_id: reserva.id,
        roteiro_catalogo_id: a.roteiro_catalogo_id,
        descricao: a.descricao,
        valor: a.valor,
        tipo: a.tipo,
      })),
    );
    if (addErr) {
      // Reverte a reserva para não deixar registro órfão sem os itens escolhidos.
      await supabaseAdmin.from('reserva').delete().eq('id', reserva.id);
      return { ok: false, error: t('ErrosReserva.falhaAdicionais') };
    }
  }

  // Prova do aceite do termo, já vinculada à reserva. Sem prova, sem reserva.
  // Gravada antes do cupom: se o cupom falhar depois, a reserva é desfeita mas
  // o aceite permanece (registro imutável) — continua sendo um fato verdadeiro.
  let aceite: { evidenciaHash: string; aceitoEm: string } | null = null;
  if (aceitePreparado) {
    const gravado = await gravarAceite(aceitePreparado, reserva.id);
    if (!gravado.ok) {
      await supabaseAdmin.from('reserva').delete().eq('id', reserva.id);
      return { ok: false, error: gravado.error, aceiteCodigo: gravado.codigo };
    }
    aceite = { evidenciaHash: gravado.evidenciaHash, aceitoEm: gravado.aceitoEm };
  }

  // Registro atômico do uso do cupom — trava final (lock + recheck) contra
  // corrida no limite de uso entre a pré-visualização e este momento.
  if (cupomAplicado) {
    const { data: usoOk } = await supabaseAdmin.rpc('registrar_uso_cupom', {
      p_cupom_id: cupomAplicado.id,
      p_cliente_id: user.id,
      p_reserva_id: reserva.id,
      p_valor_desconto: descontoValor,
    });
    if (!usoOk) {
      await supabaseAdmin.from('reserva').delete().eq('id', reserva.id);
      return {
        ok: false,
        error: t('ErrosReserva.cupom.deixouDeValer'),
      };
    }
  }

  // Aviso no sino do painel (tempo real) só agora, com a reserva gravada por completo — se algo
  // acima falhou, a reserva foi desfeita e o gestor não chegou a ser avisado (SPEC §87).
  const { error: notifErr } = await supabaseAdmin.rpc('notificar_gestor_nova_solicitacao', { p_reserva_id: reserva.id });
  if (notifErr) console.error('[criarReserva] falha ao notificar o gestor no painel', reserva.id, notifErr.message);

  // Avisa o gestor por e-mail depois da resposta ao cliente (falha não afeta a solicitação).
  after(() => notificarGestorNovaSolicitacao(reserva.id));
  // Confirma o recebimento ao cliente, no idioma dele (SPEC §112).
  after(() => emailSolicitacaoRecebida(reserva.id));
  // E por WhatsApp, quando ligado (SPEC §110.8).
  after(() => whatsappSolicitacaoGestor(reserva.id));

  return { ok: true, reservaId: reserva.id, aceite };
}
