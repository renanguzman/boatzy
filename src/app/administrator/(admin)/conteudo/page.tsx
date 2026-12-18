import { redirect } from 'next/navigation';

/** Conteúdo do site (SPEC §131): por enquanto só Experiências. */
export default function AdminConteudoPage() {
  redirect('/administrator/conteudo/experiencias');
}
