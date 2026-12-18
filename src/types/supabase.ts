import type { ConfirmacaoTipo, DispositivoTipo, GeoGpsStatus } from '@/lib/termos/tipos';

export type UserRole = 'admin' | 'gestor' | 'cliente';
/** Pedido de acesso de gestor — aprovado ou recusado pelo admin (SPEC §62). */
export type SolicitacaoGestorStatus = 'pendente' | 'aprovada' | 'recusada';
/** Tipos da central de notificações (cliente: SPEC §64; gestor: SPEC §87). */
export type NotificacaoTipo =
  | 'reserva_solicitada' // só gestor: nova solicitação de reserva
  | 'reserva_confirmada'
  | 'reserva_recusada'
  | 'reserva_cancelada'
  | 'reserva_expirada'
  | 'reserva_concluida'
  | 'aguardando_pagamento'
  | 'pagamento_aprovado'
  | 'pagamento_recusado'
  | 'reembolso'
  | 'mensagem'
  | 'documento_vencendo' // só gestor: documento da embarcação/condutor vencendo ou vencido (SPEC §95)
  | 'cobranca_avulsa' // cobrança avulsa criada/expirada/cancelada (SPEC §34.16)
  | 'lembrete_passeio' // lembrete D-1 / H-3 do passeio confirmado (SPEC §96)
  | 'perfil_operador_aprovado' // só gestor: perfil de operador aprovado e publicado (SPEC §100)
  | 'perfil_operador_ajustes' // só gestor: perfil devolvido ou retirado do ar, com recado da equipe (SPEC §100)
  | 'repasse_realizado' // só gestor: o Boatzy registrou um repasse a ele (SPEC §101)
  | 'equipe_convite' // pessoa adicionada à equipe de um gestor com acesso ao painel (SPEC §122)
  | 'equipe_resposta' // só gestor: membro da equipe respondeu uma solicitação ou o convite (SPEC §122)
  | 'politica_cancelamento'; // só gestor: política de cancelamento alterada, substituída ou conferência do comprimento (SPEC §125)
/** Repasse ao gestor (SPEC §101). */
export type RepasseStatus = 'pago' | 'cancelado';
export type RepasseMetodo = 'pix' | 'ted' | 'doc' | 'outro';
/** Situação de um pedido pago quanto ao repasse (view `pedido_repasse_situacao`). */
export type SituacaoRepasse =
  | 'aguardando_recebimento' // pago, mas o Asaas ainda não liquidou (cartão ~D+32)
  | 'aguardando_passeio'
  | 'aguardando_prazo' // passeio feito, dentro do prazo de espera (48h)
  | 'a_repassar'
  | 'retido' // disputa, reembolso parcial ou reserva encerrada
  | 'reembolsado'
  | 'repassado';
export type RecebimentoTipo = 'pix' | 'conta';
/** Como o cliente conheceu o Boatzy (informado ao solicitar a reserva) — SPEC §114. */
export type IndicacaoOrigem = 'parceiro' | 'instagram' | 'facebook' | 'google' | 'outro';
/** Regra de comissão do parceiro: taxa fixa em R$ (padrão) ou porcentagem — SPEC §114. */
export type ParceiroComissaoTipo = 'fixa' | 'percentual';
/** Situação da comissão de um parceiro (view `comissao_parceiro_situacao`) — SPEC §116. */
export type SituacaoComissao =
  | 'a_pagar' | 'aguardando_liberacao' | 'aguardando_recebimento' | 'sem_regra'
  | 'bloqueada' | 'retida' | 'cancelada' | 'paga';
export type PixTipoChave = 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria';
export type TipoConta = 'corrente' | 'poupanca';
export type ContaGrupo = 'ativo' | 'passivo' | 'receita' | 'despesa';
export type LancamentoTipo = 'recebimento' | 'repasse' | 'estorno' | 'ajuste';
/** Destino + dados do gestor congelados no repasse (`repasse.destino_snapshot`). */
export type DestinoRepasse = {
  gestor_nome: string | null;
  gestor_documento: string | null;
  recebimento_id: string;
  tipo: RecebimentoTipo;
  pix_tipo_chave: PixTipoChave | null;
  pix_chave: string | null;
  banco_codigo: string | null;
  banco_nome: string | null;
  agencia: string | null;
  conta: string | null;
  conta_digito: string | null;
  tipo_conta: TipoConta | null;
  titular_nome: string;
  titular_documento: string;
};
/** Perfil do operador (foto + biografia) — aprovado pelo admin antes de ir ao site (SPEC §100). */
export type OperadorPerfilStatus = 'rascunho' | 'em_analise' | 'aprovado' | 'devolvido' | 'retirado';
export type OperadorPerfilEventoTipo = 'enviado' | 'recolhido' | 'aprovado' | 'devolvido' | 'retirado' | 'restaurado';
/** Conteúdo guardado em `operador_perfil.publicado`. */
export type OperadorPerfilConteudo = {
  nome_publico: string | null;
  headline: string | null;
  bio: string | null;
  foto_url: string | null;
};
/** Linha do tempo de comunicações da reserva (SPEC §96). */
export type ComunicacaoPapel = 'cliente' | 'gestor';
export type ComunicacaoCanal = 'email' | 'notificacao' | 'whatsapp';
export type VerificacaoWhatsappStatus = 'enviado' | 'falhou' | 'verificado' | 'substituido';
export type ComunicacaoStatus = 'agendado' | 'enviado' | 'falhou' | 'dispensado' | 'pendente_integracao';
/** Documentos da embarcação e do condutor (SPEC §95). */
export type DocumentoTipo = 'tie' | 'tiem' | 'dpem' | 'prpm' | 'cha' | 'cir' | 'outro';
export type DocumentoEscopo = 'embarcacao' | 'condutor';
export type DocumentoOrigem = 'pdf' | 'ocr' | 'manual';
/** Papel do membro da equipe (SPEC §95). */
export type EquipeFuncao = 'marinheiro' | 'capitao' | 'auxiliar';
/** Quem vê a notificação: sino do site (cliente) ou sino do painel (gestor) — SPEC §87. */
export type NotificacaoPublico = 'cliente' | 'gestor';
/** Status de publicação (embarcação e roteiro) — pipeline de aprovação, SPEC §45. */
export type PublicacaoStatus = 'em_analise' | 'retorno' | 'ativo' | 'inativo' | 'em_manutencao';
export type EmbarcacaoStatus = PublicacaoStatus;
export type PrecoRegraTipo = 'dia_semana' | 'periodo_anual' | 'data_fixa';
export type ModalidadeCapitao = 'sem_capitao' | 'com_capitao' | 'opcional';
export type CatalogoTipo = 'produto' | 'servico';
/** Cancelamento com reembolso — SPEC §127. */
export type ReservaCanceladaPor = 'cliente' | 'gestor' | 'equipe' | 'suporte' | 'clima';
/** Suporte cancelou a pedido de quem (SPEC §130). */
export type ReservaCanceladaEmNomeDe = 'cliente' | 'gestor';
export type CancelamentoReembolsoModo = 'desligado' | 'teste' | 'ligado';
export type ReembolsoOrigem = ReservaCanceladaPor;
export type ReembolsoItem = 'reserva' | 'avulsa';
export type ReembolsoRegra = 'arrependimento' | 'faixa' | 'integral' | 'manual';
export type ReembolsoStatus = 'pendente' | 'processando' | 'concluido' | 'falhou' | 'cancelado';
export type ReembolsoMetodo = 'gateway' | 'manual';

export type ReservaStatus =
  | 'pendente'
  | 'aguardando_pagamento' // aceita pelo gestor, aguardando o pagamento do cliente (segura a data)
  | 'confirmada'
  | 'recusada'
  | 'cancelada'
  | 'concluida'
  | 'expirada'; // prazo de pagamento acabou sem pagamento (libera a data)
export type ReservaTipo = 'roteiro' | 'embarcacao';
/** Modelo de cobrança usado na solicitação: Roteiro (diária única), Por Diária ou Por Pessoa. */
export type ReservaModalidadePreco = 'roteiro' | 'diaria' | 'pessoa';
/** Como a capacidade do modelo Por Pessoa é controlada — ver `roteiro.preco_pessoa_modo_capacidade`. */
export type PrecoPessoaModoCapacidade = 'compartilhado' | 'exclusivo';
export type AvaliacaoStatus = 'pendente' | 'aprovada';
export type AnuncioVendaStatus = 'em_analise' | 'retorno' | 'ativo' | 'pausado' | 'vendido' | 'cancelado';
export type AnuncioInteracaoTipo =
  | 'visualizou'
  | 'revelou_contato'
  | 'favoritou'
  | 'compartilhou'
  | 'conversou';
export type CupomTipoDesconto = 'percentual' | 'valor_fixo';
export type TermoUsoStatus = 'rascunho' | 'publicado' | 'arquivado';
/** Estado de processamento de um evento de webhook do Asaas — ver SPEC §34. */
export type AsaasWebhookEventoStatus = 'pendente' | 'processando' | 'processado' | 'ignorado' | 'erro';
/** Pagamentos — ver SPEC §34.8 (migration 20260930b_pagamentos_modelo). */
export type AsaasAmbienteDb = 'sandbox' | 'producao';
export type FormaPagamentoCodigo = 'pix' | 'cartao_credito';
/** Gateway que processa a forma/tentativa: Pix no Asaas, cartão na Pagar.me (Stone) — SPEC §109. */
export type GatewayPagamento = 'asaas' | 'pagarme';
export type PedidoStatus =
  | 'aguardando_pagamento' | 'pago' | 'expirado' | 'cancelado' | 'reembolsado' | 'reembolsado_parcial' | 'em_disputa';
export type PedidoDescontoTipo = 'cupom' | 'manual' | 'promocional';
/** 'reserva' = pedido do aceite (1 por reserva); 'avulso' = cobrança avulsa do gestor (SPEC §34.16). */
export type PedidoTipo = 'reserva' | 'avulso';
export type PedidoItemOrigem = 'catalogo' | 'livre';
export type PedidoItemTipo = 'produto' | 'servico' | 'taxa' | 'outro';
export type PedidoEventoAtor = 'gestor' | 'cliente' | 'admin' | 'sistema';
export type PagamentoStatus =
  | 'pendente' | 'em_analise' | 'confirmado' | 'recebido' | 'recusado' | 'vencido' | 'cancelado'
  | 'estorno_em_andamento' | 'estornado' | 'estornado_parcial' | 'em_disputa';
export type PagamentoParcelaStatus = 'pendente' | 'confirmado' | 'recebido' | 'cancelado' | 'estornado' | 'em_disputa';
export type PagamentoEstornoOrigem = 'cliente' | 'gestor' | 'admin' | 'chargeback' | 'asaas' | 'pagarme';
export type PagamentoEstornoStatus = 'solicitado' | 'em_andamento' | 'concluido' | 'cancelado';
/** Em nome de quem sai o pagamento: o próprio cliente, outra pessoa (CPF) ou empresa (CNPJ) — SPEC §97. */
export type PagamentoTomadorTipo = 'proprio' | 'cpf' | 'cnpj';

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

/** Situação de uma matéria de Conteúdo do site → Experiências (SPEC §131). */
export type ExperienciaStatus = 'rascunho' | 'publicado';

