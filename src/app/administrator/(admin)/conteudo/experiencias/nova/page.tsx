import { randomUUID } from 'node:crypto';
import { listarExperienciasAdmin } from '@/lib/experiencias/server';
import FormExperiencia from '../_components/FormExperiencia';

export const metadata = { title: 'Nova experiência — Conteúdo do site — Admin Boatzy' };

/** Cadastro de matéria (SPEC §131.3). O id nasce aqui para as imagens já irem para a pasta certa. */
export default async function NovaExperienciaPage() {
  const existentes = await listarExperienciasAdmin();
  const proximaOrdem = existentes.reduce((m, e) => Math.max(m, e.ordem), 0) + 1;
  return <FormExperiencia id={randomUUID()} inicial={null} proximaOrdem={proximaOrdem} />;
}
