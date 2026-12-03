import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import { hojeISO } from '@/lib/datas';
import { concluirReservasVencidas } from '@/lib/reservas';
import { whatsappAvaliacaoPasseio } from '@/lib/whatsapp/reserva';
import { somarDiasISO } from './agenda';

/**
 * Convite para avaliar o passeio por WhatsApp (SPEC §112). Chamado pelo mesmo job dos lembretes
 * (`/api/cron/lembretes-passeio`, a cada 15 min): conclui as reservas vencidas e, a partir das 10h
 * (Brasília) do dia seguinte ao fim do passeio, convida o cliente de cada reserva `concluida` ainda
 * sem avaliação. Reserva cancelada, recusada, expirada ou ainda confirmada não recebe. A chave única
 * `whatsapp:reserva_concluida:<reserva>:cliente` impede o reenvio; quem concluiu há mais de 3 dias
 * não recebe (convite fora de hora).
 */
const HORA_INICIO = 10;
const DIAS_MAXIMO = 3;

export async function processarConvitesAvaliacao(agora: Date = new Date()): Promise<{ convidadas: number }> {
  const horaBrasilia = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' }).format(agora));
  if (horaBrasilia < HORA_INICIO) return { convidadas: 0 };

  await concluirReservasVencidas();

  const hoje = hojeISO();
  const { data, error } = await supabaseAdmin
    .from('reserva')
    .select('id, data_reserva, data_fim_reserva, avaliacao ( id )')
    .eq('status', 'concluida')
    .gte('data_reserva', somarDiasISO(hoje, -(DIAS_MAXIMO + 30)))
    .lt('data_reserva', hoje);
  if (error) throw new Error(error.message);

  const limiteAntigo = somarDiasISO(hoje, -DIAS_MAXIMO);
  const alvo = ((data ?? []) as unknown as { id: string; data_reserva: string; data_fim_reserva: string | null; avaliacao: { id: string }[] | { id: string } | null }[])
    .filter((r) => {
      const fim = r.data_fim_reserva ?? r.data_reserva;
      const semAvaliacao = Array.isArray(r.avaliacao) ? r.avaliacao.length === 0 : !r.avaliacao;
      return semAvaliacao && fim < hoje && fim >= limiteAntigo;
    });

  if (alvo.length === 0) return { convidadas: 0 };
  // Já tentadas (a chave única guarda o envio): evita recarregar a reserva a cada execução do job.
  const { data: feitos } = await supabaseAdmin
    .from('reserva_comunicacao')
    .select('chave')
    .in('chave', alvo.map((r) => `whatsapp:reserva_concluida:${r.id}:cliente`));
  const jaTentadas = new Set((feitos ?? []).map((f) => f.chave));
  const pendentes = alvo.filter((r) => !jaTentadas.has(`whatsapp:reserva_concluida:${r.id}:cliente`));

  for (const r of pendentes) await whatsappAvaliacaoPasseio(r.id);
  return { convidadas: pendentes.length };
}
