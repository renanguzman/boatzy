'use client';

import { createContext, useContext } from 'react';

/**
 * Onde as telas de reservas estão sendo usadas: painel do gestor (padrão) ou painel da
 * equipe (SPEC §122) — muda o link do detalhe e esconde o que é só do gestor (pagamento).
 */
export type ModoAgendamentos = { baseHref: string; equipe: boolean };

const ModoContext = createContext<ModoAgendamentos>({ baseHref: '/painel/agendamentos', equipe: false });

export const ModoAgendamentosProvider = ModoContext.Provider;

export function useModoAgendamentos(): ModoAgendamentos {
  return useContext(ModoContext);
}
