import { notFound } from 'next/navigation';
import { ehUuid } from '@/lib/upload-imagem-server';
import { obterExperienciaPorId } from '@/lib/experiencias/server';
import FormExperiencia from '../_components/FormExperiencia';

export const metadata = { title: 'Editar experiência — Conteúdo do site — Admin Boatzy' };

/** Edição de matéria (SPEC §131.3). */
export default async function EditarExperienciaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const experiencia = await obterExperienciaPorId(id);
  if (!experiencia) notFound();

  return <FormExperiencia id={id} inicial={experiencia} proximaOrdem={experiencia.ordem} />;
}
