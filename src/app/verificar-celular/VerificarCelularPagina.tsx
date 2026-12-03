'use client';

import { useRouter } from 'next/navigation';
import VerificarCelular from '@/components/auth/VerificarCelular';

export default function VerificarCelularPagina({ celularAtual, destino }: { celularAtual: string | null; destino: string }) {
  const router = useRouter();
  return <VerificarCelular celularAtual={celularAtual} onVerificado={() => router.replace(destino)} />;
}
