import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import type { CartaoExperiencia } from '@/lib/experiencias/server';

/** Card de experiência em grade (listagem `/experiencias` e "Outras experiências" — SPEC §131). */
export default function CartaoExperienciaGrade({
  cartao,
  rotuloLer,
  tituloComo = 'h3',
}: {
  cartao: CartaoExperiencia;
  /** "Ler experiência". */
  rotuloLer: string;
  tituloComo?: 'h2' | 'h3';
}) {
  const Titulo = tituloComo;
  return (
    <Link
      href={`/passeios/${cartao.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition-shadow hover:shadow-lg"
    >
      <div className="relative h-52 overflow-hidden bg-slate-100">
        {cartao.imagem && (
          <Image
            src={cartao.imagem}
            alt={cartao.alt}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-700 group-hover:scale-110"
          />
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        {cartao.local && (
          <span className="inline-flex items-center gap-1 self-start rounded-full bg-marinho/10 px-2.5 py-1 text-xs font-semibold text-marinho">
            <MapPin className="h-3 w-3" />
            {cartao.local}
          </span>
        )}
        <Titulo className="mt-3 text-base font-bold leading-snug text-marinho transition-colors group-hover:text-turquesa-escuro">
          {cartao.titulo}
        </Titulo>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{cartao.resumo}</p>
        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-marinho">
          {rotuloLer}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  );
}