export type Database = {
  public: {
    Tables: {
      reserva: {
        Row: {
          id: string;
          tipo: ReservaTipo;
          roteiro_id: string | null;
          embarcacao_id: string | null;
          cliente_id: string;
          owner_id: string;
          data_reserva: string;
          flexibilidade: number | null;
          quantidade_pessoas: number;
          item_nome: string;
          preco_base: number | null;
          modalidade_preco: ReservaModalidadePreco;
          quantidade_diarias: number | null;
          data_fim_reserva: string | null;
          total_adicionais: number;
          taxa_servico: number | null;
          taxa_percent: number | null;
          total_estimado: number | null;
          status: ReservaStatus;
          observacao_gestor: string | null;
          solicitado_em: string;
          respondido_em: string | null;
          /** Quem respondeu a solicitação (gestor ou membro da equipe) — SPEC §122. */
          respondido_por: string | null;
          respondido_por_membro_id: string | null;
          respondido_por_nome: string | null;
          cancelada_em: string | null;
          pagamento_exigido: boolean;
          aceita_em: string | null;
          expirada_em: string | null;
          cupom_id: string | null;
          cupom_codigo: string | null;
          desconto_valor: number;
          indicacao_origem: IndicacaoOrigem | null;
          indicacao_outro: string | null;
          parceiro_id: string | null;
          parceiro_codigo: string | null;
          /** Regra de comissão do parceiro vigente na solicitação (snapshot) — SPEC §116. */
          parceiro_comissao_tipo: ParceiroComissaoTipo | null;
          parceiro_comissao_valor: number | null;
          /** Política de cancelamento congelada na solicitação — SPEC §125. */
          politica_versao_id: string | null;
          politica_prazos: Json | null;
          inicio_passeio_em: string | null;
          periodo_pico_nome: string | null;
          /** Até quando o arrependimento devolve 100% (gravado no pagamento). */
          arrependimento_ate: string | null;
          politica_termo_id: string | null;
          politica_aceita_em: string | null;
          politica_aceite_ip: string | null;
          politica_aceite_user_agent: string | null;
          /** Quem cancelou, a pessoa e o motivo — SPEC §127. */
          cancelada_por: ReservaCanceladaPor | null;
          cancelada_por_usuario: string | null;
          cancelamento_motivo: string | null;
          /** C4 (SPEC §130): nome congelado, membro da equipe e "em nome de" (só suporte). */
          cancelada_por_nome: string | null;
          cancelada_por_membro_id: string | null;
          cancelada_em_nome_de: ReservaCanceladaEmNomeDe | null;
          /** D25: registro do não comparecimento (só registro — não mexe em valores). */
          nao_compareceu_em: string | null;
          nao_compareceu_por: string | null;
          nao_compareceu_membro_id: string | null;
          nao_compareceu_por_nome: string | null;
          nao_compareceu_obs: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          tipo?: ReservaTipo;
          roteiro_id?: string | null;
          embarcacao_id?: string | null;
          cliente_id: string;
          owner_id: string;
          data_reserva: string;
          flexibilidade?: number | null;
          quantidade_pessoas: number;
          item_nome: string;
          preco_base?: number | null;
          modalidade_preco?: ReservaModalidadePreco;
          quantidade_diarias?: number | null;
          data_fim_reserva?: string | null;
          total_adicionais?: number;
          taxa_servico?: number | null;
          taxa_percent?: number | null;
          total_estimado?: number | null;
          status?: ReservaStatus;
          observacao_gestor?: string | null;
          solicitado_em?: string;
          respondido_em?: string | null;
          respondido_por?: string | null;
          respondido_por_membro_id?: string | null;
          respondido_por_nome?: string | null;
          cancelada_em?: string | null;
          pagamento_exigido?: boolean;
          aceita_em?: string | null;
          expirada_em?: string | null;
          cupom_id?: string | null;
          cupom_codigo?: string | null;
          desconto_valor?: number;
          indicacao_origem?: IndicacaoOrigem | null;
          indicacao_outro?: string | null;
          parceiro_id?: string | null;
          parceiro_codigo?: string | null;
          parceiro_comissao_tipo?: ParceiroComissaoTipo | null;
          parceiro_comissao_valor?: number | null;
          politica_versao_id?: string | null;
          politica_prazos?: Json | null;
          inicio_passeio_em?: string | null;
          periodo_pico_nome?: string | null;
          arrependimento_ate?: string | null;
          politica_termo_id?: string | null;
          politica_aceita_em?: string | null;
          politica_aceite_ip?: string | null;
          politica_aceite_user_agent?: string | null;
          cancelada_por?: ReservaCanceladaPor | null;
          cancelada_por_usuario?: string | null;
          cancelamento_motivo?: string | null;
          cancelada_por_nome?: string | null;
          cancelada_por_membro_id?: string | null;
          cancelada_em_nome_de?: ReservaCanceladaEmNomeDe | null;
          nao_compareceu_em?: string | null;
          nao_compareceu_por?: string | null;
          nao_compareceu_membro_id?: string | null;
          nao_compareceu_por_nome?: string | null;
          nao_compareceu_obs?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          tipo?: ReservaTipo;
          roteiro_id?: string | null;
          embarcacao_id?: string | null;
          cliente_id?: string;
          owner_id?: string;
          data_reserva?: string;
          flexibilidade?: number | null;
          quantidade_pessoas?: number;
          item_nome?: string;
          preco_base?: number | null;
          modalidade_preco?: ReservaModalidadePreco;
          quantidade_diarias?: number | null;
          data_fim_reserva?: string | null;
          total_adicionais?: number;
          taxa_servico?: number | null;
          taxa_percent?: number | null;
          total_estimado?: number | null;
          status?: ReservaStatus;
          observacao_gestor?: string | null;
          solicitado_em?: string;
          respondido_em?: string | null;
          respondido_por?: string | null;
          respondido_por_membro_id?: string | null;
          respondido_por_nome?: string | null;
          cancelada_em?: string | null;
          pagamento_exigido?: boolean;
          aceita_em?: string | null;
          expirada_em?: string | null;
          cupom_id?: string | null;
          cupom_codigo?: string | null;
          desconto_valor?: number;
          indicacao_origem?: IndicacaoOrigem | null;
          indicacao_outro?: string | null;
          parceiro_id?: string | null;
          parceiro_codigo?: string | null;
          parceiro_comissao_tipo?: ParceiroComissaoTipo | null;
          parceiro_comissao_valor?: number | null;
          politica_versao_id?: string | null;
          politica_prazos?: Json | null;
          inicio_passeio_em?: string | null;
          periodo_pico_nome?: string | null;
          arrependimento_ate?: string | null;
          politica_termo_id?: string | null;
          politica_aceita_em?: string | null;
          politica_aceite_ip?: string | null;
          politica_aceite_user_agent?: string | null;
          cancelada_por?: ReservaCanceladaPor | null;
          cancelada_por_usuario?: string | null;
          cancelamento_motivo?: string | null;
          cancelada_por_nome?: string | null;
          cancelada_por_membro_id?: string | null;
          cancelada_em_nome_de?: ReservaCanceladaEmNomeDe | null;
          nao_compareceu_em?: string | null;
          nao_compareceu_por?: string | null;
          nao_compareceu_membro_id?: string | null;
          nao_compareceu_por_nome?: string | null;
          nao_compareceu_obs?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reserva_roteiro_id_fkey';
            columns: ['roteiro_id'];
            isOneToOne: false;
            referencedRelation: 'roteiro';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reserva_cliente_id_fkey';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reserva_cupom_id_fkey';
            columns: ['cupom_id'];
            isOneToOne: false;
            referencedRelation: 'cupom';
            referencedColumns: ['id'];
          },
        ];
      };
      reserva_adicional: {
        Row: {
          id: string;
          reserva_id: string;
          roteiro_catalogo_id: string | null;
          descricao: string;
          valor: number;
          tipo: CatalogoTipo;
          created_at: string;
        };
        Insert: {
          id?: string;
          reserva_id: string;
          roteiro_catalogo_id?: string | null;
          descricao: string;
          valor: number;
          tipo: CatalogoTipo;
          created_at?: string;
        };
        Update: {
          id?: string;
          reserva_id?: string;
          roteiro_catalogo_id?: string | null;
          descricao?: string;
          valor?: number;
          tipo?: CatalogoTipo;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reserva_adicional_reserva_id_fkey';
            columns: ['reserva_id'];
            isOneToOne: false;
            referencedRelation: 'reserva';
            referencedColumns: ['id'];
          },
        ];
      };
      favorito: {
        Row: {
          id: string;
          user_id: string;
          roteiro_id: string | null;
          embarcacao_id: string | null;
          anuncio_venda_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          roteiro_id?: string | null;
          embarcacao_id?: string | null;
          anuncio_venda_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          roteiro_id?: string | null;
          embarcacao_id?: string | null;
          anuncio_venda_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'favorito_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'favorito_roteiro_id_fkey';
            columns: ['roteiro_id'];
            isOneToOne: false;
            referencedRelation: 'roteiro';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'favorito_embarcacao_id_fkey';
            columns: ['embarcacao_id'];
            isOneToOne: false;
            referencedRelation: 'embarcacao';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'favorito_anuncio_venda_id_fkey';
            columns: ['anuncio_venda_id'];
            isOneToOne: false;
            referencedRelation: 'anuncio_venda';
            referencedColumns: ['id'];
          },
        ];
      };
      avaliacao: {
        Row: {
          id: string;
          reserva_id: string;
          cliente_id: string;
          roteiro_id: string | null;
          embarcacao_id: string | null;
          nota: number;
          comentario: string | null;
          status: AvaliacaoStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          reserva_id: string;
          cliente_id: string;
          roteiro_id?: string | null;
          embarcacao_id?: string | null;
          nota: number;
          comentario?: string | null;
          status?: AvaliacaoStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          reserva_id?: string;
          cliente_id?: string;
          roteiro_id?: string | null;
          embarcacao_id?: string | null;
          nota?: number;
          comentario?: string | null;
          status?: AvaliacaoStatus;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'avaliacao_reserva_id_fkey';
            columns: ['reserva_id'];
            isOneToOne: true;
            referencedRelation: 'reserva';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'avaliacao_cliente_id_fkey';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      users: {
        Row: {
          id: string;
          name: string;
          email: string;
          cpf_cnpj: string | null;
          documento_estrangeiro: string | null;
          pais_documento: string | null;
          phone: string | null;
          birthday: string | null;
          avatar_url: string | null;
          endereco_cep: string | null;
          endereco_estado_id: number | null;
          endereco_municipio_id: number | null;
          endereco_bairro: string | null;
          endereco_logradouro: string | null;
          endereco_numero: string | null;
          endereco_complemento: string | null;
          notif_email_conversas: boolean;
          idioma: string | null;
          chat_aviso_ciente_em: string | null;
          /** Celular confirmado por código no WhatsApp (SPEC §110) — verificado quando === phone. Só o servidor grava. */
          phone_verificado: string | null;
          phone_verificado_em: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          name: string;
          email: string;
          cpf_cnpj?: string | null;
          documento_estrangeiro?: string | null;
          pais_documento?: string | null;
          phone?: string | null;
          birthday?: string | null;
          avatar_url?: string | null;
          endereco_cep?: string | null;
          endereco_estado_id?: number | null;
          endereco_municipio_id?: number | null;
          endereco_bairro?: string | null;
          endereco_logradouro?: string | null;
          endereco_numero?: string | null;
          endereco_complemento?: string | null;
          notif_email_conversas?: boolean;
          idioma?: string | null;
          chat_aviso_ciente_em?: string | null;
          phone_verificado?: string | null;
          phone_verificado_em?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          email?: string;
          cpf_cnpj?: string | null;
          documento_estrangeiro?: string | null;
          pais_documento?: string | null;
          phone?: string | null;
          birthday?: string | null;
          avatar_url?: string | null;
          endereco_cep?: string | null;
          endereco_estado_id?: number | null;
          endereco_municipio_id?: number | null;
          endereco_bairro?: string | null;
          endereco_logradouro?: string | null;
          endereco_numero?: string | null;
          endereco_complemento?: string | null;
          notif_email_conversas?: boolean;
          idioma?: string | null;
          chat_aviso_ciente_em?: string | null;
          phone_verificado?: string | null;
          phone_verificado_em?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      /** Evidência do consentimento de cookies (LGPD) — SPEC §66. */
      consentimento_cookies: {
        Row: {
          id: string;
          visitante_id: string;
          user_id: string | null;
          medicao: boolean;
          versao_politica: string;
          origem: 'banner' | 'minha_conta';
          user_agent: string | null;
          criado_em: string;
        };
        Insert: {
          id?: string;
          visitante_id: string;
          user_id?: string | null;
          medicao: boolean;
          versao_politica: string;
          origem: 'banner' | 'minha_conta';
          user_agent?: string | null;
          criado_em?: string;
        };
        Update: {
          id?: string;
          visitante_id?: string;
          user_id?: string | null;
          medicao?: boolean;
          versao_politica?: string;
          origem?: 'banner' | 'minha_conta';
          user_agent?: string | null;
          criado_em?: string;
        };
        Relationships: [];
      };
      /** Central de notificações do cliente — gravada por triggers (SPEC §64). */
      notificacao: {
        Row: {
          id: string;
          user_id: string;
          publico: NotificacaoPublico;
          tipo: NotificacaoTipo;
          titulo: string;
          mensagem: string;
          link: string | null;
          reserva_id: string | null;
          conversa_id: string | null;
          chave: string | null;
          quantidade: number;
          lida_em: string | null;
          criada_em: string;
          dados: Json | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          publico?: NotificacaoPublico;
          tipo: NotificacaoTipo;
          titulo: string;
          mensagem: string;
          link?: string | null;
          reserva_id?: string | null;
          conversa_id?: string | null;
          chave?: string | null;
          quantidade?: number;
          dados?: Json | null;
          lida_em?: string | null;
          criada_em?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          publico?: NotificacaoPublico;
          tipo?: NotificacaoTipo;
          titulo?: string;
          mensagem?: string;
          link?: string | null;
          reserva_id?: string | null;
          conversa_id?: string | null;
          chave?: string | null;
          quantidade?: number;
          dados?: Json | null;
          lida_em?: string | null;
          criada_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notificacao_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      solicitacao_gestor: {
        Row: {
          id: string;
          user_id: string;
          status: SolicitacaoGestorStatus;
          nome: string;
          telefone: string;
          documento: string;
          estado_id: number;
          municipio_id: number;
          qtd_embarcacoes: number;
          mensagem: string | null;
          observacao: string | null;
          observacao_interna: string | null;
          decidido_em: string | null;
          decidido_por: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          status?: SolicitacaoGestorStatus;
          nome: string;
          telefone: string;
          documento: string;
          estado_id: number;
          municipio_id: number;
          qtd_embarcacoes: number;
          mensagem?: string | null;
          observacao?: string | null;
          observacao_interna?: string | null;
          decidido_em?: string | null;
          decidido_por?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          status?: SolicitacaoGestorStatus;
          nome?: string;
          telefone?: string;
          documento?: string;
          estado_id?: number;
          municipio_id?: number;
          qtd_embarcacoes?: number;
          mensagem?: string | null;
          observacao?: string | null;
          observacao_interna?: string | null;
          decidido_em?: string | null;
          decidido_por?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'solicitacao_gestor_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'solicitacao_gestor_decidido_por_fkey';
            columns: ['decidido_por'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'solicitacao_gestor_estado_id_fkey';
            columns: ['estado_id'];
            isOneToOne: false;
            referencedRelation: 'estados';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'solicitacao_gestor_municipio_id_fkey';
            columns: ['municipio_id'];
            isOneToOne: false;
            referencedRelation: 'municipios';
            referencedColumns: ['id'];
          },
        ];
      };
      operador_perfil: {
        Row: {
          owner_id: string;
          nome_publico: string | null;
          headline: string | null;
          bio: string | null;
          foto_url: string | null;
          consentimento_em: string | null;
          status: OperadorPerfilStatus;
          enviado_analise_em: string | null;
          publicado: OperadorPerfilConteudo | null;
          aprovado_em: string | null;
          aprovado_por: string | null;
          primeira_aprovacao_em: string | null;
          revisao: number;
          created_at: string;
          updated_at: string;
        };
        /** Escrita só pelas funções salvar_/decidir_operador_perfil (trigger protege status e publicado). */
        Insert: {
          owner_id: string;
          nome_publico?: string | null;
          headline?: string | null;
          bio?: string | null;
          foto_url?: string | null;
          consentimento_em?: string | null;
        };
        Update: {
          nome_publico?: string | null;
          headline?: string | null;
          bio?: string | null;
          foto_url?: string | null;
          consentimento_em?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'operador_perfil_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: true;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      operador_perfil_evento: {
        Row: {
          id: string;
          owner_id: string;
          tipo: OperadorPerfilEventoTipo;
          status_anterior: string | null;
          status_novo: string;
          observacao: string | null;
          observacao_interna: string | null;
          snapshot: OperadorPerfilConteudo | null;
          ator_id: string | null;
          ator_papel: 'gestor' | 'admin';
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          tipo: OperadorPerfilEventoTipo;
          status_anterior?: string | null;
          status_novo: string;
          observacao?: string | null;
          observacao_interna?: string | null;
          snapshot?: OperadorPerfilConteudo | null;
          ator_id?: string | null;
          ator_papel: 'gestor' | 'admin';
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: 'operador_perfil_evento_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'operador_perfil_evento_ator_id_fkey';
            columns: ['ator_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      user_roles: {
        Row: {
          id: string;
          user_id: string;
          role: UserRole;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          role: UserRole;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          role?: UserRole;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_roles_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      taxa_plataforma: {
        Row: {
          id: string;
          taxa_percent: number;
          descricao: string | null;
          singleton: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          taxa_percent: number;
          descricao?: string | null;
          singleton?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          taxa_percent?: number;
          descricao?: string | null;
          singleton?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      usuario_taxa: {
        Row: {
          id: string;
          user_id: string;
          taxa_percent: number;
          ativo: boolean;
          data_validade: string | null;
          observacao: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          taxa_percent: number;
          ativo?: boolean;
          data_validade?: string | null;
          observacao?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          taxa_percent?: number;
          ativo?: boolean;
          data_validade?: string | null;
          observacao?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'usuario_taxa_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      estados: {
        Row: {
          id: number;
          uf: string;
          nome: string;
          latitude: number | null;
          longitude: number | null;
          regiao: string | null;
        };
        Insert: {
          id: number;
          uf: string;
          nome: string;
          latitude?: number | null;
          longitude?: number | null;
          regiao?: string | null;
        };
        Update: {
          id?: number;
          uf?: string;
          nome?: string;
          latitude?: number | null;
          longitude?: number | null;
          regiao?: string | null;
        };
        Relationships: [];
      };
      municipios: {
        Row: {
          id: number;
          nome: string;
          latitude: number | null;
          longitude: number | null;
          capital: boolean;
          estado_id: number;
          siafi_id: number | null;
          ddd: number | null;
          fuso_horario: string | null;
        };
        Insert: {
          id: number;
          nome: string;
          latitude?: number | null;
          longitude?: number | null;
          capital?: boolean;
          estado_id: number;
          siafi_id?: number | null;
          ddd?: number | null;
          fuso_horario?: string | null;
        };
        Update: {
          id?: number;
          nome?: string;
          latitude?: number | null;
          longitude?: number | null;
          capital?: boolean;
          estado_id?: number;
          siafi_id?: number | null;
          ddd?: number | null;
          fuso_horario?: string | null;
        };
        Relationships: [];
      };
      embarcacao_tipo: {
        Row: { id: string; nome: string; nome_en: string | null; nome_es: string | null };
        Insert: { id?: string; nome: string; nome_en?: string | null; nome_es?: string | null };
        Update: { id?: string; nome?: string; nome_en?: string | null; nome_es?: string | null };
        Relationships: [];
      };
      embarcacao: {
        Row: {
          id: string;
          owner_id: string;
          nome: string;
          descricao: string | null;
          capacidade: number | null;
          comprimento: number | null;
          comprimento_unidade: 'm' | 'pes';
          quartos: number | null;
          banheiros: number | null;
          tripulacao: number | null;
          /** Regras a bordo definidas pelo dono (até 20). */
          regras: string[];
          embarcacao_tipo_id: string | null;
          municipio_id: number | null;
          cep: string | null;
          bairro: string | null;
          logradouro: string | null;
          logradouro_numero: string | null;
          complemento: string | null;
          latitude: number | null;
          longitude: number | null;
          status: EmbarcacaoStatus;
          modalidade_capitao: ModalidadeCapitao;
          preco_base: number | null;
          disponibilidade_dias_semana: number[] | null;
          created_at: string;
          updated_at: string;
          data_criacao: string;
          /** Pipeline de aprovação — colunas de controle (só mudam via transicionar_publicacao). */
          status_alterado_em: string;
          enviado_analise_em: string | null;
          aprovado_em: string | null;
          aprovado_por: string | null;
          primeira_aprovacao_em: string | null;
          revisao: number;
          snapshot_aprovado: Record<string, unknown> | null;
          /** Política de cancelamento em vigor, herdada pelos passeios sem política própria (SPEC §125). */
          politica_cancelamento_id: string;
          /** Política usada nas datas de pico (liberada em pico); null = desligado. */
          politica_pico_id: string | null;
          /** Política pedida que aguarda a conferência do comprimento pelo admin. */
          politica_solicitada_id: string | null;
          politica_solicitada_em: string | null;
          comprimento_conferido_em: string | null;
          comprimento_conferido_por: string | null;
        };
        Insert: {
          id?: string;
          owner_id: string;
          nome: string;
          descricao?: string | null;
          capacidade?: number | null;
          comprimento?: number | null;
          comprimento_unidade?: 'm' | 'pes';
          quartos?: number | null;
          banheiros?: number | null;
          tripulacao?: number | null;
          regras?: string[];
          embarcacao_tipo_id?: string | null;
          municipio_id?: number | null;
          cep?: string | null;
          bairro?: string | null;
          logradouro?: string | null;
          logradouro_numero?: string | null;
          complemento?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          status?: EmbarcacaoStatus;
          modalidade_capitao?: ModalidadeCapitao;
          preco_base?: number | null;
          disponibilidade_dias_semana?: number[] | null;
          created_at?: string;
          updated_at?: string;
          data_criacao?: string;
          politica_cancelamento_id?: string;
          politica_pico_id?: string | null;
          politica_solicitada_id?: string | null;
          politica_solicitada_em?: string | null;
        };
        Update: {
          id?: string;
          owner_id?: string;
          nome?: string;
          descricao?: string | null;
          capacidade?: number | null;
          comprimento?: number | null;
          comprimento_unidade?: 'm' | 'pes';
          quartos?: number | null;
          banheiros?: number | null;
          tripulacao?: number | null;
          regras?: string[];
          embarcacao_tipo_id?: string | null;
          municipio_id?: number | null;
          cep?: string | null;
          bairro?: string | null;
          logradouro?: string | null;
          logradouro_numero?: string | null;
          complemento?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          status?: EmbarcacaoStatus;
          modalidade_capitao?: ModalidadeCapitao;
          preco_base?: number | null;
          disponibilidade_dias_semana?: number[] | null;
          updated_at?: string;
          data_criacao?: string;
          politica_cancelamento_id?: string;
          politica_pico_id?: string | null;
          politica_solicitada_id?: string | null;
          politica_solicitada_em?: string | null;
          comprimento_conferido_em?: string | null;
          comprimento_conferido_por?: string | null;
        };
        Relationships: [];
      };
      embarcacao_disponibilidade_bloqueio: {
        Row: {
          id: string;
          embarcacao_id: string;
          data: string;
          motivo: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          embarcacao_id: string;
          data: string;
          motivo?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          embarcacao_id?: string;
          data?: string;
          motivo?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      embarcacao_preco_regra: {
        Row: {
          id: string;
          embarcacao_id: string;
          nome: string;
          valor: number;
          tipo: PrecoRegraTipo;
          prioridade: number;
          ativo: boolean;
          dias_semana: number[] | null;
          periodo_mes_inicio: number | null;
          periodo_dia_inicio: number | null;
          periodo_mes_fim: number | null;
          periodo_dia_fim: number | null;
          data_inicio: string | null;
          data_fim: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          embarcacao_id: string;
          nome: string;
          valor: number;
          tipo: PrecoRegraTipo;
          prioridade?: number;
          ativo?: boolean;
          dias_semana?: number[] | null;
          periodo_mes_inicio?: number | null;
          periodo_dia_inicio?: number | null;
          periodo_mes_fim?: number | null;
          periodo_dia_fim?: number | null;
          data_inicio?: string | null;
          data_fim?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          embarcacao_id?: string;
          nome?: string;
          valor?: number;
          tipo?: PrecoRegraTipo;
          prioridade?: number;
          ativo?: boolean;
          dias_semana?: number[] | null;
          periodo_mes_inicio?: number | null;
          periodo_dia_inicio?: number | null;
          periodo_mes_fim?: number | null;
          periodo_dia_fim?: number | null;
          data_inicio?: string | null;
          data_fim?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      embarcacao_imagens: {
        Row: {
          id: string;
          embarcacao_id: string;
          url_imagem: string;
          titulo: string | null;
          principal: boolean;
          ordem: number;
          data_criacao: string;
        };
        Insert: {
          id?: string;
          embarcacao_id: string;
          url_imagem: string;
          titulo?: string | null;
          principal?: boolean;
          ordem?: number;
          data_criacao?: string;
        };
        Update: {
          id?: string;
          embarcacao_id?: string;
          url_imagem?: string;
          titulo?: string | null;
          principal?: boolean;
          ordem?: number;
          data_criacao?: string;
        };
        Relationships: [];
      };
      comodidade: {
        Row: { id: string; nome: string; nome_en: string | null; nome_es: string | null };
        Insert: { id?: string; nome: string; nome_en?: string | null; nome_es?: string | null };
        Update: { id?: string; nome?: string; nome_en?: string | null; nome_es?: string | null };
        Relationships: [];
      };
      embarcacao_comodidades: {
        Row: { id: string; embarcacao_id: string; comodidade_id: string };
        Insert: { id?: string; embarcacao_id: string; comodidade_id: string };
        Update: { id?: string; embarcacao_id?: string; comodidade_id?: string };
        Relationships: [];
      };
      equipamentos_seguranca: {
        Row: { id: string; nome: string; nome_en: string | null; nome_es: string | null };
        Insert: { id?: string; nome: string; nome_en?: string | null; nome_es?: string | null };
        Update: { id?: string; nome?: string; nome_en?: string | null; nome_es?: string | null };
        Relationships: [];
      };
      embarcacao_equipamentos_seguranca: {
        Row: { id: string; embarcacao_id: string; equipamento_seguranca_id: string };
        Insert: { id?: string; embarcacao_id: string; equipamento_seguranca_id: string };
        Update: { id?: string; embarcacao_id?: string; equipamento_seguranca_id?: string };
        Relationships: [];
      };
      acessorios: {
        Row: { id: string; nome: string; nome_en: string | null; nome_es: string | null };
        Insert: { id?: string; nome: string; nome_en?: string | null; nome_es?: string | null };
        Update: { id?: string; nome?: string; nome_en?: string | null; nome_es?: string | null };
        Relationships: [];
      };
      embarcacao_acessorios: {
        Row: { id: string; embarcacao_id: string; acessorio_id: string };
        Insert: { id?: string; embarcacao_id: string; acessorio_id: string };
        Update: { id?: string; embarcacao_id?: string; acessorio_id?: string };
        Relationships: [];
      };
      roteiro: {
        Row: {
          id: string;
          owner_id: string;
          embarcacao_id: string | null;
          nome: string;
          descricao: string;
          cortesias: string[];
          duracao: string | null;
          duracao_horas: number | null;
          quantidade_pessoas: number | null;
          origem: string | null;
          destino: string | null;
          municipio_id: number | null;
          cep: string | null;
          bairro: string | null;
          logradouro: string | null;
          logradouro_numero: string | null;
          complemento: string | null;
          latitude: number | null;
          longitude: number | null;
          preco_base: number | null;
          preco_diaria_ativo: boolean;
          preco_diaria_valor: number | null;
          preco_diaria_minimo: number;
          preco_pessoa_ativo: boolean;
          preco_pessoa_valor: number | null;
          preco_pessoa_capacidade_minima: number | null;
          preco_pessoa_capacidade_maxima: number | null;
          preco_pessoa_modo_capacidade: PrecoPessoaModoCapacidade;
          disponibilidade_dias_semana: number[] | null;
          janela_reserva_meses: number;
          horario_saida: string | null;
          /** Materializados por trigger — ver 20261010d_roteiro_preco_minimo.sql. */
          preco_minimo: number | null;
          preco_minimo_modelo: ReservaModalidadePreco | null;
          preco_minimo_roteiro: number | null;
          /**
           * Campo computado (função `preco_minimo_cliente`, 20261019): `preco_minimo`
           * + taxa do gestor — o "a partir de" que o cliente vê. Só leitura.
           */
          preco_minimo_cliente: number | null;
          /** Derivado por trigger: roteiro Ativo E embarcação vinculada Ativa (visível no site). */
          ativo: boolean;
          created_at: string;
          updated_at: string;
          status: PublicacaoStatus;
          /** Pipeline de aprovação — colunas de controle (só mudam via transicionar_publicacao). */
          status_alterado_em: string;
          enviado_analise_em: string | null;
          aprovado_em: string | null;
          aprovado_por: string | null;
          primeira_aprovacao_em: string | null;
          revisao: number;
          snapshot_aprovado: Record<string, unknown> | null;
          /** Política própria do passeio; null = usa a da embarcação (SPEC §125). */
          politica_cancelamento_id: string | null;
          /** Pico da política própria (só com política própria). */
          politica_pico_id: string | null;
        };
        Insert: {
          id?: string;
          owner_id: string;
          embarcacao_id?: string | null;
          nome: string;
          descricao: string;
          cortesias?: string[];
          duracao?: string | null;
          duracao_horas?: number | null;
          quantidade_pessoas?: number | null;
          origem?: string | null;
          destino?: string | null;
          municipio_id?: number | null;
          cep?: string | null;
          bairro?: string | null;
          logradouro?: string | null;
          logradouro_numero?: string | null;
          complemento?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          preco_base?: number | null;
          preco_diaria_ativo?: boolean;
          preco_diaria_valor?: number | null;
          preco_diaria_minimo?: number;
          preco_pessoa_ativo?: boolean;
          preco_pessoa_valor?: number | null;
          preco_pessoa_capacidade_minima?: number | null;
          preco_pessoa_capacidade_maxima?: number | null;
          preco_pessoa_modo_capacidade?: PrecoPessoaModoCapacidade;
          disponibilidade_dias_semana?: number[] | null;
          janela_reserva_meses?: number;
          horario_saida?: string | null;
          ativo?: boolean;
          politica_cancelamento_id?: string | null;
          politica_pico_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          embarcacao_id?: string | null;
          nome?: string;
          descricao?: string;
          cortesias?: string[];
          duracao?: string | null;
          duracao_horas?: number | null;
          quantidade_pessoas?: number | null;
          origem?: string | null;
          destino?: string | null;
          municipio_id?: number | null;
          cep?: string | null;
          bairro?: string | null;
          logradouro?: string | null;
          logradouro_numero?: string | null;
          complemento?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          preco_base?: number | null;
          preco_diaria_ativo?: boolean;
          preco_diaria_valor?: number | null;
          preco_diaria_minimo?: number;
          preco_pessoa_ativo?: boolean;
          preco_pessoa_valor?: number | null;
          preco_pessoa_capacidade_minima?: number | null;
          preco_pessoa_capacidade_maxima?: number | null;
          preco_pessoa_modo_capacidade?: PrecoPessoaModoCapacidade;
          disponibilidade_dias_semana?: number[] | null;
          janela_reserva_meses?: number;
          horario_saida?: string | null;
          ativo?: boolean;
          politica_cancelamento_id?: string | null;
          politica_pico_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      roteiro_disponibilidade_bloqueio: {
        Row: {
          id: string;
          roteiro_id: string;
          data: string;
          motivo: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          roteiro_id: string;
          data: string;
          motivo?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          roteiro_id?: string;
          data?: string;
          motivo?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      /** Exceções de disponibilidade por data (migration 20261017): false = dia fechado; true = dia aberto fora da operação. */
      roteiro_disponibilidade_dia: {
        Row: {
          roteiro_id: string;
          data: string;
          disponivel: boolean;
          created_at: string;
        };
        Insert: {
          roteiro_id: string;
          data: string;
          disponivel: boolean;
          created_at?: string;
        };
        Update: {
          roteiro_id?: string;
          data?: string;
          disponivel?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      roteiro_parada: {
        Row: {
          id: string;
          roteiro_id: string;
          ordem: number;
          nome: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          roteiro_id: string;
          ordem: number;
          nome: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          roteiro_id?: string;
          ordem?: number;
          nome?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      roteiro_preco_regra: {
        Row: {
          id: string;
          roteiro_id: string;
          nome: string;
          valor: number;
          tipo: PrecoRegraTipo;
          prioridade: number;
          ativo: boolean;
          dias_semana: number[] | null;
          periodo_mes_inicio: number | null;
          periodo_dia_inicio: number | null;
          periodo_mes_fim: number | null;
          periodo_dia_fim: number | null;
          data_inicio: string | null;
          data_fim: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          roteiro_id: string;
          nome: string;
          valor: number;
          tipo: PrecoRegraTipo;
          prioridade?: number;
          ativo?: boolean;
          dias_semana?: number[] | null;
          periodo_mes_inicio?: number | null;
          periodo_dia_inicio?: number | null;
          periodo_mes_fim?: number | null;
          periodo_dia_fim?: number | null;
          data_inicio?: string | null;
          data_fim?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          roteiro_id?: string;
          nome?: string;
          valor?: number;
          tipo?: PrecoRegraTipo;
          prioridade?: number;
          ativo?: boolean;
          dias_semana?: number[] | null;
          periodo_mes_inicio?: number | null;
          periodo_dia_inicio?: number | null;
          periodo_mes_fim?: number | null;
          periodo_dia_fim?: number | null;
          data_inicio?: string | null;
          data_fim?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      roteiro_imagens: {
        Row: {
          id: string;
          roteiro_id: string;
          url_imagem: string;
          titulo: string | null;
          principal: boolean;
          ordem: number;
          data_criacao: string;
        };
        Insert: {
          id?: string;
          roteiro_id: string;
          url_imagem: string;
          titulo?: string | null;
          principal?: boolean;
          ordem?: number;
          data_criacao?: string;
        };
        Update: {
          id?: string;
          roteiro_id?: string;
          url_imagem?: string;
          titulo?: string | null;
          principal?: boolean;
          ordem?: number;
          data_criacao?: string;
        };
        Relationships: [];
      };
      catalogo: {
        Row: {
          id: string;
          descricao: string;
          valor: number;
          tipo: CatalogoTipo;
          owner_id: string;
          is_boatzy: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          descricao: string;
          valor: number;
          tipo: CatalogoTipo;
          owner_id: string;
          is_boatzy?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          descricao?: string;
          valor?: number;
          tipo?: CatalogoTipo;
          owner_id?: string;
          is_boatzy?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'catalogo_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      roteiro_catalogo: {
        Row: {
          id: string;
          roteiro_id: string;
          catalogo_id: string;
          valor_customizado: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          roteiro_id: string;
          catalogo_id: string;
          valor_customizado?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          roteiro_id?: string;
          catalogo_id?: string;
          valor_customizado?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'roteiro_catalogo_roteiro_id_fkey';
            columns: ['roteiro_id'];
            isOneToOne: false;
            referencedRelation: 'roteiro';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'roteiro_catalogo_catalogo_id_fkey';
            columns: ['catalogo_id'];
            isOneToOne: false;
            referencedRelation: 'catalogo';
            referencedColumns: ['id'];
          },
        ];
      };
      conversa: {
        Row: {
          id: string;
          gestor_id: string;
          cliente_id: string;
          origem_tipo: string | null;
          origem_id: string | null;
          origem_label: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          gestor_id: string;
          cliente_id: string;
          origem_tipo?: string | null;
          origem_id?: string | null;
          origem_label?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          gestor_id?: string;
          cliente_id?: string;
          origem_tipo?: string | null;
          origem_id?: string | null;
          origem_label?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'conversa_gestor_id_fkey';
            columns: ['gestor_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'conversa_cliente_id_fkey';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      mensagem: {
        Row: {
          id: string;
          conversa_id: string;
          remetente_id: string;
          conteudo: string;
          lida_em: string | null;
          notificada_em: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversa_id: string;
          remetente_id: string;
          conteudo: string;
          lida_em?: string | null;
          notificada_em?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          conversa_id?: string;
          remetente_id?: string;
          conteudo?: string;
          lida_em?: string | null;
          notificada_em?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mensagem_conversa_id_fkey';
            columns: ['conversa_id'];
            isOneToOne: false;
            referencedRelation: 'conversa';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'mensagem_remetente_id_fkey';
            columns: ['remetente_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      anuncio_venda: {
        Row: {
          id: string;
          embarcacao_id: string;
          owner_id: string;
          fabricante: string;
          ano_modelo: number;
          ano_fabricacao: number;
          preco: number;
          descricao_venda: string | null;
          status: AnuncioVendaStatus;
          visualizacoes: number;
          created_at: string;
          updated_at: string;
          /** Pipeline de aprovação — colunas de controle (só mudam via transicionar_publicacao). */
          status_alterado_em: string;
          enviado_analise_em: string | null;
          aprovado_em: string | null;
          aprovado_por: string | null;
          primeira_aprovacao_em: string | null;
          revisao: number;
          snapshot_aprovado: Record<string, unknown> | null;
        };
        Insert: {
          id?: string;
          embarcacao_id: string;
          owner_id: string;
          fabricante: string;
          ano_modelo: number;
          ano_fabricacao: number;
          preco: number;
          descricao_venda?: string | null;
          status?: AnuncioVendaStatus;
          visualizacoes?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          embarcacao_id?: string;
          owner_id?: string;
          fabricante?: string;
          ano_modelo?: number;
          ano_fabricacao?: number;
          preco?: number;
          descricao_venda?: string | null;
          status?: AnuncioVendaStatus;
          visualizacoes?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'anuncio_venda_embarcacao_id_fkey';
            columns: ['embarcacao_id'];
            isOneToOne: false;
            referencedRelation: 'embarcacao';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'anuncio_venda_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      publicacao_evento: {
        Row: {
          id: string;
          embarcacao_id: string | null;
          roteiro_id: string | null;
          anuncio_venda_id: string | null;
          owner_id: string;
          tipo: string;
          status_anterior: string | null;
          status_novo: string;
          observacao: string | null;
          observacao_interna: string | null;
          campos_alterados: string[] | null;
          ator_id: string | null;
          ator_papel: 'gestor' | 'admin' | 'sistema';
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'publicacao_evento_ator_id_fkey';
            columns: ['ator_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      anuncio_venda_preco: {
        Row: {
          id: string;
          anuncio_id: string;
          preco: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          anuncio_id: string;
          preco: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          anuncio_id?: string;
          preco?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'anuncio_venda_preco_anuncio_id_fkey';
            columns: ['anuncio_id'];
            isOneToOne: false;
            referencedRelation: 'anuncio_venda';
            referencedColumns: ['id'];
          },
        ];
      };
      anuncio_venda_interacao: {
        Row: {
          id: string;
          anuncio_id: string;
          user_id: string;
          tipo: AnuncioInteracaoTipo;
          created_at: string;
        };
        Insert: {
          id?: string;
          anuncio_id: string;
          user_id: string;
          tipo: AnuncioInteracaoTipo;
          created_at?: string;
        };
        Update: {
          id?: string;
          anuncio_id?: string;
          user_id?: string;
          tipo?: AnuncioInteracaoTipo;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'anuncio_venda_interacao_anuncio_id_fkey';
            columns: ['anuncio_id'];
            isOneToOne: false;
            referencedRelation: 'anuncio_venda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'anuncio_venda_interacao_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      parceiro: {
        Row: {
          id: string;
          nome: string;
          ativo: boolean;
          codigo: string;
          gestor_id: string | null;
          equipe_membro_id: string | null;
          comissao_tipo: ParceiroComissaoTipo;
          comissao_valor: number | null;
          pix_tipo_chave: PixTipoChave | null;
          pix_chave: string | null;
          titular_nome: string | null;
          titular_documento: string | null;
          observacao: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          nome: string;
          ativo?: boolean;
          /** Gerado pelo banco (trigger) — qualquer valor enviado é ignorado. */
          codigo?: string;
          gestor_id?: string | null;
          equipe_membro_id?: string | null;
          comissao_tipo?: ParceiroComissaoTipo;
          comissao_valor?: number | null;
          pix_tipo_chave?: PixTipoChave | null;
          pix_chave?: string | null;
          titular_nome?: string | null;
          titular_documento?: string | null;
          observacao?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          nome?: string;
          ativo?: boolean;
          gestor_id?: string | null;
          equipe_membro_id?: string | null;
          comissao_tipo?: ParceiroComissaoTipo;
          comissao_valor?: number | null;
          pix_tipo_chave?: PixTipoChave | null;
          pix_chave?: string | null;
          titular_nome?: string | null;
          titular_documento?: string | null;
          observacao?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'parceiro_gestor_id_fkey';
            columns: ['gestor_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'parceiro_equipe_membro_id_fkey';
            columns: ['equipe_membro_id'];
            isOneToOne: false;
            referencedRelation: 'equipe_membro';
            referencedColumns: ['id'];
          },
        ];
      };
      cupom: {
        Row: {
          id: string;
          codigo: string;
          descricao: string | null;
          tipo_desconto: CupomTipoDesconto;
          valor: number;
          valor_desconto_maximo: number | null;
          valor_minimo_pedido: number | null;
          data_inicio: string | null;
          data_fim: string | null;
          limite_uso_total: number | null;
          limite_uso_por_cliente: number | null;
          ativo: boolean;
          parceiro_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          codigo: string;
          descricao?: string | null;
          tipo_desconto: CupomTipoDesconto;
          valor: number;
          valor_desconto_maximo?: number | null;
          valor_minimo_pedido?: number | null;
          data_inicio?: string | null;
          data_fim?: string | null;
          limite_uso_total?: number | null;
          limite_uso_por_cliente?: number | null;
          ativo?: boolean;
          parceiro_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          codigo?: string;
          descricao?: string | null;
          tipo_desconto?: CupomTipoDesconto;
          valor?: number;
          valor_desconto_maximo?: number | null;
          valor_minimo_pedido?: number | null;
          data_inicio?: string | null;
          data_fim?: string | null;
          limite_uso_total?: number | null;
          limite_uso_por_cliente?: number | null;
          ativo?: boolean;
          parceiro_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'cupom_parceiro_id_fkey';
            columns: ['parceiro_id'];
            isOneToOne: false;
            referencedRelation: 'parceiro';
            referencedColumns: ['id'];
          },
        ];
      };
      cupom_uso: {
        Row: {
          id: string;
          cupom_id: string;
          reserva_id: string | null;
          cliente_id: string | null;
          valor_desconto: number;
          criado_em: string;
        };
        Insert: {
          id?: string;
          cupom_id: string;
          reserva_id?: string | null;
          cliente_id?: string | null;
          valor_desconto: number;
          criado_em?: string;
        };
        Update: {
          id?: string;
          cupom_id?: string;
          reserva_id?: string | null;
          cliente_id?: string | null;
          valor_desconto?: number;
          criado_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'cupom_uso_cupom_id_fkey';
            columns: ['cupom_id'];
            isOneToOne: false;
            referencedRelation: 'cupom';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'cupom_uso_reserva_id_fkey';
            columns: ['reserva_id'];
            isOneToOne: false;
            referencedRelation: 'reserva';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'cupom_uso_cliente_id_fkey';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      cupom_tentativa: {
        Row: {
          cliente_id: string;
          tentativas: number;
          bloqueado_ate: string | null;
          atualizado_em: string;
        };
        Insert: {
          cliente_id: string;
          tentativas?: number;
          bloqueado_ate?: string | null;
          atualizado_em?: string;
        };
        Update: {
          cliente_id?: string;
          tentativas?: number;
          bloqueado_ate?: string | null;
          atualizado_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'cupom_tentativa_cliente_id_fkey';
            columns: ['cliente_id'];
            isOneToOne: true;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      comissao_parceiro: {
        Row: {
          id: string;
          reserva_id: string;
          pedido_id: string;
          parceiro_id: string;
          regra_tipo: ParceiroComissaoTipo;
          regra_valor: number | null;
          regra_origem: 'reserva' | 'parceiro' | 'padrao' | 'nenhuma';
          comissao_boatzy: number;
          valor: number | null;
          acima_da_comissao: boolean;
          bloqueada_motivo: 'autoindicacao' | null;
          ajustado_por: string | null;
          ajustado_em: string | null;
          ajuste_motivo: string | null;
          /** Cancelamento com reembolso (SPEC §129): reembolso que ajustou a comissão. */
          reembolso_id: string | null;
          /** Parte do Boatzy retida no cancelamento (0–1); `valor` e `comissao_boatzy` já vêm multiplicados. */
          proporcao_retida: number | null;
          valor_integral: number | null;
          comissao_boatzy_integral: number | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          reserva_id: string;
          pedido_id: string;
          parceiro_id: string;
          regra_tipo: ParceiroComissaoTipo;
          regra_valor?: number | null;
          regra_origem: 'reserva' | 'parceiro' | 'padrao' | 'nenhuma';
          comissao_boatzy: number;
          valor?: number | null;
          acima_da_comissao?: boolean;
          bloqueada_motivo?: 'autoindicacao' | null;
        };
        Update: {
          valor?: number | null;
          acima_da_comissao?: boolean;
        };
        Relationships: [];
      };
      parceiro_pagamento: {
        Row: {
          id: string;
          numero: number;
          parceiro_id: string;
          valor_total: number;
          status: 'pago' | 'cancelado';
          metodo: RepasseMetodo;
          pago_em: string;
          pago_por: string | null;
          referencia: string | null;
          observacao: string | null;
          destino_snapshot: {
            parceiro_nome: string;
            parceiro_codigo: string;
            pix_tipo_chave: PixTipoChave | null;
            pix_chave: string | null;
            titular_nome: string | null;
            titular_documento: string | null;
          };
          comprovante_key: string | null;
          comprovante_nome: string | null;
          cancelado_em: string | null;
          cancelado_por: string | null;
          motivo_cancelamento: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          parceiro_id: string;
          valor_total: number;
          metodo: RepasseMetodo;
          pago_em: string;
          destino_snapshot: Json;
        };
        Update: {
          comprovante_key?: string | null;
          comprovante_nome?: string | null;
        };
        Relationships: [];
      };
      parceiro_pagamento_item: {
        Row: {
          id: string;
          pagamento_id: string;
          comissao_id: string;
          valor: number;
          cancelado: boolean;
          criado_em: string;
        };
        Insert: { id?: string; pagamento_id: string; comissao_id: string; valor: number; cancelado?: boolean };
        Update: { cancelado?: boolean };
        Relationships: [];
      };
      parceiro_tentativa: {
        Row: {
          cliente_id: string;
          tentativas: number;
          bloqueado_ate: string | null;
          atualizado_em: string;
        };
        Insert: {
          cliente_id: string;
          tentativas?: number;
          bloqueado_ate?: string | null;
          atualizado_em?: string;
        };
        Update: {
          cliente_id?: string;
          tentativas?: number;
          bloqueado_ate?: string | null;
          atualizado_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'parceiro_tentativa_cliente_id_fkey';
            columns: ['cliente_id'];
            isOneToOne: true;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      documento: {
        Row: {
          id: string;
          owner_id: string;
          escopo: DocumentoEscopo;
          tipo: DocumentoTipo;
          embarcacao_id: string | null;
          equipe_membro_id: string | null;
          titulo: string | null;
          numero: string | null;
          titular: string | null;
          titular_cpf: string | null;
          embarcacao_nome: string | null;
          categoria: string | null;
          data_emissao: string | null;
          data_validade: string | null;
          dados: Json;
          arquivo_key: string | null;
          arquivo_nome: string | null;
          arquivo_tipo: string | null;
          arquivo_tamanho: number | null;
          origem: DocumentoOrigem;
          arquivado_em: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          escopo: DocumentoEscopo;
          tipo: DocumentoTipo;
          embarcacao_id?: string | null;
          equipe_membro_id?: string | null;
          titulo?: string | null;
          numero?: string | null;
          titular?: string | null;
          titular_cpf?: string | null;
          embarcacao_nome?: string | null;
          categoria?: string | null;
          data_emissao?: string | null;
          data_validade?: string | null;
          dados?: Json;
          arquivo_key?: string | null;
          arquivo_nome?: string | null;
          arquivo_tipo?: string | null;
          arquivo_tamanho?: number | null;
          origem?: DocumentoOrigem;
          arquivado_em?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          escopo?: DocumentoEscopo;
          tipo?: DocumentoTipo;
          embarcacao_id?: string | null;
          equipe_membro_id?: string | null;
          titulo?: string | null;
          numero?: string | null;
          titular?: string | null;
          titular_cpf?: string | null;
          embarcacao_nome?: string | null;
          categoria?: string | null;
          data_emissao?: string | null;
          data_validade?: string | null;
          dados?: Json;
          arquivo_key?: string | null;
          arquivo_nome?: string | null;
          arquivo_tipo?: string | null;
          arquivo_tamanho?: number | null;
          origem?: DocumentoOrigem;
          arquivado_em?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'documento_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'documento_embarcacao_id_fkey';
            columns: ['embarcacao_id'];
            isOneToOne: false;
            referencedRelation: 'embarcacao';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'documento_equipe_membro_id_fkey';
            columns: ['equipe_membro_id'];
            isOneToOne: false;
            referencedRelation: 'equipe_membro';
            referencedColumns: ['id'];
          },
        ];
      };
      equipe_membro: {
        Row: {
          id: string;
          owner_id: string;
          user_id: string | null;
          is_gestor: boolean;
          nome_completo: string;
          funcao: EquipeFuncao | null;
          cpf: string | null;
          tipo_documento_estrangeiro: string | null;
          documento_estrangeiro: string | null;
          pais_documento: string | null;
          email: string | null;
          telefone: string | null;
          foto_url: string | null;
          ativo: boolean;
          /** Painel da equipe (SPEC §122): liberado pelo gestor e aceito pela pessoa. */
          acesso_painel: boolean;
          acesso_liberado_em: string | null;
          acesso_aceito_em: string | null;
          acesso_recusado_em: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          user_id?: string | null;
          is_gestor?: boolean;
          nome_completo: string;
          funcao?: EquipeFuncao | null;
          cpf?: string | null;
          tipo_documento_estrangeiro?: string | null;
          documento_estrangeiro?: string | null;
          pais_documento?: string | null;
          email?: string | null;
          telefone?: string | null;
          foto_url?: string | null;
          ativo?: boolean;
          acesso_painel?: boolean;
          acesso_liberado_em?: string | null;
          acesso_aceito_em?: string | null;
          acesso_recusado_em?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          user_id?: string | null;
          is_gestor?: boolean;
          nome_completo?: string;
          funcao?: EquipeFuncao | null;
          cpf?: string | null;
          tipo_documento_estrangeiro?: string | null;
          documento_estrangeiro?: string | null;
          pais_documento?: string | null;
          email?: string | null;
          telefone?: string | null;
          foto_url?: string | null;
          ativo?: boolean;
          acesso_painel?: boolean;
          acesso_liberado_em?: string | null;
          acesso_aceito_em?: string | null;
          acesso_recusado_em?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'equipe_membro_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'equipe_membro_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      equipe_membro_embarcacao: {
        Row: {
          id: string;
          equipe_membro_id: string;
          embarcacao_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          equipe_membro_id: string;
          embarcacao_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          equipe_membro_id?: string;
          embarcacao_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'equipe_membro_embarcacao_equipe_membro_id_fkey';
            columns: ['equipe_membro_id'];
            isOneToOne: false;
            referencedRelation: 'equipe_membro';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'equipe_membro_embarcacao_embarcacao_id_fkey';
            columns: ['embarcacao_id'];
            isOneToOne: false;
            referencedRelation: 'embarcacao';
            referencedColumns: ['id'];
          },
        ];
      };
      reserva_atendente: {
        Row: {
          id: string;
          reserva_id: string;
          equipe_membro_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          reserva_id: string;
          equipe_membro_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          reserva_id?: string;
          equipe_membro_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reserva_atendente_reserva_id_fkey';
            columns: ['reserva_id'];
            isOneToOne: false;
            referencedRelation: 'reserva';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reserva_atendente_equipe_membro_id_fkey';
            columns: ['equipe_membro_id'];
            isOneToOne: false;
            referencedRelation: 'equipe_membro';
            referencedColumns: ['id'];
          },
        ];
      };
      termos_uso_plataforma: {
        Row: {
          id: string;
          identificador: string;
          versao: number;
          titulo: string;
          conteudo: string;
          conteudo_hash: string | null;
          descricao_interna: string | null;
          status: TermoUsoStatus;
          exige_rolagem_completa: boolean;
          exige_confirmacao_digitada: boolean;
          criado_por: string | null;
          publicado_por: string | null;
          publicado_em: string | null;
          arquivado_em: string | null;
          data_cadastro: string;
          data_atualizacao: string;
        };
        Insert: {
          id?: string;
          identificador: string;
          versao?: number; // atribuída por trigger
          titulo: string;
          conteudo: string;
          descricao_interna?: string | null;
          status?: 'rascunho'; // sempre nasce rascunho (trigger)
          exige_rolagem_completa?: boolean;
          exige_confirmacao_digitada?: boolean;
          criado_por?: string | null;
        };
        Update: {
          titulo?: string;
          conteudo?: string;
          descricao_interna?: string | null;
          status?: TermoUsoStatus; // transições validadas por trigger
          exige_rolagem_completa?: boolean;
          exige_confirmacao_digitada?: boolean;
        };
        Relationships: [];
      };
      // Catálogo de formas de pagamento + parcelamento global (migration 20260930b_pagamentos_modelo).
      forma_pagamento: {
        Row: {
          codigo: FormaPagamentoCodigo;
          nome: string;
          codigo_asaas: string;
          gateway: GatewayPagamento;
          ativo: boolean;
          ordem: number;
          parcelas_max: number;
          valor_minimo_parcela: number | null;
          /** Desconto (%) para esta forma — só Pix; 0 = desligado (SPEC §124). */
          desconto_percentual: number;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          codigo: FormaPagamentoCodigo;
          nome: string;
          codigo_asaas: string;
          gateway?: GatewayPagamento;
          ativo?: boolean;
          ordem?: number;
          parcelas_max?: number;
          valor_minimo_parcela?: number | null;
          desconto_percentual?: number;
          criado_em?: string;
          atualizado_em?: string;
        };
        Update: {
          codigo?: FormaPagamentoCodigo;
          nome?: string;
          codigo_asaas?: string;
          gateway?: GatewayPagamento;
          ativo?: boolean;
          ordem?: number;
          parcelas_max?: number;
          valor_minimo_parcela?: number | null;
          desconto_percentual?: number;
          criado_em?: string;
          atualizado_em?: string;
        };
        Relationships: [];
      };
      // Acréscimo (%) por nº de parcelas — juros do cartão pagos pelo cliente (SPEC §109).
      /** Política de cancelamento (admin) — SPEC §125. Regras/textos na versão vigente. */
      politica_cancelamento: {
        Row: {
          id: string;
          codigo: string;
          nome: string;
          nome_en: string | null;
          nome_es: string | null;
          ordem: number;
          ativa: boolean;
          padrao: boolean;
          comprimento_minimo_pes: number | null;
          liberada_em_pico: boolean;
          versao_vigente_id: string | null;
          criado_por: string | null;
          criado_em: string;
          atualizado_por: string | null;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          codigo: string;
          nome: string;
          nome_en?: string | null;
          nome_es?: string | null;
          ordem?: number;
          ativa?: boolean;
          padrao?: boolean;
          comprimento_minimo_pes?: number | null;
          liberada_em_pico?: boolean;
          versao_vigente_id?: string | null;
          criado_por?: string | null;
          atualizado_por?: string | null;
        };
        Update: {
          nome?: string;
          nome_en?: string | null;
          nome_es?: string | null;
          ordem?: number;
          ativa?: boolean;
          padrao?: boolean;
          comprimento_minimo_pes?: number | null;
          liberada_em_pico?: boolean;
          versao_vigente_id?: string | null;
          atualizado_por?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'politica_versao_vigente_fkey';
            columns: ['versao_vigente_id'];
            isOneToOne: false;
            referencedRelation: 'politica_cancelamento_versao';
            referencedColumns: ['id'];
          },
        ];
      };
      /** Versão (imutável) da regra e dos textos de uma política de cancelamento — SPEC §125. */
      politica_cancelamento_versao: {
        Row: {
          id: string;
          politica_id: string;
          numero: number;
          nome: string;
          faixas: Json;
          arrependimento_horas: number;
          arrependimento_antecedencia_horas: number;
          permite_credito: boolean | null;
          descricao_regra: string;
          descricao_usuario: string;
          descricao_usuario_en: string | null;
          descricao_usuario_es: string | null;
          publicada_em: string;
          publicada_por: string | null;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: 'politica_cancelamento_versao_politica_id_fkey';
            columns: ['politica_id'];
            isOneToOne: false;
            referencedRelation: 'politica_cancelamento';
            referencedColumns: ['id'];
          },
        ];
      };
      /** Calendário de pico (admin) — SPEC §125. */
      // Reembolso calculado no cancelamento — SPEC §127.
      // valor_pago = valor_cliente + gestor_mantido + boatzy_mantido
      reembolso: {
        Row: {
          id: string;
          numero: number;
          reserva_id: string;
          pedido_id: string;
          pagamento_id: string | null;
          cliente_id: string;
          gestor_id: string;
          origem: ReembolsoOrigem;
          item: ReembolsoItem;
          regra: ReembolsoRegra;
          percentual: number;
          valor_pago: number;
          valor_itens: number;
          valor_cliente: number;
          gestor_mantido: number;
          boatzy_mantido: number;
          calculo: Json;
          status: ReembolsoStatus;
          solicitado_em: string;
          solicitado_por: string | null;
          concluido_em: string | null;
          concluido_por: string | null;
          metodo: ReembolsoMetodo | null;
          referencia: string | null;
          pagamento_estorno_id: string | null;
          erro: string | null;
          tentativas: number;
          observacao: string | null;
          /** Próxima tentativa/conferência do job (SPEC §128). */
          proxima_tentativa_em: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          reserva_id: string;
          pedido_id: string;
          pagamento_id?: string | null;
          cliente_id: string;
          gestor_id: string;
          origem: ReembolsoOrigem;
          item?: ReembolsoItem;
          regra: ReembolsoRegra;
          percentual: number;
          valor_pago: number;
          valor_itens: number;
          valor_cliente: number;
          gestor_mantido: number;
          boatzy_mantido: number;
          calculo?: Json;
          status?: ReembolsoStatus;
          solicitado_em?: string;
          solicitado_por?: string | null;
          concluido_em?: string | null;
          concluido_por?: string | null;
          metodo?: ReembolsoMetodo | null;
          referencia?: string | null;
          pagamento_estorno_id?: string | null;
          erro?: string | null;
          tentativas?: number;
          observacao?: string | null;
          proxima_tentativa_em?: string | null;
        };
        Update: {
          status?: ReembolsoStatus;
          concluido_em?: string | null;
          concluido_por?: string | null;
          metodo?: ReembolsoMetodo | null;
          referencia?: string | null;
          pagamento_estorno_id?: string | null;
          erro?: string | null;
          tentativas?: number;
          observacao?: string | null;
          proxima_tentativa_em?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'reembolso_reserva_id_fkey';
            columns: ['reserva_id'];
            isOneToOne: false;
            referencedRelation: 'reserva';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reembolso_pedido_id_fkey';
            columns: ['pedido_id'];
            isOneToOne: false;
            referencedRelation: 'pedido';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reembolso_pagamento_id_fkey';
            columns: ['pagamento_id'];
            isOneToOne: false;
            referencedRelation: 'pagamento';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reembolso_cliente_id_fkey';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reembolso_gestor_id_fkey';
            columns: ['gestor_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      experiencia: {
        Row: {
          id: string;
          slug: string;
          slugs_anteriores: string[];
          status: ExperienciaStatus;
          ordem: number;
          mostrar_na_home: boolean;
          regioes_pilar: string[];
          destino: string;
          cidade: string | null;
          uf: string | null;
          latitude: number | null;
          longitude: number | null;
          termos_roteiros: string[];
          imagem_capa: string | null;
          imagem_capa_largura: number | null;
          imagem_capa_altura: number | null;
          imagem_og: string | null;
          imagem_og_largura: number | null;
          imagem_og_altura: number | null;
          textos: Json;
          blocos: Json;
          titulo: string | null;
          publicado_em: string | null;
          criado_em: string;
          atualizado_em: string;
          criado_por: string | null;
          atualizado_por: string | null;
        };
        Insert: {
          id?: string;
          slug: string;
          slugs_anteriores?: string[];
          status?: ExperienciaStatus;
          ordem?: number;
          mostrar_na_home?: boolean;
          regioes_pilar?: string[];
          destino: string;
          cidade?: string | null;
          uf?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          termos_roteiros?: string[];
          imagem_capa?: string | null;
          imagem_capa_largura?: number | null;
          imagem_capa_altura?: number | null;
          imagem_og?: string | null;
          imagem_og_largura?: number | null;
          imagem_og_altura?: number | null;
          textos?: Json;
          blocos?: Json;
          publicado_em?: string | null;
          criado_por?: string | null;
          atualizado_por?: string | null;
        };
        Update: {
          slug?: string;
          slugs_anteriores?: string[];
          status?: ExperienciaStatus;
          ordem?: number;
          mostrar_na_home?: boolean;
          regioes_pilar?: string[];
          destino?: string;
          cidade?: string | null;
          uf?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          termos_roteiros?: string[];
          imagem_capa?: string | null;
          imagem_capa_largura?: number | null;
          imagem_capa_altura?: number | null;
          imagem_og?: string | null;
          imagem_og_largura?: number | null;
          imagem_og_altura?: number | null;
          textos?: Json;
          blocos?: Json;
          publicado_em?: string | null;
          atualizado_por?: string | null;
        };
        Relationships: [];
      };
      periodo_pico: {
        Row: {
          id: string;
          nome: string;
          data_inicio: string;
          data_fim: string;
          ativo: boolean;
          criado_por: string | null;
          criado_em: string;
          atualizado_por: string | null;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          nome: string;
          data_inicio: string;
          data_fim: string;
          ativo?: boolean;
          criado_por?: string | null;
          atualizado_por?: string | null;
        };
        Update: {
          nome?: string;
          data_inicio?: string;
          data_fim?: string;
          ativo?: boolean;
          atualizado_por?: string | null;
        };
        Relationships: [];
      };
      forma_pagamento_juros: {
        Row: {
          parcelas: number;
          acrescimo_percentual: number;
          atualizado_por: string | null;
          atualizado_em: string;
        };
        Insert: {
          parcelas: number;
          acrescimo_percentual?: number;
          atualizado_por?: string | null;
          atualizado_em?: string;
        };
        Update: {
          parcelas?: number;
          acrescimo_percentual?: number;
          atualizado_por?: string | null;
          atualizado_em?: string;
        };
        Relationships: [];
      };
      // Usuário interno ↔ customer do Asaas, por ambiente.
      cliente_asaas: {
        Row: {
          user_id: string;
          ambiente: AsaasAmbienteDb;
          asaas_customer_id: string;
          criado_em: string;
        };
        Insert: {
          user_id: string;
          ambiente: AsaasAmbienteDb;
          asaas_customer_id: string;
          criado_em?: string;
        };
        Update: {
          user_id?: string;
          ambiente?: AsaasAmbienteDb;
          asaas_customer_id?: string;
          criado_em?: string;
        };
        Relationships: [];
      };
      // Pedido: 1 por reserva que exige pagamento (valores congelados na geração).
      pedido: {
        Row: {
          id: string;
          numero: number;
          tipo: PedidoTipo;
          reserva_id: string | null; // só no tipo 'reserva' (avulso: pedido_avulso.reserva_id)
          cliente_id: string;
          gestor_id: string;
          valor_itens: number;
          comissao_percentual: number;
          valor_comissao: number;
          valor_desconto: number;
          valor_total: number;
          status: PedidoStatus;
          expira_em: string | null;
          pago_em: string | null;
          cancelado_em: string | null;
          motivo_cancelamento: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          tipo?: PedidoTipo;
          reserva_id?: string | null;
          cliente_id: string;
          gestor_id: string;
          valor_itens: number;
          comissao_percentual: number;
          valor_comissao: number;
          valor_desconto?: number;
          valor_total: number;
          status?: PedidoStatus;
          expira_em?: string | null;
          pago_em?: string | null;
          cancelado_em?: string | null;
          motivo_cancelamento?: string | null;
          criado_em?: string;
          atualizado_em?: string;
        };
        Update: {
          id?: string;
          tipo?: PedidoTipo;
          reserva_id?: string | null;
          cliente_id?: string;
          gestor_id?: string;
          valor_itens?: number;
          comissao_percentual?: number;
          valor_comissao?: number;
          valor_desconto?: number;
          valor_total?: number;
          status?: PedidoStatus;
          expira_em?: string | null;
          pago_em?: string | null;
          cancelado_em?: string | null;
          motivo_cancelamento?: string | null;
          criado_em?: string;
          atualizado_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pedido_reserva_id_fkey';
            columns: ['reserva_id'];
            isOneToOne: true;
            referencedRelation: 'reserva';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pedido_cliente_id_fkey';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pedido_gestor_id_fkey';
            columns: ['gestor_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      // Cobrança avulsa — configuração 1:1 com o pedido de tipo 'avulso' (SPEC §34.16).
      pedido_avulso: {
        Row: {
          pedido_id: string;
          reserva_id: string;
          titulo: string;
          mensagem_cliente: string | null;
          formas_permitidas: FormaPagamentoCodigo[];
          parcelas_max: number;
          valor_calculado: number;
          valor_ajuste: number;
          motivo_ajuste: string | null;
          criado_por: string | null;
          link_copiado_em: string | null;
          visualizado_em: string | null;
          criado_em: string;
        };
        Insert: {
          pedido_id: string;
          reserva_id: string;
          titulo: string;
          mensagem_cliente?: string | null;
          formas_permitidas: FormaPagamentoCodigo[];
          parcelas_max?: number;
          valor_calculado: number;
          valor_ajuste?: number;
          motivo_ajuste?: string | null;
          criado_por?: string | null;
          link_copiado_em?: string | null;
          visualizado_em?: string | null;
          criado_em?: string;
        };
        Update: {
          link_copiado_em?: string | null;
          visualizado_em?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'pedido_avulso_pedido_id_fkey';
            columns: ['pedido_id'];
            isOneToOne: true;
            referencedRelation: 'pedido';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pedido_avulso_reserva_id_fkey';
            columns: ['reserva_id'];
            isOneToOne: false;
            referencedRelation: 'reserva';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pedido_avulso_criado_por_fkey';
            columns: ['criado_por'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      // Itens discriminados do pedido (snapshot do catálogo ou livres).
      pedido_item: {
        Row: {
          id: string;
          pedido_id: string;
          ordem: number;
          origem: PedidoItemOrigem;
          catalogo_id: string | null;
          tipo: PedidoItemTipo;
          descricao: string;
          quantidade: number;
          valor_unitario: number;
          valor_total: number;
          criado_em: string;
        };
        Insert: {
          id?: string;
          pedido_id: string;
          ordem?: number;
          origem: PedidoItemOrigem;
          catalogo_id?: string | null;
          tipo: PedidoItemTipo;
          descricao: string;
          quantidade?: number;
          valor_unitario: number;
          valor_total: number;
          criado_em?: string;
        };
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: 'pedido_item_pedido_id_fkey';
            columns: ['pedido_id'];
            isOneToOne: false;
            referencedRelation: 'pedido';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pedido_item_catalogo_id_fkey';
            columns: ['catalogo_id'];
            isOneToOne: false;
            referencedRelation: 'catalogo';
            referencedColumns: ['id'];
          },
        ];
      };
      // Linha do tempo de negócio do pedido — append-only (SPEC §34.16).
      // Linha do tempo de comunicações da reserva (SPEC §96) — histórico, sem DELETE.
      reserva_comunicacao: {
        Row: {
          id: string;
          reserva_id: string;
          tipo: string;
          papel: ComunicacaoPapel;
          canal: ComunicacaoCanal;
          status: ComunicacaoStatus;
          destino: string | null;
          assunto: string | null;
          resumo: string | null;
          erro: string | null;
          provedor_id: string | null;
          tentativas: number;
          chave: string | null;
          notificacao_id: string | null;
          agendado_para: string | null;
          enviado_em: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          reserva_id: string;
          tipo: string;
          papel: ComunicacaoPapel;
          canal: ComunicacaoCanal;
          status?: ComunicacaoStatus;
          destino?: string | null;
          assunto?: string | null;
          resumo?: string | null;
          erro?: string | null;
          provedor_id?: string | null;
          tentativas?: number;
          chave?: string | null;
          notificacao_id?: string | null;
          agendado_para?: string | null;
          enviado_em?: string | null;
          criado_em?: string;
        };
        Update: {
          status?: ComunicacaoStatus;
          destino?: string | null;
          assunto?: string | null;
          resumo?: string | null;
          erro?: string | null;
          provedor_id?: string | null;
          tentativas?: number;
          agendado_para?: string | null;
          enviado_em?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'reserva_comunicacao_reserva_id_fkey';
            columns: ['reserva_id'];
            isOneToOne: false;
            referencedRelation: 'reserva';
            referencedColumns: ['id'];
          },
        ];
      };
      // Códigos de verificação do celular por WhatsApp (SPEC §110) — só o servidor acessa.
      verificacao_whatsapp: {
        Row: {
          id: string;
          user_id: string;
          telefone: string;
          codigo_hash: string;
          expira_em: string;
          tentativas: number;
          status: VerificacaoWhatsappStatus;
          erro: string | null;
          ticket_id: string | null;
          verificado_em: string | null;
          criado_em: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          telefone: string;
          codigo_hash: string;
          expira_em: string;
          tentativas?: number;
          status?: VerificacaoWhatsappStatus;
          erro?: string | null;
          ticket_id?: string | null;
          verificado_em?: string | null;
          criado_em?: string;
        };
        Update: {
          codigo_hash?: string;
          expira_em?: string;
          tentativas?: number;
          status?: VerificacaoWhatsappStatus;
          erro?: string | null;
          ticket_id?: string | null;
          verificado_em?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'verificacao_whatsapp_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      pedido_evento: {
        Row: {
          id: string;
          pedido_id: string;
          evento: string;
          ator_id: string | null;
          ator_papel: PedidoEventoAtor;
          dados: Json | null;
          criado_em: string;
        };
        Insert: {
          id?: string;
          pedido_id: string;
          evento: string;
          ator_id?: string | null;
          ator_papel?: PedidoEventoAtor;
          dados?: Json | null;
          criado_em?: string;
        };
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: 'pedido_evento_pedido_id_fkey';
            columns: ['pedido_id'];
            isOneToOne: false;
            referencedRelation: 'pedido';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pedido_evento_ator_id_fkey';
            columns: ['ator_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      // Descontos do pedido — cupom aponta para `cupom` (uso segue em `cupom_uso`).
      pedido_desconto: {
        Row: {
          id: string;
          pedido_id: string;
          tipo: PedidoDescontoTipo;
          cupom_id: string | null;
          cupom_codigo: string | null;
          descricao: string | null;
          percentual: number | null;
          valor: number;
          criado_por: string | null;
          criado_em: string;
        };
        Insert: {
          id?: string;
          pedido_id: string;
          tipo: PedidoDescontoTipo;
          cupom_id?: string | null;
          cupom_codigo?: string | null;
          descricao?: string | null;
          percentual?: number | null;
          valor: number;
          criado_por?: string | null;
          criado_em?: string;
        };
        Update: {
          id?: string;
          pedido_id?: string;
          tipo?: PedidoDescontoTipo;
          cupom_id?: string | null;
          cupom_codigo?: string | null;
          descricao?: string | null;
          percentual?: number | null;
          valor?: number;
          criado_por?: string | null;
          criado_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pedido_desconto_pedido_id_fkey';
            columns: ['pedido_id'];
            isOneToOne: false;
            referencedRelation: 'pedido';
            referencedColumns: ['id'];
          },
        ];
      };
      // Cada tentativa de pagamento do pedido = 1 cobrança no Asaas (`id` = externalReference).
      pagamento: {
        Row: {
          id: string;
          pedido_id: string;
          forma_pagamento: FormaPagamentoCodigo;
          ambiente: AsaasAmbienteDb;
          numero_parcelas: number;
          asaas_payment_id: string | null;
          asaas_parcelamento_id: string | null;
          asaas_customer_id: string | null;
          status_asaas: string | null;
          valor: number;
          valor_liquido: number | null;
          valor_tarifa: number | null;
          status: PagamentoStatus;
          vencimento: string | null;
          fatura_url: string | null;
          numero_fatura: string | null;
          comprovante_url: string | null;
          pix_qrcode_payload: string | null;
          pix_qrcode_expira_em: string | null;
          pix_transacao_id: string | null;
          confirmado_em: string | null;
          recebido_em: string | null;
          credito_previsto_em: string | null;
          gateway: GatewayPagamento;
          gateway_pedido_id: string | null;
          gateway_cobranca_id: string | null;
          gateway_customer_id: string | null;
          status_gateway: string | null;
          valor_juros: number;
          /** Desconto Pix congelado na tentativa (valor = total − desconto Pix + juros) — SPEC §124. */
          valor_desconto_pix: number;
          desconto_pix_percentual: number;
          ultimo_payload: Json | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          pedido_id: string;
          forma_pagamento: FormaPagamentoCodigo;
          ambiente: AsaasAmbienteDb;
          numero_parcelas?: number;
          asaas_payment_id?: string | null;
          asaas_parcelamento_id?: string | null;
          asaas_customer_id?: string | null;
          status_asaas?: string | null;
          valor: number;
          valor_liquido?: number | null;
          status?: PagamentoStatus;
          vencimento?: string | null;
          fatura_url?: string | null;
          numero_fatura?: string | null;
          comprovante_url?: string | null;
          pix_qrcode_payload?: string | null;
          pix_qrcode_expira_em?: string | null;
          pix_transacao_id?: string | null;
          confirmado_em?: string | null;
          recebido_em?: string | null;
          credito_previsto_em?: string | null;
          gateway?: GatewayPagamento;
          gateway_pedido_id?: string | null;
          gateway_cobranca_id?: string | null;
          gateway_customer_id?: string | null;
          status_gateway?: string | null;
          valor_juros?: number;
          valor_desconto_pix?: number;
          desconto_pix_percentual?: number;
          ultimo_payload?: Json | null;
          criado_em?: string;
          atualizado_em?: string;
        };
        Update: {
          id?: string;
          pedido_id?: string;
          forma_pagamento?: FormaPagamentoCodigo;
          ambiente?: AsaasAmbienteDb;
          numero_parcelas?: number;
          asaas_payment_id?: string | null;
          asaas_parcelamento_id?: string | null;
          asaas_customer_id?: string | null;
          status_asaas?: string | null;
          valor?: number;
          valor_liquido?: number | null;
          status?: PagamentoStatus;
          vencimento?: string | null;
          fatura_url?: string | null;
          numero_fatura?: string | null;
          comprovante_url?: string | null;
          pix_qrcode_payload?: string | null;
          pix_qrcode_expira_em?: string | null;
          pix_transacao_id?: string | null;
          confirmado_em?: string | null;
          recebido_em?: string | null;
          credito_previsto_em?: string | null;
          gateway?: GatewayPagamento;
          gateway_pedido_id?: string | null;
          gateway_cobranca_id?: string | null;
          gateway_customer_id?: string | null;
          status_gateway?: string | null;
          valor_juros?: number;
          valor_desconto_pix?: number;
          desconto_pix_percentual?: number;
          ultimo_payload?: Json | null;
          criado_em?: string;
          atualizado_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pagamento_pedido_id_fkey';
            columns: ['pedido_id'];
            isOneToOne: false;
            referencedRelation: 'pedido';
            referencedColumns: ['id'];
          },
        ];
      };
      // Só bandeira + 4 últimos dígitos — nunca número completo, CVV ou validade.
      pagamento_cartao: {
        Row: {
          pagamento_id: string;
          bandeira: string;
          ultimos_digitos: string;
          nome_portador: string | null;
          adquirente: string | null;
          adquirente_nsu: string | null;
          adquirente_tid: string | null;
          codigo_autorizacao: string | null;
          codigo_retorno: string | null;
          mensagem_retorno: string | null;
          criado_em: string;
        };
        Insert: {
          pagamento_id: string;
          bandeira: string;
          ultimos_digitos: string;
          nome_portador?: string | null;
          adquirente?: string | null;
          adquirente_nsu?: string | null;
          adquirente_tid?: string | null;
          codigo_autorizacao?: string | null;
          codigo_retorno?: string | null;
          mensagem_retorno?: string | null;
          criado_em?: string;
        };
        Update: {
          pagamento_id?: string;
          bandeira?: string;
          ultimos_digitos?: string;
          nome_portador?: string | null;
          adquirente?: string | null;
          adquirente_nsu?: string | null;
          adquirente_tid?: string | null;
          codigo_autorizacao?: string | null;
          codigo_retorno?: string | null;
          mensagem_retorno?: string | null;
          criado_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pagamento_cartao_pagamento_id_fkey';
            columns: ['pagamento_id'];
            isOneToOne: true;
            referencedRelation: 'pagamento';
            referencedColumns: ['id'];
          },
        ];
      };
      // Em nome de quem a tentativa de pagamento foi emitida (comprovante / nota) — SPEC §97.
      pagamento_tomador: {
        Row: {
          pagamento_id: string;
          tipo: PagamentoTomadorTipo;
          nome: string;
          documento: string;
          nome_fantasia: string | null;
          email: string | null;
          telefone: string | null;
          cep: string | null;
          logradouro: string | null;
          numero: string | null;
          complemento: string | null;
          bairro: string | null;
          cidade: string | null;
          uf: string | null;
          pais: string | null;
          criado_em: string;
        };
        Insert: {
          pagamento_id: string;
          tipo: PagamentoTomadorTipo;
          nome: string;
          documento: string;
          nome_fantasia?: string | null;
          email?: string | null;
          telefone?: string | null;
          cep?: string | null;
          logradouro?: string | null;
          numero?: string | null;
          complemento?: string | null;
          bairro?: string | null;
          cidade?: string | null;
          uf?: string | null;
          pais?: string | null;
          criado_em?: string;
        };
        Update: {
          pagamento_id?: string;
          tipo?: PagamentoTomadorTipo;
          nome?: string;
          documento?: string;
          nome_fantasia?: string | null;
          email?: string | null;
          telefone?: string | null;
          cep?: string | null;
          logradouro?: string | null;
          numero?: string | null;
          complemento?: string | null;
          bairro?: string | null;
          cidade?: string | null;
          uf?: string | null;
          pais?: string | null;
          criado_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pagamento_tomador_pagamento_id_fkey';
            columns: ['pagamento_id'];
            isOneToOne: true;
            referencedRelation: 'pagamento';
            referencedColumns: ['id'];
          },
        ];
      };
      // Parcelas do cartão (só quando numero_parcelas > 1).
      pagamento_parcela: {
        Row: {
          id: string;
          pagamento_id: string;
          numero: number;
          total: number;
          valor: number;
          valor_liquido: number | null;
          gateway_recebivel_id: string | null;
          asaas_payment_id: string | null;
          status: PagamentoParcelaStatus;
          status_asaas: string | null;
          vencimento: string | null;
          credito_previsto_em: string | null;
          recebido_em: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          pagamento_id: string;
          numero: number;
          total: number;
          valor: number;
          valor_liquido?: number | null;
          gateway_recebivel_id?: string | null;
          asaas_payment_id?: string | null;
          status?: PagamentoParcelaStatus;
          status_asaas?: string | null;
          vencimento?: string | null;
          credito_previsto_em?: string | null;
          recebido_em?: string | null;
          criado_em?: string;
          atualizado_em?: string;
        };
        Update: {
          id?: string;
          pagamento_id?: string;
          numero?: number;
          total?: number;
          valor?: number;
          valor_liquido?: number | null;
          gateway_recebivel_id?: string | null;
          asaas_payment_id?: string | null;
          status?: PagamentoParcelaStatus;
          status_asaas?: string | null;
          vencimento?: string | null;
          credito_previsto_em?: string | null;
          recebido_em?: string | null;
          criado_em?: string;
          atualizado_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pagamento_parcela_pagamento_id_fkey';
            columns: ['pagamento_id'];
            isOneToOne: false;
            referencedRelation: 'pagamento';
            referencedColumns: ['id'];
          },
        ];
      };
      // Histórico de movimentos do pagamento vindos do gateway.
      pagamento_transacao: {
        Row: {
          id: string;
          pagamento_id: string;
          parcela_id: string | null;
          tipo: string;
          status_asaas: string | null;
          valor: number | null;
          ocorrido_em: string;
          asaas_evento_id: string | null;
          gateway: GatewayPagamento;
          status_gateway: string | null;
          gateway_evento_id: string | null;
          payload: Json | null;
          criado_em: string;
        };
        Insert: {
          id?: string;
          pagamento_id: string;
          parcela_id?: string | null;
          tipo: string;
          status_asaas?: string | null;
          valor?: number | null;
          ocorrido_em?: string;
          asaas_evento_id?: string | null;
          gateway?: GatewayPagamento;
          status_gateway?: string | null;
          gateway_evento_id?: string | null;
          payload?: Json | null;
          criado_em?: string;
        };
        Update: {
          id?: string;
          pagamento_id?: string;
          parcela_id?: string | null;
          tipo?: string;
          status_asaas?: string | null;
          valor?: number | null;
          ocorrido_em?: string;
          asaas_evento_id?: string | null;
          gateway?: GatewayPagamento;
          status_gateway?: string | null;
          gateway_evento_id?: string | null;
          payload?: Json | null;
          criado_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pagamento_transacao_pagamento_id_fkey';
            columns: ['pagamento_id'];
            isOneToOne: false;
            referencedRelation: 'pagamento';
            referencedColumns: ['id'];
          },
        ];
      };
      // Estornos totais/parciais.
      pagamento_estorno: {
        Row: {
          id: string;
          pagamento_id: string;
          parcela_id: string | null;
          valor: number;
          motivo: string;
          origem: PagamentoEstornoOrigem;
          status: PagamentoEstornoStatus;
          solicitado_por: string | null;
          comprovante_url: string | null;
          payload: Json | null;
          solicitado_em: string;
          concluido_em: string | null;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          pagamento_id: string;
          parcela_id?: string | null;
          valor: number;
          motivo: string;
          origem: PagamentoEstornoOrigem;
          status?: PagamentoEstornoStatus;
          solicitado_por?: string | null;
          comprovante_url?: string | null;
          payload?: Json | null;
          solicitado_em?: string;
          concluido_em?: string | null;
          atualizado_em?: string;
        };
        Update: {
          id?: string;
          pagamento_id?: string;
          parcela_id?: string | null;
          valor?: number;
          motivo?: string;
          origem?: PagamentoEstornoOrigem;
          status?: PagamentoEstornoStatus;
          solicitado_por?: string | null;
          comprovante_url?: string | null;
          payload?: Json | null;
          solicitado_em?: string;
          concluido_em?: string | null;
          atualizado_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pagamento_estorno_pagamento_id_fkey';
            columns: ['pagamento_id'];
            isOneToOne: false;
            referencedRelation: 'pagamento';
            referencedColumns: ['id'];
          },
        ];
      };
      // Parâmetros do financeiro (singleton).
      financeiro_config: {
        Row: {
          id: string;
          singleton: boolean;
          horas_prazo_pagamento: number;
          horas_repasse_apos_passeio: number;
          repasse_automatico: boolean;
          exigir_pagamento: boolean;
          avulso_prazo_padrao_horas: number;
          avulso_prazo_max_dias: number;
          avulso_dias_apos_passeio: number;
          avulso_cobrar_comissao: boolean;
          parceiro_comissao_padrao_tipo: ParceiroComissaoTipo;
          parceiro_comissao_padrao_valor: number | null;
          /** Cancelamento de reserva paga pelo site — SPEC §127. */
          cancelamento_reembolso_modo: CancelamentoReembolsoModo;
          atualizado_por: string | null;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          singleton?: boolean;
          horas_prazo_pagamento?: number;
          horas_repasse_apos_passeio?: number;
          repasse_automatico?: boolean;
          exigir_pagamento?: boolean;
          avulso_prazo_padrao_horas?: number;
          avulso_prazo_max_dias?: number;
          avulso_dias_apos_passeio?: number;
          avulso_cobrar_comissao?: boolean;
          parceiro_comissao_padrao_tipo?: ParceiroComissaoTipo;
          parceiro_comissao_padrao_valor?: number | null;
          cancelamento_reembolso_modo?: CancelamentoReembolsoModo;
          atualizado_por?: string | null;
          atualizado_em?: string;
        };
        Update: {
          id?: string;
          singleton?: boolean;
          horas_prazo_pagamento?: number;
          horas_repasse_apos_passeio?: number;
          repasse_automatico?: boolean;
          exigir_pagamento?: boolean;
          avulso_prazo_padrao_horas?: number;
          avulso_prazo_max_dias?: number;
          avulso_dias_apos_passeio?: number;
          avulso_cobrar_comissao?: boolean;
          parceiro_comissao_padrao_tipo?: ParceiroComissaoTipo;
          parceiro_comissao_padrao_valor?: number | null;
          cancelamento_reembolso_modo?: CancelamentoReembolsoModo;
          atualizado_por?: string | null;
          atualizado_em?: string;
        };
        Relationships: [];
      };
      // Append-only: UPDATE/DELETE recusados por trigger.
      financeiro_auditoria: {
        Row: {
          id: string;
          admin_id: string | null;
          acao: string;
          entidade: string;
          entidade_id: string | null;
          antes: Json | null;
          depois: Json | null;
          motivo: string | null;
          criado_em: string;
        };
        Insert: {
          id?: string;
          admin_id?: string | null;
          acao: string;
          entidade: string;
          entidade_id?: string | null;
          antes?: Json | null;
          depois?: Json | null;
          motivo?: string | null;
          criado_em?: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      // Onde o gestor recebe os repasses (migration 20261104_repasses). Troca = nova linha; histórico preservado.
      gestor_recebimento: {
        Row: {
          id: string;
          owner_id: string;
          tipo: RecebimentoTipo;
          pix_tipo_chave: PixTipoChave | null;
          pix_chave: string | null;
          banco_codigo: string | null;
          banco_nome: string | null;
          agencia: string | null;
          conta: string | null;
          conta_digito: string | null;
          tipo_conta: TipoConta | null;
          titular_nome: string;
          titular_documento: string;
          ativo: boolean;
          criado_em: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          tipo: RecebimentoTipo;
          pix_tipo_chave?: PixTipoChave | null;
          pix_chave?: string | null;
          banco_codigo?: string | null;
          banco_nome?: string | null;
          agencia?: string | null;
          conta?: string | null;
          conta_digito?: string | null;
          tipo_conta?: TipoConta | null;
          titular_nome: string;
          titular_documento: string;
          ativo?: boolean;
          criado_em?: string;
        };
        Update: Partial<Database['public']['Tables']['gestor_recebimento']['Insert']>;
        Relationships: [];
      };
      // Lote de repasse: 1 pagamento (Pix/TED) ao gestor cobrindo N pedidos.
      repasse: {
        Row: {
          id: string;
          numero: number;
          gestor_id: string;
          valor_total: number;
          status: RepasseStatus;
          metodo: RepasseMetodo;
          pago_em: string;
          pago_por: string | null;
          referencia: string | null;
          observacao: string | null;
          destino_snapshot: DestinoRepasse;
          comprovante_key: string | null;
          comprovante_nome: string | null;
          cancelado_em: string | null;
          cancelado_por: string | null;
          motivo_cancelamento: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        // Criado só por `registrar_repasse()`; depois só o comprovante muda direto.
        Insert: Record<string, never>;
        Update: { comprovante_key?: string | null; comprovante_nome?: string | null; observacao?: string | null };
        Relationships: [];
      };
      repasse_item: {
        Row: {
          id: string;
          repasse_id: string;
          pedido_id: string;
          valor: number;
          cancelado: boolean;
          criado_em: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      conta_contabil: {
        Row: {
          codigo: string;
          nome: string;
          grupo: ContaGrupo;
          codigo_contabilidade: string | null;
        };
        Insert: { codigo: string; nome: string; grupo: ContaGrupo; codigo_contabilidade?: string | null };
        Update: { nome?: string; codigo_contabilidade?: string | null };
        Relationships: [];
      };
      // Append-only (partidas dobradas): correção = lote inverso.
      lancamento_lote: {
        Row: {
          id: string;
          origem_ref: string;
          tipo: LancamentoTipo;
          descricao: string | null;
          pedido_id: string | null;
          pagamento_id: string | null;
          repasse_id: string | null;
          gestor_id: string | null;
          data_competencia: string;
          data_caixa: string;
          estorno_de: string | null;
          criado_por: string | null;
          criado_em: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      lancamento_financeiro: {
        Row: {
          id: string;
          lote_id: string;
          conta_codigo: string;
          natureza: 'D' | 'C';
          valor: number;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      // Fila/idempotência dos webhooks do Asaas (migration 20260930_asaas_webhook_evento).
      asaas_webhook_evento: {
        Row: {
          id: string;
          evento: string;
          recurso_tipo: string | null;
          recurso_id: string | null;
          payload: Json;
          criado_asaas_em: string | null;
          recebido_em: string;
          status: AsaasWebhookEventoStatus;
          tentativas: number;
          erro: string | null;
          processado_em: string | null;
          atualizado_em: string;
        };
        Insert: {
          id: string;
          evento: string;
          recurso_tipo?: string | null;
          recurso_id?: string | null;
          payload: Json;
          criado_asaas_em?: string | null;
          recebido_em?: string;
          status?: AsaasWebhookEventoStatus;
          tentativas?: number;
          erro?: string | null;
          processado_em?: string | null;
          atualizado_em?: string;
        };
        Update: {
          id?: string;
          evento?: string;
          recurso_tipo?: string | null;
          recurso_id?: string | null;
          payload?: Json;
          criado_asaas_em?: string | null;
          recebido_em?: string;
          status?: AsaasWebhookEventoStatus;
          tentativas?: number;
          erro?: string | null;
          processado_em?: string | null;
          atualizado_em?: string;
        };
        Relationships: [];
      };
      // Fila de webhooks da Pagar.me (cartão) — SPEC §109.
      pagarme_webhook_evento: {
        Row: {
          id: string;
          evento: string;
          recurso_tipo: string | null;
          recurso_id: string | null;
          payload: Json;
          criado_gateway_em: string | null;
          recebido_em: string;
          status: AsaasWebhookEventoStatus;
          tentativas: number;
          erro: string | null;
          processado_em: string | null;
          atualizado_em: string;
        };
        Insert: {
          id: string;
          evento: string;
          recurso_tipo?: string | null;
          recurso_id?: string | null;
          payload: Json;
          criado_gateway_em?: string | null;
          recebido_em?: string;
          status?: AsaasWebhookEventoStatus;
          tentativas?: number;
          erro?: string | null;
          processado_em?: string | null;
          atualizado_em?: string;
        };
        Update: {
          id?: string;
          evento?: string;
          recurso_tipo?: string | null;
          recurso_id?: string | null;
          payload?: Json;
          criado_gateway_em?: string | null;
          recebido_em?: string;
          status?: AsaasWebhookEventoStatus;
          tentativas?: number;
          erro?: string | null;
          processado_em?: string | null;
          atualizado_em?: string;
        };
        Relationships: [];
      };
      // Append-only: UPDATE/DELETE recusados por trigger. Campos de snapshot,
      // aceito_em, sequencia e hashes são preenchidos pelo banco (fora do Insert).
      termos_uso_aceite: {
        Row: {
          id: string;
          sequencia: number;
          termo_id: string;
          termo_identificador: string;
          termo_versao: number;
          termo_conteudo_hash: string;
          user_id: string;
          usuario_nome: string | null;
          usuario_email: string | null;
          usuario_cpf_cnpj: string | null;
          contexto_tipo: string;
          contexto_id: string | null;
          aceito_em: string;
          ip: string | null;
          ip_cadeia: string | null;
          user_agent: string | null;
          sessao_id: string | null;
          origem_url: string | null;
          dispositivo_tipo: DispositivoTipo | null;
          sistema_operacional: string | null;
          navegador: string | null;
          geo_ip_cidade: string | null;
          geo_ip_regiao: string | null;
          geo_ip_pais: string | null;
          geo_ip_latitude: number | null;
          geo_ip_longitude: number | null;
          tela_resolucao: string | null;
          idioma: string | null;
          fuso_horario: string | null;
          cliente_data_hora: string | null;
          geo_gps_status: GeoGpsStatus;
          geo_gps_latitude: number | null;
          geo_gps_longitude: number | null;
          geo_gps_precisao_m: number | null;
          confirmacao_tipo: ConfirmacaoTipo | null;
          confirmacao_valor: string | null;
          confirmacao_confere: boolean | null;
          termo_aberto_em: string | null;
          tempo_leitura_seg: number | null;
          rolou_ate_fim: boolean | null;
          hash_formato: number;
          hash_anterior: string | null;
          evidencia_hash: string;
        };
        Insert: {
          termo_id: string;
          user_id: string;
          contexto_tipo: string;
          contexto_id?: string | null;
          ip?: string | null;
          ip_cadeia?: string | null;
          user_agent?: string | null;
          sessao_id?: string | null;
          origem_url?: string | null;
          dispositivo_tipo?: DispositivoTipo | null;
          sistema_operacional?: string | null;
          navegador?: string | null;
          geo_ip_cidade?: string | null;
          geo_ip_regiao?: string | null;
          geo_ip_pais?: string | null;
          geo_ip_latitude?: number | null;
          geo_ip_longitude?: number | null;
          tela_resolucao?: string | null;
          idioma?: string | null;
          fuso_horario?: string | null;
          cliente_data_hora?: string | null;
          geo_gps_status?: GeoGpsStatus;
          geo_gps_latitude?: number | null;
          geo_gps_longitude?: number | null;
          geo_gps_precisao_m?: number | null;
          confirmacao_tipo?: ConfirmacaoTipo | null;
          confirmacao_valor?: string | null;
          confirmacao_confere?: boolean | null;
          termo_aberto_em?: string | null;
          tempo_leitura_seg?: number | null;
          rolou_ate_fim?: boolean | null;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
    };
    Views: {
      // Situação de cada comissão de parceiro (migration 20261209_comissao_parceiro). Só service_role.
      comissao_parceiro_situacao: {
        Row: {
          comissao_id: string;
          reserva_id: string;
          pedido_id: string;
          parceiro_id: string;
          parceiro_nome: string;
          parceiro_codigo: string;
          pedido_numero: number;
          item_nome: string;
          cliente_id: string;
          fim_passeio: string | null;
          liberado_em: string | null;
          liquidado: boolean | null;
          regra_tipo: ParceiroComissaoTipo;
          regra_valor: number | null;
          regra_origem: 'reserva' | 'parceiro' | 'padrao' | 'nenhuma';
          comissao_boatzy: number;
          valor: number | null;
          acima_da_comissao: boolean;
          bloqueada_motivo: 'autoindicacao' | null;
          ajuste_motivo: string | null;
          criado_em: string;
          pagamento_id: string | null;
          situacao: SituacaoComissao;
          /** Cancelamento com reembolso (SPEC §129). */
          reembolso_id: string | null;
          proporcao_retida: number | null;
          valor_integral: number | null;
        };
        Relationships: [];
      };
      // Fonte única da regra de elegibilidade ao repasse (migrations 20261104_repasses e 20261221). Só service_role.
      pedido_repasse_situacao: {
        Row: {
          pedido_id: string;
          numero: number;
          tipo: 'reserva' | 'avulso';
          gestor_id: string;
          cliente_id: string;
          pedido_status: PedidoStatus;
          pago_em: string | null;
          valor_itens: number;
          valor_comissao: number;
          valor_desconto: number;
          valor_total: number;
          reserva_id: string | null;
          reserva_status: ReservaStatus | null;
          data_reserva: string | null;
          fim_passeio: string | null;
          pagamento_id: string;
          pagamento_status: PagamentoStatus;
          forma_pagamento: string;
          recebido_em: string | null;
          credito_previsto_em: string | null;
          pagamento_valor: number;
          valor_liquido: number | null;
          valor_tarifa: number | null;
          liquidado: boolean;
          repasse_id: string | null;
          repasse_numero: number | null;
          repasse_pago_em: string | null;
          /** Valor dos itens; no cancelamento com reembolso, a parte do gestor (`gestor_mantido`). */
          valor_repassar: number;
          /** Quando o repasse fica liberado (fim do passeio + prazo, horário de Brasília). */
          liberado_em: string | null;
          situacao: SituacaoRepasse;
          /** Reembolso de cancelamento vigente do pedido (SPEC §129). */
          reembolso_id: string | null;
          reembolso_status: ReembolsoStatus | null;
          reembolso_valor_cliente: number | null;
          gestor_mantido: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      /** Reservas que o usuário vê como membro de equipe (SPEC §122) — só service role. */
      equipe_reservas_visiveis: {
        Args: { p_user: string; p_reserva?: string | null };
        Returns: { reserva_id: string; owner_id: string; equipe_membro_id: string; escalado: boolean }[];
      };
      /** O usuário logado tem vínculo de equipe com acesso liberado? (SPEC §122) */
      sou_membro_equipe: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      /** Lança o recebimento do pagamento no ledger; NULL enquanto não liquidado (SPEC §101). */
      lancar_recebimento_pagamento: {
        Args: { p_pagamento: string };
        Returns: string | null;
      };
      /** Registra o repasse (lote) de forma atômica: repasse + itens + lançamento (SPEC §101). */
      registrar_repasse: {
        Args: {
          p_repasse_id: string;
          p_gestor: string;
          p_pedidos: string[];
          p_metodo: RepasseMetodo;
          p_pago_em: string;
          p_referencia: string | null;
          p_observacao: string | null;
          p_admin: string;
          p_comprovante_key: string | null;
          p_comprovante_nome: string | null;
        };
        Returns: { id: string; numero: number; valor_total: number; pedidos: number };
      };
      /** Cancela o repasse, libera os pedidos e lança o inverso (SPEC §101). */
      cancelar_repasse: {
        Args: { p_repasse: string; p_admin: string; p_motivo: string };
        Returns: { id: string; numero: number };
      };
      /** Demonstrativo por gestor no período: bruto, tarifa, desconto, comissão, devido, repassado e reembolsado (SPEC §101, §129). */
      demonstrativo_gestores: {
        Args: { p_de: string; p_ate: string; p_base?: 'competencia' | 'caixa' };
        Returns: {
          gestor_id: string;
          pedidos: number;
          bruto: number;
          tarifa: number;
          desconto: number;
          comissao: number;
          devido: number;
          repassado: number;
          /** Devolvido aos clientes em reembolsos de cancelamento (SPEC §129). */
          reembolsado: number;
        }[];
      };
      /** Gestor informa/troca onde recebe: desativa o destino atual (histórico) e grava o novo (SPEC §101). */
      salvar_gestor_recebimento: {
        Args: { p_owner: string; p_dados: Json };
        Returns: { id: string; anterior_id: string | null };
      };
      /** Balancete por período e base (competência ou caixa) (SPEC §101). */
      balancete: {
        Args: { p_de: string; p_ate: string; p_base?: 'competencia' | 'caixa' };
        Returns: {
          conta_codigo: string;
          conta_nome: string;
          grupo: ContaGrupo;
          codigo_contabilidade: string | null;
          debitos: number;
          creditos: number;
          saldo: number;
        }[];
      };
      /** Documentação no admin — contadores por situação numa passada (SPEC §95.9). */
      contar_documentacao_embarcacoes: {
        Args: { p_status?: string | null };
        Returns: { vencida: number; nao_enviada: number; em_dia: number; vencendo: number }[];
      };
      /** Decisão do admin sobre o pedido de gestor; aprovar concede o papel (SPEC §62). */
      decidir_solicitacao_gestor: {
        Args: {
          p_id: string;
          p_aprovar: boolean;
          p_admin_id: string;
          p_observacao?: string | null;
          p_observacao_interna?: string | null;
        };
        Returns: string;
      };
      /** Perfil do operador — o gestor salva o rascunho e, se quiser, envia para análise (SPEC §100). */
      salvar_operador_perfil: {
        Args: {
          p_owner: string;
          p_nome: string | null;
          p_headline: string | null;
          p_bio: string | null;
          p_foto_url: string | null;
          p_consentimento: boolean;
          p_enviar: boolean;
          p_versao?: string | null;
        };
        Returns: { status: OperadorPerfilStatus; enviado: boolean; foto_antiga: string | null; atualizado_em: string };
      };
      /** Perfil do operador — decisão do admin: aprovar publica o rascunho (SPEC §100). */
      decidir_operador_perfil: {
        Args: {
          p_owner: string;
          p_decisao: 'aprovar' | 'devolver' | 'retirar' | 'restaurar';
          p_admin_id: string;
          p_observacao?: string | null;
          p_observacao_interna?: string | null;
          p_versao?: string | null;
        };
        Returns: { status: OperadorPerfilStatus; revisao: number; foto_antiga: string | null };
      };
      /** Média das avaliações aprovadas, experiências e passeios por operador, em lote (SPEC §100). */
      operador_resumos_publicos: {
        Args: { p_owners: string[] };
        Returns: {
          owner_id: string;
          media: number | null;
          total_avaliacoes: number;
          avaliacoes_pendentes: number;
          experiencias_ativas: number;
          embarcacoes_ativas: number;
          passeios_realizados: number;
        }[];
      };
      /** Pipeline de aprovação — porta única de mudança de status (SPEC §45). */
      transicionar_publicacao: {
        Args: {
          p_entidade: string;
          p_id: string;
          p_para: string;
          p_ator_id: string;
          p_ator_papel: string;
          p_observacao?: string | null;
          p_observacao_interna?: string | null;
          p_campos?: string[] | null;
        };
        Returns: { evento_id: string; tipo: string; status_anterior: string; status_novo: string };
      };
      publicacao_verificar_edicao: {
        Args: { p_entidade: string; p_id: string; p_ator_id: string; p_ator_papel: string };
        Returns: string[] | null;
      };
      publicacao_campos_alterados: {
        Args: { p_entidade: string; p_id: string };
        Returns: string[] | null;
      };
      publicacao_snapshot: {
        Args: { p_entidade: string; p_id: string };
        Returns: Record<string, unknown> | null;
      };
      get_taxa_usuario: {
        Args: { p_user_id: string };
        Returns: number;
      };
      /**
       * Preço do modelo "Roteiro" numa data, resolvendo as regras de
       * `roteiro_preco_regra` (data específica > maior valor entre periodo_anual
       * e dia_semana) com fallback em `preco_base`. Ver 20261016.
       */
      get_preco_roteiro: {
        Args: { p_roteiro_id: string; p_data: string };
        Returns: number | null;
      };
      /**
       * Situação de cada dia do roteiro (passado | ocupado | barco_fechado |
       * fechado | nao_opera | fora_janela | disponivel) + preço do modelo
       * Roteiro. Só service_role. Ver 20261017_disponibilidade_roteiro.sql.
       */
      roteiro_calendario: {
        Args: { p_roteiro_id: string; p_de: string; p_ate: string };
        Returns: { data: string; situacao: string; preco: number | null }[];
      };
      /** null = o período pode ser reservado; senão a situação do 1º dia que impede. Só service_role. */
      roteiro_periodo_indisponivel: {
        Args: { p_roteiro_id: string; p_inicio: string; p_fim: string };
        Returns: string | null;
      };
      roteiro_dia_reservavel: {
        Args: { p_roteiro_id: string; p_data: string };
        Returns: boolean;
      };
      /**
       * Preço que o card exibe, já com a taxa: sem data, o "a partir de"; com
       * data ± flex, o menor valor entre os dias reserváveis e a data dele.
       * Vazio = sem preço / sem dia reservável. Ver 20261019.
       */
      roteiro_preco_exibicao: {
        Args: { p_roteiro_id: string; p_data?: string | null; p_flex?: number | null };
        Returns: { preco: number; modelo: string; data: string | null }[];
      };
      /** Job diário que reavalia a janela de reservas de `roteiro.preco_minimo`. */
      recalcular_precos_minimos_roteiros: {
        Args: Record<string, never>;
        Returns: number;
      };
      asaas_webhook_evento_reservar: {
        Args: { p_id: string; p_minutos_travado?: number };
        Returns: Database['public']['Tables']['asaas_webhook_evento']['Row'][];
      };
      pagarme_webhook_evento_reservar: {
        Args: { p_id: string; p_minutos_travado?: number };
        Returns: Database['public']['Tables']['pagarme_webhook_evento']['Row'][];
      };
      buscar_embarcacoes: {
        Args: {
          p_municipio_id?: number | null;
          p_lat?: number | null;
          p_lng?: number | null;
          p_raio_km?: number | null;
          p_pessoas?: number | null;
          p_limit?: number | null;
          p_offset?: number | null;
          p_tipo_id?: string | null;
          p_duracao_min?: number | null;
          p_duracao_max?: number | null;
          p_ordenar?: string | null;
          p_comodidade_ids?: string[] | null;
          p_acessorio_ids?: string[] | null;
          p_equipamento_seguranca_ids?: string[] | null;
        };
        Returns: { id: string; distancia_km: number | null; total: number }[];
      };
      roteiros_top_avaliados: {
        Args: {
          p_lat?: number | null;
          p_lng?: number | null;
          p_raio_km?: number | null;
          p_limit?: number | null;
        };
        Returns: { id: string; media: number; total: number; score: number }[];
      };
      embarcacoes_top_avaliadas: {
        Args: {
          p_lat?: number | null;
          p_lng?: number | null;
          p_raio_km?: number | null;
          p_limit?: number | null;
        };
        Returns: { id: string; media: number; total: number; score: number }[];
      };
      buscar_roteiros: {
        Args: {
          p_municipio_id?: number | null;
          p_lat?: number | null;
          p_lng?: number | null;
          p_raio_km?: number | null;
          p_data?: string | null;
          p_flex?: number | null;
          p_pessoas?: number | null;
          p_limit?: number | null;
          p_offset?: number | null;
          p_tipo_id?: string | null;
          p_preco_min?: number | null;
          p_preco_max?: number | null;
          p_duracao_min?: number | null;
          p_duracao_max?: number | null;
          p_ordenar?: string | null;
          p_modelos_preco?: string[] | null;
          p_comodidade_ids?: string[] | null;
          p_acessorio_ids?: string[] | null;
          p_equipamento_seguranca_ids?: string[] | null;
        };
        /** `preco_exibicao*`: o preço do card (com a taxa) — com data, o da data (20261019). */
        Returns: {
          id: string;
          distancia_km: number | null;
          total: number;
          preco_exibicao: number | null;
          preco_exibicao_modelo: string | null;
          preco_exibicao_data: string | null;
        }[];
      };
      chat_nao_lidas_por_cliente: {
        Args: { p_gestor?: string };
        Returns: { cliente_id: string; total: number }[];
      };
      chat_conversas_nao_lidas: {
        Args: { p_gestor?: string };
        Returns: {
          conversa_id: string;
          cliente_id: string;
          cliente_nome: string;
          cliente_avatar: string | null;
          total: number;
          ultima_mensagem: string;
          ultima_em: string;
        }[];
      };
      chat_total_nao_lidas: {
        Args: { p_gestor?: string };
        Returns: number;
      };
      /** Cobrança avulsa: pedido + pedido_avulso + itens + evento + aviso ao cliente (SPEC §34.16). */
      /** Cria/edita uma política de cancelamento; versão nova quando regra/textos mudam (SPEC §125). */
      salvar_politica_cancelamento: {
        Args: { p_id: string | null; p_politica: Json; p_regras: Json; p_admin: string };
        Returns: { id: string; versao_id: string; numero: number; nova_versao: boolean };
      };
      /** Desativa uma política em uso, movendo embarcações/passeios para a substituta (SPEC §125). */
      cancelar_reserva_com_reembolso: {
        Args: {
          p_reserva: string;
          p_status_esperado: string;
          p_cancelada_por: ReservaCanceladaPor;
          p_usuario: string | null;
          p_motivo: string | null;
          p_reembolsos: Json;
          /** C4: { nome?, membro_id?, em_nome_de? } (SPEC §130). */
          p_quem?: Json;
        };
        Returns: string[];
      };
      desativar_politica_cancelamento: {
        Args: { p_id: string; p_substituta: string; p_admin: string };
        Returns: string[];
      };
      criar_pedido_avulso: {
        Args: {
          p_reserva_id: string;
          p_gestor_id: string;
          p_titulo: string;
          p_mensagem: string | null;
          p_formas: string[];
          p_parcelas_max: number;
          p_valor_calculado: number;
          p_valor_ajuste: number;
          p_motivo_ajuste: string | null;
          p_valor_itens: number;
          p_comissao_percentual: number;
          p_valor_comissao: number;
          p_valor_total: number;
          p_expira_em: string;
          p_itens: Json;
        };
        Returns: { id: string; numero: number }[];
      };
      notificar_gestor_nova_solicitacao: {
        Args: { p_reserva_id: string };
        Returns: undefined;
      };
      chat_nao_lidas_por_gestor: {
        Args: { p_cliente?: string };
        Returns: { gestor_id: string; total: number }[];
      };
      chat_total_nao_lidas_cliente: {
        Args: { p_cliente?: string };
        Returns: number;
      };
      chat_conversas_cliente: {
        Args: { p_cliente?: string };
        Returns: {
          conversa_id: string;
          gestor_id: string;
          gestor_nome: string;
          gestor_avatar: string | null;
          ultima_mensagem: string;
          ultima_em: string;
          nao_lidas: number;
        }[];
      };
      chat_notificacoes_pendentes: {
        Args: Record<string, never>;
        Returns: {
          recipient_id: string;
          recipient_email: string;
          recipient_name: string;
          recipient_is_gestor: boolean;
          conversa_id: string;
          cliente_id: string;
          origem_tipo: string | null;
          origem_label: string | null;
          remetente_nome: string;
          qtd: number;
          primeira_em: string;
          ultima_em: string;
          msg_ids: string[];
        }[];
      };
      buscar_anuncios_venda: {
        Args: {
          p_tipo_id?: string | null;
          p_estado_id?: number | null;
          p_municipio_id?: number | null;
          p_ano_min?: number | null;
          p_ano_max?: number | null;
          p_preco_min?: number | null;
          p_preco_max?: number | null;
          p_limit?: number | null;
          p_offset?: number | null;
        };
        Returns: { id: string; total: number }[];
      };
      registrar_visualizacao_anuncio: {
        Args: { p_anuncio: string };
        Returns: undefined;
      };
      /** Cria/atualiza as comissões dos pedidos de reserva pagos com parceiro; devolve quantas criou (SPEC §116, §129). */
      sincronizar_comissoes_parceiro: {
        Args: Record<string, never>;
        Returns: number;
      };
      /** Estorno contábil de um reembolso concluído (inverso proporcional do recebimento); NULL = ainda não é hora (SPEC §129). */
      lancar_estorno_reembolso: {
        Args: { p_reembolso: string };
        Returns: string | null;
      };
      /** Comissão do parceiro proporcional ao que o Boatzy reteve no cancelamento (SPEC §129). */
      aplicar_reembolso_comissao_parceiro: {
        Args: { p_reembolso: string };
        Returns: boolean;
      };
      /** Refaz estornos contábeis e ajustes de comissão que faltaram; devolve quantos fez (SPEC §129). */
      processar_efeitos_reembolsos: {
        Args: Record<string, never>;
        Returns: number;
      };
      /** Registra o pagamento ao parceiro de forma atômica: lote + itens + lançamento (SPEC §116). */
      registrar_pagamento_parceiro: {
        Args: {
          p_pagamento_id: string;
          p_parceiro: string;
          p_comissoes: string[];
          p_metodo: RepasseMetodo;
          p_pago_em: string;
          p_referencia: string | null;
          p_observacao: string | null;
          p_admin: string;
          p_comprovante_key: string | null;
          p_comprovante_nome: string | null;
        };
        Returns: { id: string; numero: number; valor_total: number; comissoes: number };
      };
      cancelar_pagamento_parceiro: {
        Args: { p_pagamento: string; p_admin: string; p_motivo: string };
        Returns: { id: string; numero: number };
      };
      ajustar_comissao_parceiro: {
        Args: { p_comissao: string; p_valor: number; p_motivo: string; p_admin: string };
        Returns: { id: string; antes: number | null; depois: number };
      };
      registrar_tentativa_parceiro: {
        Args: { p_cliente_id: string; p_sucesso: boolean };
        Returns: { bloqueado: boolean; bloqueado_ate: string | null }[];
      };
      registrar_tentativa_cupom: {
        Args: { p_cliente_id: string; p_sucesso: boolean };
        Returns: { bloqueado: boolean; bloqueado_ate: string | null }[];
      };
      registrar_uso_cupom: {
        Args: {
          p_cupom_id: string;
          p_cliente_id: string;
          p_reserva_id: string;
          p_valor_desconto: number;
        };
        Returns: boolean;
      };
      publicar_termo_uso: {
        Args: { p_termo_id: string; p_publicado_por: string | null };
        Returns: undefined;
      };
      verificar_cadeia_termos_aceite: {
        Args: Record<string, never>;
        Returns: { sequencia: number; aceite_id: string; problema: string }[];
      };
      vendas_locais: {
        Args: Record<string, never>;
        Returns: {
          estado_id: number;
          estado_nome: string;
          uf: string;
          municipio_id: number;
          municipio_nome: string;
          total: number;
        }[];
      };
      vendas_funil: {
        Args: { p_gestor?: string };
        Returns: {
          anuncio_id: string;
          embarcacao_nome: string;
          user_id: string;
          lead_nome: string;
          lead_avatar: string | null;
          eventos: string[];
          estagio: number;
          ultima_interacao: string;
        }[];
      };
    };
    Enums: {
      user_role: UserRole;
      solicitacao_gestor_status: SolicitacaoGestorStatus;
      publicacao_status: PublicacaoStatus;
      preco_regra_tipo: PrecoRegraTipo;
      modalidade_capitao: ModalidadeCapitao;
      catalogo_tipo: CatalogoTipo;
      avaliacao_status: AvaliacaoStatus;
      anuncio_venda_status: AnuncioVendaStatus;
      anuncio_interacao_tipo: AnuncioInteracaoTipo;
      cupom_tipo_desconto: CupomTipoDesconto;
      termo_uso_status: TermoUsoStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};

// ─── Atalhos de linha (Equipe) ───────────────────────────────────────────
export type EquipeMembroRow = Database['public']['Tables']['equipe_membro']['Row'];
export type EquipeMembroEmbarcacaoRow =
  Database['public']['Tables']['equipe_membro_embarcacao']['Row'];
export type ReservaAtendenteRow = Database['public']['Tables']['reserva_atendente']['Row'];
