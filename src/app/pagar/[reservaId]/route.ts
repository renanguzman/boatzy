import { NextResponse } from 'next/server';

// Atalho do botão "Pagar" do WhatsApp (SPEC §110.8): a Meta só aceita a variável no FINAL da URL
// do botão (https://boatzy.app/pagar/{{1}}), e a página de pagamento é /reservas/<id>/pagar.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, { params }: { params: Promise<{ reservaId: string }> }) {
  const { reservaId } = await params;
  const destino = UUID.test(reservaId) ? `/reservas/${reservaId}/pagar` : '/minhas-reservas';
  return NextResponse.redirect(new URL(destino, request.url));
}
