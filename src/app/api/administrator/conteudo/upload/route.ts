import { NextRequest } from 'next/server';
import { processarUploadImagemExperiencia } from '@/lib/experiencias/upload-server';

/** POST — imagens das experiências (Conteúdo do site, SPEC §131.3). Só administradores. */
export async function POST(req: NextRequest) {
  return processarUploadImagemExperiencia(req);
}
