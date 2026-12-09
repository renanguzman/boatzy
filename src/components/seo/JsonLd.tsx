/**
 * Dados estruturados (JSON-LD) na página — SPEC §123.3. O `<` vira `<`
 * para que texto vindo do banco (descrição, avaliação) não feche a tag <script>.
 */
export default function JsonLd({ dados }: { dados: object | object[] }) {
  const lista = Array.isArray(dados) ? dados : [dados];
  return (
    <>
      {lista.map((item, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(item).replace(/</g, '\\u003c') }}
        />
      ))}
    </>
  );
}
