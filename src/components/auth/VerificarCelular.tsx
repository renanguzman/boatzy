'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Loader2, MessageCircle } from 'lucide-react';
import PhoneInput, { type PhoneValue } from '@/components/auth/PhoneInput';
import {
  confirmarCodigoWhatsapp,
  definirCelularWhatsapp,
  solicitarCodigoWhatsapp,
} from '@/lib/whatsapp/verificacao-actions';
import { formatarTelefoneE164 } from '@/lib/countries';

/**
 * Verificação do celular por código no WhatsApp (SPEC §110.4 e §112). Pede o número quando a conta
 * não tem (Google/Facebook/Apple), envia o código, confere e chama `onVerificado`. Usado na tela de
 * reserva e em /verificar-celular (logo depois do cadastro por e-mail).
 */
type Props = {
  /** Celular já cadastrado na conta (E.164 ou só dígitos BR). Vazio = pede o número. */
  celularAtual: string | null;
  onVerificado: () => void;
  /** `gestor`: texto sobre os avisos de reserva e pagamento do painel (SPEC §113). */
  contexto?: 'cliente' | 'gestor';
};

type Etapa = 'numero' | 'codigo' | 'ok';

export default function VerificarCelular({ celularAtual, onVerificado, contexto = 'cliente' }: Props) {
  const t = useTranslations('VerificarCelular');
  const [etapa, setEtapa] = useState<Etapa>('numero');
  const [telefone, setTelefone] = useState<PhoneValue>({ e164: '', valid: false });
  const [telefoneEnviado, setTelefoneEnviado] = useState<string>('');
  const [codigo, setCodigo] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [reenvioEm, setReenvioEm] = useState<number | null>(null);
  const [agora, setAgora] = useState(() => Date.now());

  // Contagem do reenvio.
  useEffect(() => {
    if (!reenvioEm) return;
    const id = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(id);
  }, [reenvioEm]);
  const segundos = reenvioEm ? Math.max(0, Math.ceil((reenvioEm - agora) / 1000)) : 0;

  const mensagemErro = (codigoErro: string, restantes?: number) => {
    const chave = `erros.${codigoErro}` as 'erros.erro';
    return t.has(chave) ? t(chave, { restantes: restantes ?? 0 }) : t('erros.erro');
  };

  async function enviar(e164Novo?: string) {
    setCarregando(true);
    setErro(null);
    try {
      if (e164Novo) {
        const salvo = await definirCelularWhatsapp(e164Novo);
        if (!salvo.ok) return setErro(mensagemErro(salvo.error));
      }
      const r = await solicitarCodigoWhatsapp();
      if (!r.ok) {
        if (r.error === 'ja_verificado') {
          setEtapa('ok');
          onVerificado();
          return;
        }
        if ('reenvioEm' in r && r.reenvioEm) setReenvioEm(new Date(r.reenvioEm).getTime());
        return setErro(mensagemErro(r.error));
      }
      setTelefoneEnviado(r.telefone);
      setReenvioEm(new Date(r.reenvioEm).getTime());
      setAgora(Date.now());
      setCodigo('');
      setEtapa('codigo');
    } finally {
      setCarregando(false);
    }
  }

  async function confirmar() {
    setCarregando(true);
    setErro(null);
    try {
      const r = await confirmarCodigoWhatsapp(codigo);
      if (!r.ok) return setErro(mensagemErro(r.error, 'restantes' in r ? r.restantes : undefined));
      setEtapa('ok');
      onVerificado();
    } finally {
      setCarregando(false);
    }
  }

  if (etapa === 'ok') {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-turquesa/40 bg-turquesa/10 p-3 text-sm font-semibold text-marinho">
        <CheckCircle2 className="h-5 w-5 text-turquesa" /> {t('verificado')}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="mb-1 flex items-center gap-2 text-sm font-bold text-marinho">
        <MessageCircle className="h-4 w-4 text-turquesa" /> {t('titulo')}
      </div>
      <p className="mb-3 text-xs leading-relaxed text-slate-500">{t(contexto === 'gestor' ? 'descricaoGestor' : 'descricao')}</p>

      {etapa === 'numero' && (
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-slate-600">{t('campoCelular')}</label>
          <PhoneInput initialE164={celularAtual?.startsWith('+') ? celularAtual : ''} onChange={setTelefone} disabled={carregando} invalid={!!erro && !telefone.valid} />
          <button
            type="button"
            disabled={carregando || !telefone.valid}
            onClick={() => enviar(telefone.e164)}
            className="inline-flex items-center gap-2 rounded-xl bg-marinho px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-marinho/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {carregando && <Loader2 className="h-4 w-4 animate-spin" />}
            {carregando ? t('enviando') : t('enviarCodigo')}
          </button>
        </div>
      )}

      {etapa === 'codigo' && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">{t('codigoEnviado', { telefone: formatarTelefoneE164(telefoneEnviado) })}</p>
          <label className="block text-xs font-semibold text-slate-600" htmlFor="codigo-celular">{t('campoCodigo')}</label>
          <input
            id="codigo-celular"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="w-40 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-center text-lg font-bold tracking-[0.4em] text-marinho focus:border-marinho focus:outline-none focus:ring-2 focus:ring-marinho/20"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={carregando || codigo.length !== 6}
              onClick={confirmar}
              className="inline-flex items-center gap-2 rounded-xl bg-marinho px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-marinho/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {carregando && <Loader2 className="h-4 w-4 animate-spin" />}
              {carregando ? t('confirmando') : t('confirmar')}
            </button>
            <button
              type="button"
              disabled={carregando || segundos > 0}
              onClick={() => enviar()}
              className="text-sm font-semibold text-marinho underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
            >
              {segundos > 0 ? t('reenviarEm', { segundos }) : t('reenviar')}
            </button>
            <button
              type="button"
              disabled={carregando}
              onClick={() => { setEtapa('numero'); setErro(null); }}
              className="text-sm text-slate-500 underline-offset-2 hover:underline"
            >
              {t('trocarNumero')}
            </button>
          </div>
        </div>
      )}

      {erro && <p role="alert" className="mt-3 text-sm font-medium text-red-600">{erro}</p>}
    </div>
  );
}
