import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import "./globals.css";
import GoogleAnalytics from "@/components/analytics/GoogleAnalytics";
import BarraProgressoNavegacao from "@/components/ui/BarraProgressoNavegacao";
import { LOCALE_OPEN_GRAPH, isIdioma, IDIOMA_PADRAO } from "@/i18n/config";
import { carregarDadosCatalogo } from "@/i18n/catalogo-servidor";
import { CatalogoProvider } from "@/i18n/CatalogoProvider";
import JsonLd from "@/components/seo/JsonLd";
import { IMAGEM_OG_PADRAO, NOME_SITE, SITE_URL } from "@/lib/seo";
import { schemaOrganizacao, schemaSite } from "@/lib/seo-schema";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadados.raiz");
  const locale = await getLocale();
  const imagem = { url: IMAGEM_OG_PADRAO, width: 1200, height: 630, alt: t("altImagem") };
  // SEO base de todo o site (SPEC §123). Páginas públicas sobrescrevem título,
  // descrição, canonical e Open Graph com `metadadosPagina` (src/lib/seo.ts).
  return {
    metadataBase: new URL(SITE_URL),
    title: t("titulo"),
    description: t("descricao"),
    keywords: t("palavrasChave").split(",").map((k) => k.trim()),
    applicationName: NOME_SITE,
    category: "travel",
    creator: NOME_SITE,
    publisher: NOME_SITE,
    formatDetection: { telephone: false, email: false, address: false },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
    },
    openGraph: {
      title: t("ogTitulo"),
      description: t("ogDescricao"),
      type: "website",
      locale: LOCALE_OPEN_GRAPH[locale],
      siteName: NOME_SITE,
      images: [imagem],
    },
    twitter: {
      card: "summary_large_image",
      title: t("ogTitulo"),
      description: t("ogDescricao"),
      images: [imagem.url],
    },
    // Verificação de propriedade — valores nas variáveis de ambiente da Vercel (SPEC §123.7).
    verification: {
      google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
      other: {
        ...(process.env.NEXT_PUBLIC_FACEBOOK_DOMAIN_VERIFICATION
          ? { "facebook-domain-verification": process.env.NEXT_PUBLIC_FACEBOOK_DOMAIN_VERIFICATION }
          : {}),
        ...(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
          ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION }
          : {}),
      },
    },
    ...(process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
      ? { facebook: { appId: process.env.NEXT_PUBLIC_FACEBOOK_APP_ID } }
      : {}),
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Idioma da requisição (cookie / navegador; painel e admin sempre pt-BR) — src/i18n/request.ts.
  const locale = await getLocale();
  // Nomes de tipos/comodidades/acessórios/equipamentos no idioma (vazio em pt-BR) — SPEC §94.12.
  const catalogo = await carregarDadosCatalogo(isIdioma(locale) ? locale : IDIOMA_PADRAO);
  const tMeta = await getTranslations("Metadados.raiz");
  return (
    <html lang={locale} className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-white text-grafite">
        {/* Organização e site (SPEC §123.3) — ligam a marca aos perfis sociais no Google. */}
        <JsonLd dados={[schemaOrganizacao(tMeta("descricaoOrganizacao")), schemaSite(tMeta("descricao"), locale)]} />
        <NextIntlClientProvider>
          <CatalogoProvider dados={catalogo}>{children}</CatalogoProvider>
        </NextIntlClientProvider>
        <Suspense fallback={null}>
          <BarraProgressoNavegacao />
        </Suspense>
        <GoogleAnalytics />
      </body>
    </html>
  );
}
