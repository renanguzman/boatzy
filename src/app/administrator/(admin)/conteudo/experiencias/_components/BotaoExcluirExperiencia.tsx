'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Trash2 } from 'lucide-react';
import { excluirExperiencia } from '../actions';

/** Exclui a matéria depois de confirmar (SPEC §131.3). `aoExcluir`: para onde ir depois (formulário). */
export default function BotaoExcluirExperiencia({
  id,
  titulo,
  publicada,
  aoExcluir,
}: {
  id: string;
  titulo: string;
  publicada: boolean;
  aoExcluir?: string;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  function excluir() {
    const aviso = publicada
      ? `Excluir "${titulo}"?\n\nA matéria sai do site agora e o endereço passa a dar "página não encontrada" (o Google retira das buscas com o tempo). As imagens enviadas são apagadas. Não dá para desfazer.\n\nSe for só para tirar do ar por um tempo, edite e marque como Rascunho.`
      : `Excluir o rascunho "${titulo}"? As imagens enviadas são apagadas. Não dá para desfazer.`;
    if (!window.confirm(aviso)) return;
    setErro(null);
    iniciar(async () => {
      const r = await excluirExperiencia(id);
      if (!r.ok) {
        setErro(r.error);
        return;
      }
      if (aoExcluir) router.push(aoExcluir);
      router.refresh();
    });
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={excluir}
        disabled={pendente}
        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
      >
        {pendente ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
        Excluir
      </button>
      {erro && <span className="max-w-[16rem] text-xs text-red-600">{erro}</span>}
    </span>
  );
}
