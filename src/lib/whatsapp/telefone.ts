/**
 * Número no formato que o RG Contact / Meta esperam (SPEC §110): só dígitos, com DDI
 * (ex.: 5511912345678), sem "+".
 *
 * `users.phone` é E.164 ("+5511912345678"); cadastros antigos e telefones de equipe
 * brasileiros podem estar só com DDD + número (10–11 dígitos) — esses ganham o 55.
 * Devolve null quando não dá para montar um número plausível.
 */
export function paraNumeroWhatsapp(telefone: string | null | undefined): string | null {
  if (!telefone) return null;
  const bruto = telefone.trim();
  const digitos = bruto.replace(/\D/g, '');
  if (!digitos) return null;

  if (bruto.startsWith('+')) {
    return digitos.length >= 8 && digitos.length <= 15 ? digitos : null;
  }
  // Brasileiro sem DDI: DDD + 8/9 dígitos.
  if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`;
  // Já com 55 (12–13 dígitos).
  if (digitos.startsWith('55') && (digitos.length === 12 || digitos.length === 13)) return digitos;
  return null;
}
