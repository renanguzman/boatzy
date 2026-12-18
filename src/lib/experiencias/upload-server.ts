import 'server-only';

import { NextRequest, NextResponse } from 'next/server';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createClient } from '@/lib/supabase/server';
import { checkRoleInDb } from '@/lib/roles';
import { r2, R2_BUCKET, R2_PUBLIC_URL, buildKeyFromUrl, buildPublicUrl, deleteFromR2 } from '@/lib/r2';
import { conteudoEhImagem, ehUuid } from '@/lib/upload-imagem-server';
import { MAX_IMAGE_SIZE_BYTES, MAX_IMAGE_SIZE_MB, TIPOS_IMAGEM_PERMITIDOS, formatarTamanho } from '@/lib/upload';

/**
 * Imagens das experiências (Conteúdo do site → Experiências, SPEC §131.3). Mesmo fluxo das
 * galerias (§ upload direto ao R2): `preparar` devolve a URL assinada de PUT, o navegador envia
 * e `confirmar` confere que o arquivo gravado é mesmo uma imagem. Só administradores.
 *
 * Pasta: `conteudo/experiencias/<id da experiência>/` (o id é gerado no formulário, antes de salvar).
 */

const PASTA = 'conteudo/experiencias';
const EXPIRA_EM_SEGUNDOS = 600;

const erro = (mensagem: string, status: number) => NextResponse.json({ error: mensagem }, { status });

const baseStorage = () => `${R2_PUBLIC_URL.replace(/\/$/, '')}/`;

/** Imagem que uma experiência pode usar: enviada pelo admin (pasta das experiências) ou do próprio site (`/images/…`). */
export function imagemExperienciaAceita(url: string): boolean {
  if (/^\/images\/[A-Za-z0-9._\-/]+$/.test(url) && !url.includes('..')) return true;
  return url.startsWith(`${baseStorage()}${PASTA}/`) && !url.includes('..');
}

/** Apaga do armazenamento as imagens enviadas pelo admin (as de `/images/` ficam). Nunca lança. */
export async function apagarImagensExperiencia(urls: string[]): Promise<void> {
  const doStorage = urls.filter((u) => u.startsWith(`${baseStorage()}${PASTA}/`) && !u.includes('..'));
  await Promise.all(
    doStorage.map((u) =>
      deleteFromR2(buildKeyFromUrl(u)).catch((e) => console.error('[experiencias] falha ao apagar imagem:', u, e)),
    ),
  );
}

export async function processarUploadImagemExperiencia(req: NextRequest): Promise<NextResponse> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return erro('sua sessão expirou. Entre novamente no admin e tente de novo.', 401);
  if (!(await checkRoleInDb(user.id, ['admin']))) return erro('só administradores podem enviar imagens do conteúdo do site.', 403);

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const entidadeId = typeof body?.entidadeId === 'string' ? body.entidadeId : '';
  if (!body || !ehUuid(entidadeId)) return erro('o envio chegou incompleto. Tente novamente.', 400);
  const pasta = `${PASTA}/${entidadeId}/`;

  if (body.acao === 'preparar') {
    const nome = typeof body.nome === 'string' ? body.nome : '';
    const tipo = typeof body.tipo === 'string' ? body.tipo : '';
    const tamanho = typeof body.tamanho === 'number' ? body.tamanho : 0;
    if (!(TIPOS_IMAGEM_PERMITIDOS as readonly string[]).includes(tipo)) {
      return erro(`formato não suportado${tipo ? ` (${tipo})` : ''}. Envie JPG, PNG ou WEBP.`, 400);
    }
    if (!Number.isInteger(tamanho) || tamanho <= 0) return erro('o arquivo está vazio.', 400);
    if (tamanho > MAX_IMAGE_SIZE_BYTES) {
      return erro(`tem ${formatarTamanho(tamanho)} — o máximo é ${MAX_IMAGE_SIZE_MB} MB por imagem.`, 400);
    }
    // Nome legível no endereço da imagem (ajuda no Google Imagens) + prefixo aleatório (sem sobrescrever).
    const extensao = tipo === 'image/png' ? 'png' : tipo === 'image/webp' ? 'webp' : 'jpg';
    const base = nome.replace(/\.[^.]+$/, '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'imagem';
    const key = `${pasta}${crypto.randomUUID().slice(0, 8)}-${base}.${extensao}`;
    try {
      const uploadUrl = await getSignedUrl(
        r2,
        new PutObjectCommand({ Bucket: R2_BUCKET, Key: key, ContentType: tipo, ContentLength: tamanho }),
        { expiresIn: EXPIRA_EM_SEGUNDOS, signableHeaders: new Set(['content-type']) },
      );
      return NextResponse.json({ uploadUrl, key });
    } catch (e) {
      console.error('[experiencias/upload] falha ao assinar URL:', e);
      return erro('o armazenamento de imagens não respondeu. Tente novamente em instantes.', 502);
    }
  }

  if (body.acao === 'confirmar') {
    const key = typeof body.key === 'string' ? body.key : '';
    if (!key.startsWith(pasta) || key.includes('..')) return erro('o envio chegou incompleto. Tente novamente.', 400);
    let inicio: Buffer;
    let tamanho: number;
    try {
      const obj = await r2.send(new GetObjectCommand({ Bucket: R2_BUCKET, Key: key, Range: 'bytes=0-15' }));
      inicio = Buffer.from(await obj.Body!.transformToByteArray());
      tamanho = Number(obj.ContentRange?.split('/')[1] ?? 0);
    } catch (e) {
      const nome = (e as { name?: string }).name;
      if (nome === 'NoSuchKey' || nome === 'NotFound') return erro('a imagem não chegou ao armazenamento. Tente enviar de novo.', 400);
      console.error('[experiencias/upload] falha ao conferir objeto:', e);
      return erro('o armazenamento de imagens não respondeu. Tente novamente em instantes.', 502);
    }
    const problema = !conteudoEhImagem(inicio)
      ? 'o conteúdo do arquivo não é uma imagem JPG, PNG ou WEBP válida (pode estar corrompido ou ter a extensão trocada).'
      : tamanho > MAX_IMAGE_SIZE_BYTES
        ? `tem ${formatarTamanho(tamanho)} — o máximo é ${MAX_IMAGE_SIZE_MB} MB por imagem.`
        : null;
    if (problema) {
      await r2.send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: key })).catch(() => null);
      return erro(problema, 400);
    }
    return NextResponse.json({ publicUrl: buildPublicUrl(key) });
  }

  return erro('o envio chegou incompleto. Tente novamente.', 400);
}
