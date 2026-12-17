import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import PoliticaForm from '../_components/PoliticaForm';

export const metadata = { title: 'Nova política de cancelamento — Admin Boatzy' };

export default function NovaPoliticaPage() {
  return (
    <div className="p-4 sm:p-8">
      <Link href="/administrator/cancelamento" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#0B2447]">
        <ArrowLeft className="w-4 h-4" /> Políticas
      </Link>
      <h1 className="mb-6 text-2xl font-bold text-[#0B2447]">Nova política de cancelamento</h1>
      <PoliticaForm />
    </div>
  );
}
