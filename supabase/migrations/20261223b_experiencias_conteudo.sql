-- ============================================================
-- Conteúdo do site — Experiências: as 5 matérias que eram páginas fixas (SPEC §131)
--
-- Mesmo texto, nos 3 idiomas, e mesma ordem de seções das páginas antigas
-- (src/app/passeios/<slug>/page.tsx + messages/*/passeios*.json). As imagens continuam
-- em public/images/passeios e as de compartilhamento em public/images/og.
-- Publicação = data em que cada página entrou no site (16/08/2026).
--
-- Aplicar depois da 20261223_experiencias.sql. Não sobrescreve: se o slug já existe,
-- a matéria fica como está (ON CONFLICT DO NOTHING).
-- ============================================================

BEGIN;

INSERT INTO public.experiencia (
  slug, status, ordem, mostrar_na_home, regioes_pilar, destino, cidade, uf, termos_roteiros,
  imagem_capa, imagem_capa_largura, imagem_capa_altura, imagem_og, imagem_og_largura, imagem_og_altura,
  textos, blocos, publicado_em
) VALUES (
  'ilha-do-campeche', 'publicado', 1, true, ARRAY['florianopolis', 'santa-catarina']::text[],
  'Ilha do Campeche', 'Florianópolis', 'SC', ARRAY['campeche']::text[],
  '/images/passeios/ilha-do-campeche.jpg', 948, 1116, '/images/og/ilha-do-campeche.jpg', 1200, 630,
  $json${
  "pt-BR": {
    "titulo": "Descubra o \"Caribe Brasileiro\": Roteiro Exclusivo de Barco para a Ilha do Campeche",
    "tituloCurto": "Passeio de lancha para a Ilha do Campeche",
    "resumo": "Fuja das filas e dos horários rígidos das escunas: veja por que chegar de lancha particular é a forma mais leve de conhecer o \"Caribe Brasileiro\".",
    "seoTitulo": "Passeio de Lancha na Ilha do Campeche (Floripa) | Boatzy",
    "metaDescricao": "Descubra o \"Caribe Brasileiro\" de lancha: como chegar à Ilha do Campeche saindo de Florianópolis, o que fazer na ilha e por que ir de lancha particular em vez de escuna.",
    "altCapa": "Ilha do Campeche",
    "palavrasChave": [
      "passeio de lancha",
      "Ilha do Campeche",
      "Caribe Brasileiro",
      "Florianópolis",
      "aluguel de lancha",
      "passeio de barco em Floripa"
    ]
  },
  "en-US": {
    "titulo": "Discover the \"Brazilian Caribbean\": An Exclusive Boat Trip to Ilha do Campeche",
    "tituloCurto": "Speedboat tour to Campeche Island",
    "resumo": "Skip the lines and rigid schooner schedules: see why arriving by private speedboat is the easiest way to experience the \"Brazilian Caribbean.\"",
    "seoTitulo": "Speedboat Tour to Campeche Island (Floripa) | Boatzy",
    "metaDescricao": "Discover the \"Brazilian Caribbean\" by speedboat: how to reach Campeche Island from Florianópolis, what to do there and why a private boat beats the tour boats.",
    "altCapa": "Campeche Island",
    "palavrasChave": [
      "speedboat tour",
      "Campeche Island",
      "Brazilian Caribbean",
      "Florianópolis",
      "boat rental",
      "boat trip in Floripa"
    ]
  },
  "es": {
    "titulo": "Descubre el \"Caribe brasileño\": un paseo exclusivo en barco a la Ilha do Campeche",
    "tituloCurto": "Paseo en lancha a la Isla de Campeche",
    "resumo": "Olvídate de las filas y los horarios rígidos de las goletas: descubre por qué llegar en lancha privada es la forma más relajada de conocer el \"Caribe brasileño\".",
    "seoTitulo": "Paseo en Lancha a la Isla de Campeche (Floripa) | Boatzy",
    "metaDescricao": "Descubre el \"Caribe Brasileño\" en lancha: cómo llegar a la Isla de Campeche desde Florianópolis, qué hacer en la isla y por qué ir en lancha privada y no en goleta.",
    "altCapa": "Isla de Campeche",
    "palavrasChave": [
      "paseo en lancha",
      "Isla de Campeche",
      "Caribe brasileño",
      "Florianópolis",
      "alquiler de lancha",
      "paseo en barco en Floripa"
    ]
  }
}$json$::jsonb,
  $json$[
  {
    "id": "ad8fdcbb",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Se você está planejando sua viagem para Florianópolis, com certeza já ouviu falar de um lugar onde a areia é incrivelmente branca e a água do mar exibe tons de azul e verde turquesa que parecem ter saído de um filtro de Instagram. Estamos falando da *Ilha do Campeche*, carinhosamente — e justamente — apelidada de \"Caribe Brasileiro\".",
      "en-US": "If you're planning a trip to Florianópolis, you've surely heard of a place where the sand is incredibly white and the sea shows shades of blue and turquoise that look straight out of an Instagram filter. We're talking about *Campeche Island*, affectionately — and rightly — nicknamed the \"Brazilian Caribbean\".",
      "es": "Si estás planificando tu viaje a Florianópolis, seguro ya oíste hablar de un lugar donde la arena es increíblemente blanca y el mar muestra tonos de azul y verde turquesa que parecen salidos de un filtro de Instagram. Hablamos de la *Isla de Campeche*, cariñosamente —y con razón— apodada el \"Caribe Brasileño\"."
    }
  },
  {
    "id": "98b0ac53",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Localizada no sul de Florianópolis, de frente para a Praia do Campeche, a ilha é uma reserva natural tombada pelo IPHAN (Instituto do Patrimônio Histórico e Artístico Nacional), abrigando não apenas uma natureza exuberante, mas também um dos maiores acervos de inscrições rupestres do litoral brasileiro.",
      "en-US": "Located in the south of Florianópolis, facing Campeche Beach, the island is a nature reserve protected by IPHAN (Brazil's National Historic and Artistic Heritage Institute), home not only to lush nature but also to one of the largest collections of rock carvings on the Brazilian coast.",
      "es": "Ubicada en el sur de Florianópolis, frente a la Playa de Campeche, la isla es una reserva natural protegida por el IPHAN (Instituto del Patrimonio Histórico y Artístico Nacional de Brasil), que alberga no solo una naturaleza exuberante, sino también uno de los mayores conjuntos de grabados rupestres de la costa brasileña."
    }
  },
  {
    "id": "c47423d8",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Mas a grande dúvida de quem visita a cidade é: *qual é a melhor forma de chegar e aproveitar esse paraíso?*",
      "en-US": "But the big question for visitors is: *what's the best way to get there and enjoy this paradise?*",
      "es": "Pero la gran duda de quien visita la ciudad es: *¿cuál es la mejor forma de llegar y disfrutar de este paraíso?*"
    }
  },
  {
    "id": "e1dba62e",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "O problema do acesso tradicional",
      "en-US": "The problem with the usual way of getting there",
      "es": "El problema del acceso tradicional"
    }
  },
  {
    "id": "daf738fd",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "O acesso à Ilha do Campeche é limitado para preservar a natureza local. A maioria dos turistas acaba optando por transportes tradicionais (como escunas e botes infláveis) que partem da Praia da Armação, Barra da Lagoa ou da própria Praia do Campeche.",
      "en-US": "Access to Campeche Island is limited to preserve its nature. Most tourists end up taking traditional transport (like schooners and inflatable boats) leaving from Armação Beach, Barra da Lagoa or Campeche Beach itself.",
      "es": "El acceso a la Isla de Campeche es limitado para preservar la naturaleza. La mayoría de los turistas termina optando por transportes tradicionales (como goletas y botes inflables) que salen de la Playa de Armação, Barra da Lagoa o la propia Playa de Campeche."
    }
  },
  {
    "id": "204c7f32",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "O problema? Esse método costuma envolver acordar de madrugada, enfrentar longas filas, dividir o espaço com dezenas de desconhecidos e, o pior de tudo: ficar engessado aos horários rígidos de ida e volta estipulados pelas associações de barcos.",
      "en-US": "The catch? It usually means waking up at dawn, standing in long lines, sharing space with dozens of strangers and, worst of all, being stuck with the rigid departure and return times set by the boat associations.",
      "es": "¿El problema? Suele implicar madrugar, hacer largas filas, compartir el espacio con decenas de desconocidos y, lo peor de todo, quedar atado a los horarios rígidos de ida y vuelta que fijan las asociaciones de barcos."
    }
  },
  {
    "id": "a40854ad",
    "tipo": "imagem",
    "url": "/images/passeios/ilha-do-campeche_01.JPG",
    "largura": 960,
    "altura": 1280,
    "alt": {
      "pt-BR": "Barcos ancorados nas águas turquesa da Ilha do Campeche",
      "en-US": "Boats anchored in the turquoise waters of Campeche Island",
      "es": "Barcos fondeados en las aguas turquesa de la Isla de Campeche"
    },
    "legenda": {}
  },
  {
    "id": "95818175",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "A Experiência Premium: Chegando à Ilha do Campeche de Lancha Particular",
      "en-US": "The Premium Experience: Arriving at Campeche Island by Private Speedboat",
      "es": "La Experiencia Premium: Llegar a la Isla de Campeche en Lancha Privada"
    }
  },
  {
    "id": "ae6474fe",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Para quem deseja transformar um simples passeio em uma lembrança inesquecível de luxo e conforto, o *aluguel de uma lancha particular* é a escolha definitiva.",
      "en-US": "If you want to turn a simple outing into an unforgettable memory of luxury and comfort, *renting a private speedboat* is the ultimate choice.",
      "es": "Para quien quiere transformar un simple paseo en un recuerdo inolvidable de lujo y comodidad, el *alquiler de una lancha privada* es la elección definitiva."
    }
  },
  {
    "id": "bf904c68",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Ao reservar um barco, você deixa de ser apenas um turista e passa a ser o que chamamos de *Navegador*. Como um verdadeiro Navegador, você tem a liberdade de ditar o ritmo do seu dia. Imagine embarcar com a sua família ou grupo de amigos em uma lancha só para vocês, com uma infraestrutura completa, navegando pelas águas do sul da ilha até a chegada triunfal na Ilha do Campeche.",
      "en-US": "When you book a boat, you stop being just a tourist and become what we call a *Navigator*. As a true Navigator, you set the pace of your day. Picture boarding with your family or friends on a speedboat all to yourselves, fully equipped, cruising the waters of the island's south until your grand arrival at Campeche Island.",
      "es": "Al reservar un barco, dejas de ser un simple turista y pasas a ser lo que llamamos un *Navegante*. Como un verdadero Navegante, tienes la libertad de marcar el ritmo de tu día. Imagina embarcar con tu familia o grupo de amigos en una lancha solo para ustedes, con todo el equipamiento, navegando por las aguas del sur de la isla hasta la llegada triunfal a la Isla de Campeche."
    }
  },
  {
    "id": "d2881106",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Ao invés de desembarcar nas areias lotadas, o seu Comandante ancorará em um ponto estratégico de águas calmas. Você terá o seu próprio \"deck flutuante\" para tomar sol, mergulhar com exclusividade e ouvir a sua própria música, longe da agitação.",
      "en-US": "Instead of landing on the crowded sand, your Captain will anchor at a strategic spot with calm water. You'll have your own \"floating deck\" to sunbathe, swim in private and listen to your own music, far from the crowds.",
      "es": "En lugar de desembarcar en la arena llena de gente, tu Capitán fondeará en un punto estratégico de aguas tranquilas. Tendrás tu propia \"cubierta flotante\" para tomar sol, bañarte con exclusividad y escuchar tu propia música, lejos del bullicio."
    }
  },
  {
    "id": "ac1b0587",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "Por que reservar o seu passeio com o Boatzy?",
      "en-US": "Why book your trip with Boatzy?",
      "es": "¿Por qué reservar tu paseo con Boatzy?"
    }
  },
  {
    "id": "ff82a347",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Planejar esse roteiro nunca foi tão fácil. O Boatzy foi desenhado para conectar você aos melhores barcos de Florianópolis com a mesma facilidade de reservar um hotel. Ao escolher a nossa plataforma, você garante:",
      "en-US": "Planning this trip has never been easier. Boatzy was designed to connect you with the best boats in Florianópolis as easily as booking a hotel. By choosing our platform, you get:",
      "es": "Planificar este paseo nunca fue tan fácil. Boatzy fue diseñado para conectarte con los mejores barcos de Florianópolis con la misma facilidad con que reservas un hotel. Al elegir nuestra plataforma, te aseguras:"
    }
  },
  {
    "id": "29dc3b19",
    "tipo": "lista",
    "ordenada": false,
    "itens": {
      "pt-BR": [
        "**Transparência total no preço:** O valor que aparece na sua tela é o preço final, sem taxas surpresas ou letras miúdas no momento do checkout.",
        "**Tudo sobre o barco em um só lugar:** Você tem acesso imediato às fotos da embarcação, capacidade máxima, comodidades inclusas e o perfil do dono do barco.",
        "**Calendário ao vivo:** Você pode visualizar as datas livres no exato momento da busca, pois a agenda é atualizada em tempo real.",
        "**Personalização:** Na mesma reserva, você pode adicionar serviços extras com apenas um clique, como um marinheiro experiente ou equipamentos de mergulho.",
        "**Segurança financeira:** O pagamento é 100% seguro; o seu dinheiro fica protegido pela nossa plataforma e só é repassado ao proprietário após o embarque."
      ],
      "en-US": [
        "**Fully transparent pricing:** The price on your screen is the final price, with no surprise fees or fine print at checkout.",
        "**Everything about the boat in one place:** Instant access to the boat's photos, maximum capacity, included amenities and the owner's profile.",
        "**Live calendar:** See available dates the moment you search, since schedules are updated in real time.",
        "**Customization:** In the same booking, add extra services with a single click, like an experienced deckhand or snorkeling gear.",
        "**Financial security:** Payment is 100% secure; your money is protected by our platform and only released to the owner after boarding."
      ],
      "es": [
        "**Precio totalmente transparente:** El valor que ves en pantalla es el precio final, sin tarifas sorpresa ni letra pequeña al momento del pago.",
        "**Todo sobre el barco en un solo lugar:** Accedes de inmediato a las fotos de la embarcación, capacidad máxima, comodidades incluidas y el perfil del dueño.",
        "**Calendario en vivo:** Puedes ver las fechas libres en el momento exacto de la búsqueda, porque la agenda se actualiza en tiempo real.",
        "**Personalización:** En la misma reserva, puedes agregar servicios extra con un solo clic, como un marinero experimentado o equipo de buceo.",
        "**Seguridad financiera:** El pago es 100% seguro; tu dinero queda protegido por nuestra plataforma y solo se transfiere al propietario después del embarque."
      ]
    }
  },
  {
    "id": "77fb8d2a",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "O que fazer durante o seu dia de barco?",
      "en-US": "What to do on your boat day?",
      "es": "¿Qué hacer durante tu día en barco?"
    }
  },
  {
    "id": "ffbfea21",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Ao ancorar na Ilha do Campeche, as opções são variadas:",
      "en-US": "Once anchored at Campeche Island, you have plenty of options:",
      "es": "Al fondear en la Isla de Campeche, las opciones son variadas:"
    }
  },
  {
    "id": "2e919651",
    "tipo": "lista",
    "ordenada": true,
    "itens": {
      "pt-BR": [
        "**Mergulho com Snorkel:** As águas transparentes e os costões rochosos da ilha são perfeitos para observar peixinhos coloridos, tartarugas e a rica vida marinha. Muitos barcos no Boatzy já incluem os equipamentos!",
        "**Churrasco a bordo:** Diversas lanchas disponíveis na plataforma contam com churrasqueira. Leve suas carnes e bebidas favoritas e aproveite um almoço premium em alto mar.",
        "**Trilhas Guiadas:** Se quiser pisar em terra firme, você pode desembarcar na praia e contratar os monitores ambientais locais para fazer trilhas pela Mata Atlântica e conhecer as inscrições rupestres milenares."
      ],
      "en-US": [
        "**Snorkeling:** The island's clear water and rocky shores are perfect for spotting colorful fish, turtles and rich marine life. Many boats on Boatzy already include the gear!",
        "**Barbecue on board:** Many speedboats on the platform come with a grill. Bring your favorite meats and drinks and enjoy a premium lunch out at sea.",
        "**Guided Hikes:** If you want to set foot on land, you can go ashore and hire local environmental guides for hikes through the Atlantic Forest to see the ancient rock carvings."
      ],
      "es": [
        "**Snorkel:** Las aguas transparentes y los acantilados rocosos de la isla son perfectos para observar peces de colores, tortugas y la rica vida marina. ¡Muchos barcos en Boatzy ya incluyen el equipo!",
        "**Asado a bordo:** Muchas lanchas disponibles en la plataforma tienen parrilla. Lleva tus carnes y bebidas favoritas y disfruta de un almuerzo premium en alta mar.",
        "**Senderos Guiados:** Si quieres pisar tierra firme, puedes desembarcar en la playa y contratar a los guías ambientales locales para recorrer senderos por la Mata Atlántica y conocer los milenarios grabados rupestres."
      ]
    }
  },
  {
    "id": "2096dc07",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "Dicas de Ouro para o seu passeio",
      "en-US": "Golden Tips for Your Trip",
      "es": "Consejos de Oro para tu paseo"
    }
  },
  {
    "id": "1c1ba593",
    "tipo": "lista",
    "ordenada": false,
    "itens": {
      "pt-BR": [
        "**Antecedência é fundamental:** A Ilha do Campeche é o destino número um de Floripa no verão. Acesse o Boatzy e garanta o seu barco com semanas de antecedência para os meses de dezembro a março.",
        "**Condições do vento:** O sul da ilha pode sofrer influência do vento Sul. Caso o mar não esteja favorável no dia reservado, não se preocupe! O Boatzy oferece regras de *cancelamento sem dor de cabeça* para imprevistos com o clima. Nesses casos, os passeios costumam ser redirecionados para a Baía Norte, que é super abrigada e igualmente linda.",
        "**Saia cedo:** Para aproveitar o mar mais calmo e garantir os melhores pontos de ancoragem (que são limitados pela Marinha), agende sua saída para as 9h da manhã."
      ],
      "en-US": [
        "**Book ahead:** Campeche Island is Florianópolis' number-one summer destination. Use Boatzy to secure your boat weeks in advance for December through March.",
        "**Wind conditions:** The south of the island can be affected by the southerly wind. If the sea isn't favorable on your booked day, don't worry! Boatzy offers *hassle-free cancellation* rules for bad weather. In these cases, trips are usually redirected to the North Bay, which is very sheltered and just as beautiful.",
        "**Leave early:** To enjoy calmer seas and secure the best anchoring spots (limited by the Navy), schedule your departure for 9 a.m."
      ],
      "es": [
        "**La anticipación es clave:** La Isla de Campeche es el destino número uno de Florianópolis en verano. Entra en Boatzy y asegura tu barco con semanas de anticipación para los meses de diciembre a marzo.",
        "**Condiciones del viento:** El sur de la isla puede verse afectado por el viento Sur. Si el mar no está favorable el día reservado, ¡no te preocupes! Boatzy ofrece reglas de *cancelación sin complicaciones* para imprevistos con el clima. En esos casos, los paseos suelen redirigirse a la Bahía Norte, que es muy resguardada e igual de linda.",
        "**Sal temprano:** Para aprovechar el mar más tranquilo y asegurar los mejores puntos de fondeo (que la Marina limita), programa tu salida para las 9 de la mañana."
      ]
    }
  },
  {
    "id": "6560fe38",
    "tipo": "cta",
    "titulo": {
      "pt-BR": "Pronto para viver o melhor dia do seu verão?",
      "en-US": "Ready for the best day of your summer?",
      "es": "¿Listo para vivir el mejor día de tu verano?"
    },
    "texto": {
      "pt-BR": "Acesse a busca do Boatzy, escolha a lancha que mais combina com o seu grupo e prepare-se para descobrir o Caribe Brasileiro do jeito que você merece. Boa navegação!",
      "en-US": "Head to Boatzy's search, pick the speedboat that best suits your group and get ready to discover the Brazilian Caribbean the way you deserve. Happy sailing!",
      "es": "Entra en la búsqueda de Boatzy, elige la lancha que mejor se adapte a tu grupo y prepárate para descubrir el Caribe Brasileño como mereces. ¡Buena navegación!"
    }
  }
]$json$::jsonb,
  '2026-08-16T18:32:51-03:00'
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.experiencia (
  slug, status, ordem, mostrar_na_home, regioes_pilar, destino, cidade, uf, termos_roteiros,
  imagem_capa, imagem_capa_largura, imagem_capa_altura, imagem_og, imagem_og_largura, imagem_og_altura,
  textos, blocos, publicado_em
) VALUES (
  'costa-da-lagoa', 'publicado', 2, true, ARRAY['florianopolis', 'santa-catarina']::text[],
  'Costa da Lagoa', 'Florianópolis', 'SC', ARRAY['costa da lagoa', 'lagoa da conceicao']::text[],
  '/images/passeios/costa-da-lagoa.png', 1358, 876, '/images/og/costa-da-lagoa.jpg', 1200, 630,
  $json${
  "pt-BR": {
    "titulo": "O Segredo da Costa da Lagoa: Navegando pelas Águas de Florianópolis",
    "tituloCurto": "Passeio de lancha na Costa da Lagoa",
    "resumo": "Uma vila só acessível por água, restaurantes badalados para ancorar e as águas calmas da Lagoa da Conceição — o roteiro perfeito para quem busca sossego.",
    "seoTitulo": "Passeio de Lancha na Costa da Lagoa, Florianópolis | Boatzy",
    "metaDescricao": "Roteiro de barco pela Lagoa da Conceição até a Costa da Lagoa: gastronomia, cachoeiras e a melhor forma de aproveitar as águas calmas de Florianópolis.",
    "altCapa": "Píer ao pôr do sol na Lagoa da Conceição",
    "palavrasChave": [
      "passeio de lancha",
      "Costa da Lagoa",
      "Lagoa da Conceição",
      "Florianópolis",
      "restaurantes da Costa da Lagoa",
      "aluguel de barco"
    ]
  },
  "en-US": {
    "titulo": "The Secret of Costa da Lagoa: Sailing the Waters of Florianópolis",
    "tituloCurto": "Speedboat tour to Costa da Lagoa",
    "resumo": "A village reachable only by water, popular restaurants to anchor at and the calm waters of Lagoa da Conceição — the perfect trip for anyone seeking peace and quiet.",
    "seoTitulo": "Speedboat Tour to Costa da Lagoa, Florianópolis | Boatzy",
    "metaDescricao": "A boat trip across Lagoa da Conceição to Costa da Lagoa: great food, waterfalls and the best way to enjoy Florianópolis' calm waters.",
    "altCapa": "Pier at sunset on Lagoa da Conceição",
    "palavrasChave": [
      "speedboat tour",
      "Costa da Lagoa",
      "Lagoa da Conceição",
      "Florianópolis",
      "Costa da Lagoa restaurants",
      "boat rental"
    ]
  },
  "es": {
    "titulo": "El secreto de la Costa da Lagoa: navegando por las aguas de Florianópolis",
    "tituloCurto": "Paseo en lancha por la Costa da Lagoa",
    "resumo": "Un pueblo al que solo se llega por agua, restaurantes de moda para anclar y las aguas tranquilas de la Lagoa da Conceição: el paseo perfecto para quien busca calma.",
    "seoTitulo": "Paseo en Lancha por la Costa da Lagoa, Florianópolis | Boatzy",
    "metaDescricao": "Paseo en barco por la Lagoa da Conceição hasta la Costa da Lagoa: gastronomía, cascadas y la mejor forma de disfrutar de las aguas tranquilas de Florianópolis.",
    "altCapa": "Muelle al atardecer en la Lagoa da Conceição",
    "palavrasChave": [
      "paseo en lancha",
      "Costa da Lagoa",
      "Lagoa da Conceição",
      "Florianópolis",
      "restaurantes de la Costa da Lagoa",
      "alquiler de barco"
    ]
  }
}$json$::jsonb,
  $json$[
  {
    "id": "3ff13cfc",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Nem só de mar aberto vive a cultura náutica de Florianópolis. A Lagoa da Conceição oferece uma das experiências de navegação mais charmosas e seguras da região, perfeita para quem prefere águas sem ondas e cercadas por morros cobertos de Mata Atlântica. Se você procura um roteiro que una tranquilidade, águas calmas e uma imersão na cultura local da ilha, este é o destino definitivo.",
      "en-US": "Florianópolis' boating culture isn't just about the open sea. Lagoa da Conceição offers one of the most charming and safest boating experiences in the region, perfect for those who prefer wave-free water surrounded by hills covered in Atlantic Forest. If you're looking for a trip that combines tranquility, calm water and a dive into the island's local culture, this is the place.",
      "es": "La cultura náutica de Florianópolis no vive solo del mar abierto. La Lagoa da Conceição ofrece una de las experiencias de navegación más encantadoras y seguras de la región, perfecta para quien prefiere aguas sin olas rodeadas de cerros cubiertos de Mata Atlántica. Si buscas un paseo que una tranquilidad, aguas calmas y una inmersión en la cultura local de la isla, este es el destino definitivo."
    }
  },
  {
    "id": "c390fa94",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "A Magia e a Gastronomia da Costa da Lagoa",
      "en-US": "The Magic and Food of Costa da Lagoa",
      "es": "La Magia y la Gastronomía de la Costa da Lagoa"
    }
  },
  {
    "id": "9fde9ee6",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "O grande destaque de navegar pela região central da ilha é fazer a travessia até a Costa da Lagoa, uma comunidade tradicional onde os carros não chegam. Durante a navegação, o trajeto é deslumbrante, revelando cachoeiras escondidas e mansões cinematográficas.",
      "en-US": "The highlight of boating in the center of the island is crossing to Costa da Lagoa, a traditional community that cars can't reach. The route is stunning, revealing hidden waterfalls and cinematic mansions along the way.",
      "es": "Lo más destacado de navegar por la zona central de la isla es cruzar hasta la Costa da Lagoa, una comunidad tradicional adonde no llegan los autos. El trayecto es deslumbrante y revela cascadas escondidas y mansiones de película."
    }
  },
  {
    "id": "8e8d1891",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Como o acesso a essa vila é feito exclusivamente pela água (ou por longas trilhas), a preservação e a paz do local são inigualáveis. O grande atrativo da região é a gastronomia farta e focada em frutos do mar. Ao longo da costa, os restaurantes contam com píeres particulares (conhecidos pelos locais através de números) para que você possa atracar com facilidade, descer e saborear a mais autêntica culinária da ilha.",
      "en-US": "Since the village can only be reached by water (or long hiking trails), its preservation and peace are unmatched. The area's main attraction is its generous, seafood-focused cuisine. Along the shore, restaurants have private piers (known locally by numbers) so you can dock easily, step off and enjoy the island's most authentic food.",
      "es": "Como al pueblo solo se llega por agua (o por largos senderos), su preservación y su paz son incomparables. El gran atractivo de la zona es su abundante gastronomía centrada en mariscos. A lo largo de la costa, los restaurantes tienen muelles propios (que los lugareños conocen por números) para que puedas atracar con facilidad, bajar y saborear la cocina más auténtica de la isla."
    }
  },
  {
    "id": "bff9653b",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "Sugestões de Restaurantes para Ancorar",
      "en-US": "Restaurants Worth Docking At",
      "es": "Restaurantes Recomendados para Atracar"
    }
  },
  {
    "id": "9ee56a24",
    "tipo": "lista",
    "ordenada": false,
    "itens": {
      "pt-BR": [
        "**Restaurante Cabral (Ponto 19):** Um dos mais tradicionais e renomados da região, famoso pelo seu grande deck de madeira à beira da lagoa. É o queridinho das lanchas pela sua excelente infraestrutura de atracação. Destaque para a isca de linguado, moqueca e caipirinhas caprichadas.",
        "**Ponto 16 (O Point da Cachoeira):** Se você quer conciliar gastronomia e natureza, o Ponto 16 concentra vários restaurantes deliciosos um ao lado do outro. O grande diferencial deste ponto é que, logo atrás dos restaurantes, há o acesso para uma trilha curta e fácil que leva até uma bela cachoeira.",
        "**Restaurante Coração de Mãe & Sabor da Costa:** Outras opções muito elogiadas para quem busca a clássica \"sequência de camarão\" e peixes grelhados super frescos, em um ambiente rústico e acolhedor com vista para as águas tranquilas."
      ],
      "en-US": [
        "**Restaurante Cabral (Stop 19):** One of the most traditional and renowned in the area, famous for its large wooden deck on the lagoon. It's a favorite among speedboats for its excellent docking facilities. Don't miss the fried flounder strips, moqueca and generous caipirinhas.",
        "**Stop 16 (The Waterfall Spot):** If you want to combine food and nature, Stop 16 has several delicious restaurants side by side. What sets it apart is that, right behind the restaurants, a short and easy trail leads to a beautiful waterfall.",
        "**Restaurante Coração de Mãe & Sabor da Costa:** Other highly praised options for the classic \"shrimp tasting menu\" and super-fresh grilled fish, in a rustic, cozy setting overlooking the calm water."
      ],
      "es": [
        "**Restaurante Cabral (Punto 19):** Uno de los más tradicionales y reconocidos de la zona, famoso por su gran deck de madera a orillas de la laguna. Es el preferido de las lanchas por su excelente infraestructura para atracar. Destacan los bastones de lenguado, la moqueca y las caipiriñas bien preparadas.",
        "**Punto 16 (El Punto de la Cascada):** Si quieres combinar gastronomía y naturaleza, el Punto 16 reúne varios restaurantes deliciosos uno al lado del otro. Su gran diferencial es que, justo detrás de los restaurantes, hay un sendero corto y fácil que lleva a una linda cascada.",
        "**Restaurante Coração de Mãe & Sabor da Costa:** Otras opciones muy elogiadas para quien busca la clásica \"secuencia de camarones\" y pescados a la parrilla bien frescos, en un ambiente rústico y acogedor con vista a las aguas tranquilas."
      ]
    }
  },
  {
    "id": "5ff95b43",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "O Passeio Ideal para Grupos e Esportes Aquáticos",
      "en-US": "The Ideal Trip for Groups and Water Sports",
      "es": "El Paseo Ideal para Grupos y Deportes Acuáticos"
    }
  },
  {
    "id": "e9ec7e18",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "As águas protegidas dos ventos fortes tornam a Lagoa perfeita para esportes aquáticos. É um roteiro muito procurado e ideal para grupos animados, aniversários e confraternizações. Ao planejar o seu aluguel de barco na Lagoa da Conceição, verifique na plataforma Boatzy os barcos que oferecem pranchas de Stand Up Paddle ou Wakeboard inclusas.",
      "en-US": "Sheltered from strong winds, the lagoon is perfect for water sports. It's a very popular trip, ideal for lively groups, birthdays and get-togethers. When planning your boat rental on Lagoa da Conceição, check Boatzy for boats that include stand-up paddleboards or wakeboards.",
      "es": "Las aguas protegidas de los vientos fuertes hacen de la laguna un lugar perfecto para los deportes acuáticos. Es un paseo muy buscado e ideal para grupos animados, cumpleaños y celebraciones. Al planificar el alquiler de tu barco en la Lagoa da Conceição, busca en Boatzy los barcos que incluyen tablas de stand up paddle o wakeboard."
    }
  },
  {
    "id": "8a1f493d",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "A Experiência de ser um Navegador",
      "en-US": "The Experience of Being a Navigator",
      "es": "La Experiencia de Ser un Navegante"
    }
  },
  {
    "id": "0153f8dc",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Fazer o trajeto até os restaurantes da Costa da Lagoa utilizando os barcos públicos (\"baleeiras\") costuma envolver filas e horários estritos. No entanto, ao alugar uma lancha ou pontoon particular, você assume o controle e se torna um verdadeiro Navegador. Você decide a hora de sair, onde parar para dar um mergulho refrescante e em qual píer atracar para o almoço.",
      "en-US": "Getting to the Costa da Lagoa restaurants on the public boats (\"baleeiras\") usually means lines and strict schedules. But when you rent a private speedboat or pontoon, you take control and become a true Navigator. You decide when to leave, where to stop for a refreshing swim and which pier to dock at for lunch.",
      "es": "Hacer el trayecto hasta los restaurantes de la Costa da Lagoa en los barcos públicos (\"baleeiras\") suele implicar filas y horarios estrictos. Pero al alquilar una lancha o un pontón privado, tomas el control y te conviertes en un verdadero Navegante. Tú decides la hora de salida, dónde parar para un chapuzón refrescante y en qué muelle atracar para almorzar."
    }
  },
  {
    "id": "31c4cc78",
    "tipo": "imagem",
    "url": "/images/passeios/costa-da-lagoa-01.png",
    "largura": 1756,
    "altura": 1052,
    "alt": {
      "pt-BR": "Vista aérea do canal e do píer de barcos na Lagoa da Conceição",
      "en-US": "Aerial view of the canal and boat pier on Lagoa da Conceição",
      "es": "Vista aérea del canal y del muelle de barcos en la Lagoa da Conceição"
    },
    "legenda": {}
  },
  {
    "id": "e833b3c7",
    "tipo": "porque_boatzy",
    "titulo": {
      "pt-BR": "Por que reservar o seu passeio com o Boatzy?",
      "en-US": "Why book your trip with Boatzy?",
      "es": "¿Por qué reservar tu paseo con Boatzy?"
    },
    "intro": {
      "pt-BR": "O Boatzy foi desenhado para facilitar a sua conexão com o mar. Reservar a sua embarcação conosco garante uma experiência premium do início ao fim:",
      "en-US": "Boatzy was designed to bring you closer to the sea. Booking your boat with us means a premium experience from start to finish:",
      "es": "Boatzy fue diseñado para facilitar tu conexión con el mar. Reservar tu embarcación con nosotros te asegura una experiencia premium de principio a fin:"
    }
  },
  {
    "id": "7aa64ef3",
    "tipo": "cta",
    "titulo": {
      "pt-BR": "Pronto para desbravar os segredos da Lagoa?",
      "en-US": "Ready to explore the lagoon's secrets?",
      "es": "¿Listo para descubrir los secretos de la Laguna?"
    },
    "texto": {
      "pt-BR": "Acesse a busca do Boatzy, encontre o barco perfeito para o seu grupo e prepare-se para um dia inesquecível de gastronomia e diversão!",
      "en-US": "Head to Boatzy's search, find the perfect boat for your group and get ready for an unforgettable day of food and fun!",
      "es": "Entra en la búsqueda de Boatzy, encuentra el barco perfecto para tu grupo y prepárate para un día inolvidable de gastronomía y diversión."
    }
  }
]$json$::jsonb,
  '2026-08-16T20:50:54-03:00'
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.experiencia (
  slug, status, ordem, mostrar_na_home, regioes_pilar, destino, cidade, uf, termos_roteiros,
  imagem_capa, imagem_capa_largura, imagem_capa_altura, imagem_og, imagem_og_largura, imagem_og_altura,
  textos, blocos, publicado_em
) VALUES (
  'caixa-d-aco', 'publicado', 3, true, ARRAY['florianopolis', 'santa-catarina']::text[],
  'Caixa D''Aço', 'Porto Belo', 'SC', ARRAY['caixa d', 'porto belo']::text[],
  '/images/passeios/caixa-d-aco.png', 1766, 994, '/images/og/caixa-d-aco.jpg', 1200, 630,
  $json${
  "pt-BR": {
    "titulo": "O Destino Mais Badalado do Litoral: Roteiro Náutico para o Caixa D'Aço",
    "tituloCurto": "Passeio de lancha para o Caixa D'Aço",
    "resumo": "Bares flutuantes, o clipe do Michel Teló e a experiência VIP de chegar de lancha particular ao point mais concorrido do litoral catarinense.",
    "seoTitulo": "Passeio de Lancha no Caixa D'Aço, Porto Belo | Boatzy",
    "metaDescricao": "Descubra como aproveitar a famosa enseada do Caixa D'Aço alugando uma lancha. O roteiro perfeito de festa e natureza (onde foi gravado \"Ai Se Eu Te Pego\") saindo de Floripa ou BC.",
    "altCapa": "Vista aérea da enseada do Caixa D'Aço, em Porto Belo",
    "palavrasChave": [
      "passeio de lancha",
      "Caixa D'Aço",
      "Porto Belo",
      "bares flutuantes",
      "Santa Catarina",
      "aluguel de lancha"
    ]
  },
  "en-US": {
    "titulo": "The Coast's Hottest Spot: A Boat Trip to Caixa D'Aço",
    "tituloCurto": "Speedboat tour to Caixa D'Aço",
    "resumo": "Floating bars, the Michel Teló music video and the VIP experience of arriving by private speedboat at Santa Catarina's most sought-after spot.",
    "seoTitulo": "Speedboat Tour to Caixa D'Aço, Porto Belo | Boatzy",
    "metaDescricao": "Find out how to enjoy the famous Caixa D'Aço cove by renting a speedboat. The perfect party-and-nature trip (where \"Ai Se Eu Te Pego\" was filmed), departing from Florianópolis or Balneário Camboriú.",
    "altCapa": "Aerial view of the Caixa D'Aço cove in Porto Belo",
    "palavrasChave": [
      "speedboat tour",
      "Caixa D'Aço",
      "Porto Belo",
      "floating bars",
      "Santa Catarina",
      "boat rental"
    ]
  },
  "es": {
    "titulo": "El destino más de moda del litoral: paseo náutico a Caixa D'Aço",
    "tituloCurto": "Paseo en lancha al Caixa D'Aço",
    "resumo": "Bares flotantes, el videoclip de Michel Teló y la experiencia VIP de llegar en lancha privada al lugar más concurrido del litoral de Santa Catarina.",
    "seoTitulo": "Paseo en Lancha al Caixa D'Aço, Porto Belo | Boatzy",
    "metaDescricao": "Descubre cómo disfrutar de la famosa ensenada de Caixa D'Aço alquilando una lancha. El paseo perfecto de fiesta y naturaleza (donde se grabó \"Ai Se Eu Te Pego\"), saliendo de Florianópolis o Balneário Camboriú.",
    "altCapa": "Vista aérea de la ensenada de Caixa D'Aço, en Porto Belo",
    "palavrasChave": [
      "paseo en lancha",
      "Caixa D'Aço",
      "Porto Belo",
      "bares flotantes",
      "Santa Catarina",
      "alquiler de lancha"
    ]
  }
}$json$::jsonb,
  $json$[
  {
    "id": "3eec20c7",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Se existe um lugar no litoral de Santa Catarina onde o agito se encontra perfeitamente com a natureza intocada, esse lugar é a enseada do Caixa D'Aço, localizada no município de Porto Belo.",
      "en-US": "If there's one place on the Santa Catarina coast where the buzz meets untouched nature perfectly, it's the Caixa D'Aço cove, in the town of Porto Belo.",
      "es": "Si existe un lugar en la costa de Santa Catarina donde la movida se une perfectamente con la naturaleza virgen, ese lugar es la ensenada de Caixa D'Aço, en el municipio de Porto Belo."
    }
  },
  {
    "id": "a4535dd8",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Cercada por uma Mata Atlântica exuberante e protegida dos ventos fortes, a baía de águas calmas e esmeraldas atrai embarcações de todos os tamanhos. Por estar estrategicamente posicionada, é um dos destinos mais cobiçados tanto para quem parte das marinas de Florianópolis quanto de Balneário Camboriú.",
      "en-US": "Surrounded by lush Atlantic Forest and sheltered from strong winds, the bay's calm emerald waters attract boats of every size. Thanks to its strategic location, it's one of the most sought-after destinations for those leaving from the marinas of both Florianópolis and Balneário Camboriú.",
      "es": "Rodeada de una exuberante Mata Atlántica y protegida de los vientos fuertes, la bahía de aguas tranquilas y esmeraldas atrae embarcaciones de todos los tamaños. Por su ubicación estratégica, es uno de los destinos más codiciados tanto para quienes salen de las marinas de Florianópolis como de Balneário Camboriú."
    }
  },
  {
    "id": "cc0e727e",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "A Magia dos Bares Flutuantes (E o cenário de \"Ai Se Eu Te Pego\")",
      "en-US": "The Magic of the Floating Bars (and the Setting of \"Ai Se Eu Te Pego\")",
      "es": "La Magia de los Bares Flotantes (y el escenario de \"Ai Se Eu Te Pego\")"
    }
  },
  {
    "id": "455cfdac",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "O grande charme do Caixa D'Aço são os famosos \"bares flutuantes\". É o cenário ideal para quem busca diversão, música, bons drinks e a oportunidade de socializar com dezenas de outros barcos que ancoram lado a lado durante a alta temporada.",
      "en-US": "Caixa D'Aço's big draw is its famous \"floating bars\". It's the ideal setting for anyone looking for fun, music, good drinks and the chance to mingle with dozens of other boats anchored side by side during high season.",
      "es": "El gran encanto de Caixa D'Aço son sus famosos \"bares flotantes\". Es el escenario ideal para quien busca diversión, música, buenos tragos y la oportunidad de socializar con decenas de barcos que fondean uno al lado del otro en temporada alta."
    }
  },
  {
    "id": "7bb69c64",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "A energia e o visual da enseada são tão únicos que o local foi escolhido como cenário para a gravação do clipe *\"Ai Se Eu Te Pego\"*, do cantor Michel Teló, gravado exatamente em um desses bares flutuantes e que se tornou um hit global!",
      "en-US": "The cove's energy and scenery are so unique that it was chosen as the location for Michel Teló's music video *\"Ai Se Eu Te Pego\"*, filmed right at one of these floating bars — and it became a global hit!",
      "es": "La energía y el paisaje de la ensenada son tan únicos que el lugar fue elegido para grabar el videoclip *\"Ai Se Eu Te Pego\"*, del cantante Michel Teló, filmado justamente en uno de estos bares flotantes, ¡y que se convirtió en un éxito mundial!"
    }
  },
  {
    "id": "e6658148",
    "tipo": "imagem",
    "url": "/images/passeios/caixa-d-aco-02.png",
    "largura": 1356,
    "altura": 756,
    "alt": {
      "pt-BR": "Bar flutuante com banda ao vivo e banhistas no Caixa D'Aço",
      "en-US": "Floating bar with a live band and swimmers at Caixa D'Aço",
      "es": "Bar flotante con banda en vivo y bañistas en Caixa D'Aço"
    },
    "legenda": {}
  },
  {
    "id": "de8af29f",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "A Experiência VIP: O Caixa D'Aço de Lancha",
      "en-US": "The VIP Experience: Caixa D'Aço by Speedboat",
      "es": "La Experiencia VIP: Caixa D'Aço en Lancha"
    }
  },
  {
    "id": "9d0fefdd",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "A verdadeira experiência do Caixa D'Aço só acontece na água. Ao alugar uma lancha particular, você deixa de ser apenas um espectador e se torna um verdadeiro *Navegador*.",
      "en-US": "The real Caixa D'Aço experience only happens on the water. By renting a private speedboat, you stop being just a spectator and become a true *Navigator*.",
      "es": "La verdadera experiencia de Caixa D'Aço solo ocurre en el agua. Al alquilar una lancha privada, dejas de ser un simple espectador y te conviertes en un verdadero *Navegante*."
    }
  },
  {
    "id": "35fee1a8",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Chegar de lancha permite que você ancore com segurança bem próximo à estrutura dos bares flutuantes, pedindo porções de frutos do mar e bebidas exclusivas que são entregues diretamente no deck do seu barco. Você tem a liberdade de curtir a festa no seu próprio ritmo, com a sua própria playlist tocando no sistema de som da embarcação, e mergulhar nas águas refrescantes a qualquer momento.",
      "en-US": "Arriving by speedboat lets you anchor safely right next to the floating bars and order seafood platters and exclusive drinks delivered straight to your deck. You're free to enjoy the party at your own pace, with your own playlist on the boat's sound system, and dive into the refreshing water whenever you like.",
      "es": "Llegar en lancha te permite fondear con seguridad muy cerca de los bares flotantes y pedir porciones de mariscos y bebidas exclusivas que te entregan directamente en la cubierta. Tienes la libertad de disfrutar la fiesta a tu propio ritmo, con tu playlist sonando en el equipo de audio de la embarcación, y zambullirte en las aguas refrescantes cuando quieras."
    }
  },
  {
    "id": "61975d08",
    "tipo": "lista",
    "ordenada": false,
    "itens": {
      "pt-BR": [
        "**Dica de Ouro:** O trajeto a partir de Floripa ou Balneário Camboriú já é um espetáculo à parte, passando por praias paradisíacas. Saia cedo para garantir o melhor ponto de ancoragem no Caixa D'Aço, pois a enseada costuma lotar nos finais de semana de sol.",
        "**Ideal para:** Despedidas de solteiro(a), grupos de amigos animados, confraternizações e quem busca ver e ser visto."
      ],
      "en-US": [
        "**Golden Tip:** The ride from Florianópolis or Balneário Camboriú is a show in itself, passing paradise beaches. Leave early to secure the best anchoring spot at Caixa D'Aço — the cove usually fills up on sunny weekends.",
        "**Ideal for:** Bachelor and bachelorette parties, lively groups of friends, get-togethers and anyone who wants to see and be seen."
      ],
      "es": [
        "**Consejo de Oro:** El trayecto desde Florianópolis o Balneário Camboriú ya es un espectáculo aparte, pasando por playas paradisíacas. Sal temprano para asegurar el mejor punto de fondeo en Caixa D'Aço, porque la ensenada suele llenarse los fines de semana de sol.",
        "**Ideal para:** Despedidas de soltero(a), grupos de amigos animados, celebraciones y quienes buscan ver y ser vistos."
      ]
    }
  },
  {
    "id": "82f58a99",
    "tipo": "imagem",
    "url": "/images/passeios/caixa-d-aco-01.png",
    "largura": 914,
    "altura": 1030,
    "alt": {
      "pt-BR": "Dezenas de barcos ancorados lado a lado na enseada do Caixa D'Aço",
      "en-US": "Dozens of boats anchored side by side in the Caixa D'Aço cove",
      "es": "Decenas de barcos fondeados uno al lado del otro en la ensenada de Caixa D'Aço"
    },
    "legenda": {}
  },
  {
    "id": "6afe1138",
    "tipo": "porque_boatzy",
    "titulo": {
      "pt-BR": "Por que escolher o Boatzy para essa aventura?",
      "en-US": "Why choose Boatzy for this adventure?",
      "es": "¿Por qué elegir Boatzy para esta aventura?"
    },
    "intro": {
      "pt-BR": "Planejar o seu roteiro para o Caixa D'Aço precisa ser tão relaxante quanto o passeio em si. Ao utilizar a plataforma Boatzy, você garante a melhor experiência de reserva do mercado:",
      "en-US": "Planning your Caixa D'Aço trip should be as relaxing as the trip itself. With Boatzy, you get the best booking experience on the market:",
      "es": "Planificar tu paseo a Caixa D'Aço tiene que ser tan relajante como el paseo en sí. Con Boatzy, te aseguras la mejor experiencia de reserva del mercado:"
    }
  },
  {
    "id": "830874f4",
    "tipo": "cta",
    "titulo": {
      "pt-BR": "Pronto para viver o auge do verão catarinense?",
      "en-US": "Ready to experience the height of summer in Santa Catarina?",
      "es": "¿Listo para vivir lo mejor del verano catarinense?"
    },
    "texto": {
      "pt-BR": "Acesse a busca do Boatzy, reserve a lancha ideal para a sua tripulação e prepare-se para um dia inesquecível no Caixa D'Aço!",
      "en-US": "Head to Boatzy's search, book the right speedboat for your crew and get ready for an unforgettable day at Caixa D'Aço!",
      "es": "Entra en la búsqueda de Boatzy, reserva la lancha ideal para tu tripulación y prepárate para un día inolvidable en Caixa D'Aço."
    }
  }
]$json$::jsonb,
  '2026-08-16T20:50:54-03:00'
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.experiencia (
  slug, status, ordem, mostrar_na_home, regioes_pilar, destino, cidade, uf, termos_roteiros,
  imagem_capa, imagem_capa_largura, imagem_capa_altura, imagem_og, imagem_og_largura, imagem_og_altura,
  textos, blocos, publicado_em
) VALUES (
  'praia-do-tingua', 'publicado', 4, true, ARRAY['florianopolis', 'santa-catarina']::text[],
  'Praia do Tinguá', 'Governador Celso Ramos', 'SC', ARRAY['tingua']::text[],
  '/images/passeios/praia-do-tingua.png', 1916, 1376, '/images/og/praia-do-tingua.jpg', 1200, 630,
  $json${
  "pt-BR": {
    "titulo": "O Refúgio Exclusivo dos Barcos: A Magia da Praia do Tinguá",
    "tituloCurto": "Passeio de lancha para a Praia do Tinguá",
    "resumo": "Acesso terrestre difícil torna essa enseada praticamente exclusiva para quem chega de barco — mar liso, gastronomia à beira-mar e pouca gente.",
    "seoTitulo": "Passeio de Lancha na Praia do Tinguá (SC) | Boatzy",
    "metaDescricao": "Descubra por que a Praia do Tinguá, em Governador Celso Ramos, é o destino mais desejado e o ponto de encontro perfeito para lanchas no verão catarinense.",
    "altCapa": "Vista aérea da Praia do Tinguá, em Governador Celso Ramos, cercada de lanchas",
    "palavrasChave": [
      "passeio de lancha",
      "Praia do Tinguá",
      "Governador Celso Ramos",
      "praia de barco",
      "Santa Catarina",
      "aluguel de barco"
    ]
  },
  "en-US": {
    "titulo": "A Boaters-Only Hideaway: The Magic of Praia do Tinguá",
    "tituloCurto": "Speedboat tour to Tinguá Beach",
    "resumo": "Hard to reach by land, this cove is practically reserved for those who arrive by boat — calm sea, seaside dining and few crowds.",
    "seoTitulo": "Speedboat Tour to Tinguá Beach (Brazil) | Boatzy",
    "metaDescricao": "Find out why Tinguá Beach, in Governador Celso Ramos, is the most coveted destination and the perfect meeting point for speedboats in Santa Catarina's summer.",
    "altCapa": "Aerial view of Tinguá Beach in Governador Celso Ramos, surrounded by speedboats",
    "palavrasChave": [
      "speedboat tour",
      "Tinguá Beach",
      "Governador Celso Ramos",
      "boat-only beach",
      "Santa Catarina",
      "boat rental"
    ]
  },
  "es": {
    "titulo": "El refugio exclusivo de los barcos: la magia de la Praia do Tinguá",
    "tituloCurto": "Paseo en lancha a la Playa de Tinguá",
    "resumo": "El difícil acceso por tierra hace que esta ensenada sea prácticamente exclusiva para quien llega en barco: mar calmo, gastronomía frente al mar y poca gente.",
    "seoTitulo": "Paseo en Lancha a la Playa de Tinguá (SC) | Boatzy",
    "metaDescricao": "Descubre por qué la Playa de Tinguá, en Governador Celso Ramos, es el destino más deseado y el punto de encuentro perfecto para las lanchas en el verano catarinense.",
    "altCapa": "Vista aérea de la Playa de Tinguá, en Governador Celso Ramos, rodeada de lanchas",
    "palavrasChave": [
      "paseo en lancha",
      "Playa de Tinguá",
      "Governador Celso Ramos",
      "playa para barcos",
      "Santa Catarina",
      "alquiler de barco"
    ]
  }
}$json$::jsonb,
  $json$[
  {
    "id": "13c519a7",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Se você procura o ponto de encontro mais cobiçado e vibrante do verão catarinense, prepare-se para conhecer a Praia do Tinguá. Localizada estrategicamente no município de Governador Celso Ramos, a poucos minutos de navegação ao norte da Ilha de Santa Catarina, essa enseada é o cenário perfeito para quem deseja unir natureza deslumbrante e muita diversão na água.",
      "en-US": "If you're looking for the most coveted and vibrant meeting point of the Santa Catarina summer, get ready to meet Tinguá Beach. Strategically located in Governador Celso Ramos, just a few minutes by boat north of Santa Catarina Island, this cove is the perfect setting for combining stunning nature with plenty of fun on the water.",
      "es": "Si buscas el punto de encuentro más codiciado y animado del verano catarinense, prepárate para conocer la Playa de Tinguá. Ubicada estratégicamente en el municipio de Governador Celso Ramos, a pocos minutos de navegación al norte de la Isla de Santa Catarina, esta ensenada es el escenario perfecto para unir una naturaleza deslumbrante con mucha diversión en el agua."
    }
  },
  {
    "id": "399aaf44",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "O \"Clube Privado\" ao Ar Livre",
      "en-US": "An Open-Air \"Private Club\"",
      "es": "El \"Club Privado\" al Aire Libre"
    }
  },
  {
    "id": "747bbcc4",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "O que torna a Praia do Tinguá tão especial é a sua geografia. Com um acesso por via terrestre extremamente difícil e restrito, ela funciona, na prática, como uma praia \"exclusiva\" para quem chega pelo mar. Durante a alta temporada, a enseada se transforma em um verdadeiro desfile de lanchas e iates, atraindo embarcações não apenas de Florianópolis, mas de toda a região costeira.",
      "en-US": "What makes Tinguá Beach so special is its geography. With extremely difficult and restricted access by land, it works in practice as an \"exclusive\" beach for those arriving by sea. In high season, the cove becomes a parade of speedboats and yachts, drawing boats not only from Florianópolis but from the whole coastal region.",
      "es": "Lo que hace tan especial a la Playa de Tinguá es su geografía. Con un acceso por tierra extremadamente difícil y restringido, funciona en la práctica como una playa \"exclusiva\" para quien llega por mar. En temporada alta, la ensenada se transforma en un verdadero desfile de lanchas y yates, que atrae embarcaciones no solo de Florianópolis sino de toda la región costera."
    }
  },
  {
    "id": "a5be5d24",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "A grande vantagem deste destino é a sua proteção natural fenomenal contra os ventos fortes dos quadrantes Norte e Nordeste. O resultado? Um mar incrivelmente liso, semelhante a uma enorme piscina natural de águas calmas e transparentes. É o local perfeito para ancorar com total segurança, estender o seu tapete flutuante na água, ligar o sistema de som do barco e curtir o dia com os amigos sob o sol.",
      "en-US": "This destination's big advantage is its phenomenal natural shelter from strong northerly and northeasterly winds. The result? Incredibly flat water, like a huge natural pool with calm, clear water. It's the perfect spot to anchor in total safety, roll out your floating mat, turn on the boat's sound system and enjoy the day in the sun with friends.",
      "es": "La gran ventaja de este destino es su fenomenal protección natural contra los vientos fuertes del Norte y del Noreste. ¿El resultado? Un mar increíblemente liso, como una enorme piscina natural de aguas tranquilas y transparentes. Es el lugar perfecto para fondear con total seguridad, extender tu alfombra flotante en el agua, encender el equipo de audio del barco y disfrutar del día al sol con los amigos."
    }
  },
  {
    "id": "ef98b5da",
    "tipo": "imagem",
    "url": "/images/passeios/praia-do-tingua-01.png",
    "largura": 858,
    "altura": 914,
    "alt": {
      "pt-BR": "Barcos ancorados em águas calmas ao amanhecer na Praia do Tinguá",
      "en-US": "Boats anchored in calm water at dawn at Tinguá Beach",
      "es": "Barcos fondeados en aguas tranquilas al amanecer en la Playa de Tinguá"
    },
    "legenda": {}
  },
  {
    "id": "8a0bf4ac",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "Gastronomia e Estrutura à Beira-Mar",
      "en-US": "Beachfront Food and Facilities",
      "es": "Gastronomía e Infraestructura Frente al Mar"
    }
  },
  {
    "id": "ac2b2f88",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Além do clima de festa e relaxamento nos barcos, a Praia do Tinguá oferece excelentes opções de comodidade. Você pode combinar com o seu Comandante uma parada estratégica nos restaurantes localizados na areia, que costumam oferecer serviço de trapiche para facilitar o desembarque. Há também embarcações de apoio que circulam pela baía vendendo gelo, drinks e petiscos entregues diretamente no deck da sua lancha.",
      "en-US": "Beyond the party and relaxation on board, Tinguá Beach offers excellent amenities. You can arrange with your Captain a stop at the restaurants on the sand, which usually have a jetty to make landing easy. There are also support boats circling the bay selling ice, drinks and snacks delivered straight to your deck.",
      "es": "Además del clima de fiesta y relax en los barcos, la Playa de Tinguá ofrece excelentes comodidades. Puedes acordar con tu Capitán una parada estratégica en los restaurantes de la playa, que suelen tener muelle para facilitar el desembarque. También hay embarcaciones de apoyo que recorren la bahía vendiendo hielo, tragos y bocadillos que te entregan directamente en la cubierta de tu lancha."
    }
  },
  {
    "id": "285c9aa6",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "Assuma o Leme: Seja um Navegador",
      "en-US": "Take the Helm: Be a Navigator",
      "es": "Toma el Timón: Sé un Navegante"
    }
  },
  {
    "id": "c8080422",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Ao alugar um barco particular, você deixa de ser apenas um turista e assume o papel de um verdadeiro Navegador. Você tem total liberdade para ditar o ritmo do passeio: seja para chegar cedinho e garantir o melhor ponto de ancoragem, fazer um belo churrasco a bordo na hora do almoço (basta buscar no Boatzy por barcos com churrasqueira inclusa) ou simplesmente brindar no final da tarde com o seu grupo.",
      "en-US": "When you rent a private boat, you stop being just a tourist and take on the role of a true Navigator. You're completely free to set the pace: arrive early to grab the best anchoring spot, have a barbecue on board at lunchtime (just search Boatzy for boats with a grill) or simply toast with your group in the late afternoon.",
      "es": "Al alquilar un barco privado, dejas de ser un simple turista y asumes el papel de un verdadero Navegante. Tienes total libertad para marcar el ritmo del paseo: llegar temprano para asegurar el mejor punto de fondeo, hacer un buen asado a bordo a la hora del almuerzo (solo busca en Boatzy barcos con parrilla) o simplemente brindar al final de la tarde con tu grupo."
    }
  },
  {
    "id": "2bbd0927",
    "tipo": "porque_boatzy",
    "titulo": {
      "pt-BR": "Por que escolher o Boatzy?",
      "en-US": "Why choose Boatzy?",
      "es": "¿Por qué elegir Boatzy?"
    },
    "intro": {
      "pt-BR": "O Boatzy foi desenhado para facilitar a sua conexão com o mar. Planejar a sua ida ao Tinguá pela nossa plataforma garante:",
      "en-US": "Boatzy was designed to bring you closer to the sea. Planning your Tinguá trip on our platform means:",
      "es": "Boatzy fue diseñado para facilitar tu conexión con el mar. Planificar tu ida a Tinguá con nuestra plataforma te asegura:"
    }
  },
  {
    "id": "be3543ea",
    "tipo": "cta",
    "titulo": {
      "pt-BR": "Pronto para viver o auge do verão catarinense?",
      "en-US": "Ready to experience the height of summer in Santa Catarina?",
      "es": "¿Listo para vivir lo mejor del verano catarinense?"
    },
    "texto": {
      "pt-BR": "Acesse a busca do Boatzy, reserve a lancha ideal para a sua tripulação e prepare-se para um dia inesquecível na Praia do Tinguá!",
      "en-US": "Head to Boatzy's search, book the right speedboat for your crew and get ready for an unforgettable day at Tinguá Beach!",
      "es": "Entra en la búsqueda de Boatzy, reserva la lancha ideal para tu tripulación y prepárate para un día inolvidable en la Playa de Tinguá."
    }
  }
]$json$::jsonb,
  '2026-08-16T20:50:54-03:00'
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.experiencia (
  slug, status, ordem, mostrar_na_home, regioes_pilar, destino, cidade, uf, termos_roteiros,
  imagem_capa, imagem_capa_largura, imagem_capa_altura, imagem_og, imagem_og_largura, imagem_og_altura,
  textos, blocos, publicado_em
) VALUES (
  'praia-de-palmas', 'publicado', 5, true, ARRAY['florianopolis', 'santa-catarina']::text[],
  'Praia de Palmas', 'Governador Celso Ramos', 'SC', ARRAY['palmas']::text[],
  '/images/passeios/praia-de-palmas.png', 1242, 826, '/images/og/praia-de-palmas.jpg', 1200, 630,
  $json${
  "pt-BR": {
    "titulo": "Águas de Padrão Internacional: Navegando pela Praia e Ilha de Palmas",
    "tituloCurto": "Passeio de lancha para Palmas",
    "resumo": "Selo \"Bandeira Azul\", águas cristalinas e mergulho de snorkel: conheça a ilha que carrega o padrão internacional de qualidade mais cobiçado do litoral.",
    "seoTitulo": "Passeio de Lancha em Palmas, Gov. Celso Ramos | Boatzy",
    "metaDescricao": "Explore a Ilha de Palmas de barco. Um roteiro focado em natureza preservada e mergulho em águas cristalinas na mesma baía da Praia de Palmas, com padrão Bandeira Azul.",
    "altCapa": "Vista aérea da Praia de Palmas, em Governador Celso Ramos",
    "palavrasChave": [
      "passeio de lancha",
      "Praia de Palmas",
      "Ilha de Palmas",
      "Bandeira Azul",
      "Governador Celso Ramos",
      "snorkel em Santa Catarina"
    ]
  },
  "en-US": {
    "titulo": "World-Class Waters: Sailing Praia and Ilha de Palmas",
    "tituloCurto": "Speedboat tour to Palmas",
    "resumo": "A \"Blue Flag\" award, crystal-clear water and snorkeling: meet the island that holds the coast's most coveted international quality standard.",
    "seoTitulo": "Speedboat Tour to Palmas, Gov. Celso Ramos | Boatzy",
    "metaDescricao": "Explore Palmas Island by boat. A trip focused on pristine nature and swimming in crystal-clear water in the same bay as Palmas Beach, with Blue Flag standards.",
    "altCapa": "Aerial view of Palmas Beach in Governador Celso Ramos",
    "palavrasChave": [
      "speedboat tour",
      "Palmas Beach",
      "Palmas Island",
      "Blue Flag",
      "Governador Celso Ramos",
      "snorkeling in Santa Catarina"
    ]
  },
  "es": {
    "titulo": "Aguas de nivel internacional: navegando por la Praia y la Ilha de Palmas",
    "tituloCurto": "Paseo en lancha a Palmas",
    "resumo": "Sello \"Bandera Azul\", aguas cristalinas y snorkel: conoce la isla que ostenta el estándar internacional de calidad más codiciado del litoral.",
    "seoTitulo": "Paseo en Lancha a Palmas, Gov. Celso Ramos | Boatzy",
    "metaDescricao": "Explora la Isla de Palmas en barco. Un paseo centrado en la naturaleza preservada y el baño en aguas cristalinas en la misma bahía de la Playa de Palmas, con estándar Bandera Azul.",
    "altCapa": "Vista aérea de la Playa de Palmas, en Governador Celso Ramos",
    "palavrasChave": [
      "paseo en lancha",
      "Playa de Palmas",
      "Isla de Palmas",
      "Bandera Azul",
      "Governador Celso Ramos",
      "snorkel en Santa Catarina"
    ]
  }
}$json$::jsonb,
  $json$[
  {
    "id": "97caa777",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Para quem deseja fugir do trânsito intenso e mergulhar em um cenário de natureza intocada, a Ilha de Palmas, em Governador Celso Ramos, é a experiência definitiva. Localizada bem de frente para a extensa e famosa Praia de Palmas, a ilha é um verdadeiro santuário ecológico no litoral catarinense e parada obrigatória para quem busca excelência náutica.",
      "en-US": "For those who want to escape heavy traffic and dive into untouched nature, Palmas Island, in Governador Celso Ramos, is the ultimate experience. Right in front of the long, famous Palmas Beach, the island is a true ecological sanctuary on the Santa Catarina coast and a must-stop for anyone seeking boating excellence.",
      "es": "Para quien quiere huir del tránsito intenso y sumergirse en un escenario de naturaleza virgen, la Isla de Palmas, en Governador Celso Ramos, es la experiencia definitiva. Ubicada justo frente a la extensa y famosa Playa de Palmas, la isla es un verdadero santuario ecológico en la costa catarinense y parada obligatoria para quien busca excelencia náutica."
    }
  },
  {
    "id": "696a569f",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "O Selo Bandeira Azul e as Águas Cristalinas",
      "en-US": "The Blue Flag Award and Crystal-Clear Water",
      "es": "El Sello Bandera Azul y las Aguas Cristalinas"
    }
  },
  {
    "id": "ebcc8d29",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Um detalhe fascinante sobre essa região é a excepcional qualidade do seu mar. A Praia de Palmas, logo em frente à ilha, já ostentou o rigoroso selo internacional \"Bandeira Azul\". Essa é uma das certificações ambientais mais cobiçadas do mundo, atestando a altíssima pureza, segurança e a balneabilidade da água.",
      "en-US": "A fascinating detail about this area is the exceptional quality of its sea. Palmas Beach, right across from the island, has held the strict international \"Blue Flag\" award. It's one of the most coveted environmental certifications in the world, attesting to the water's purity, safety and suitability for swimming.",
      "es": "Un detalle fascinante de esta región es la excepcional calidad de su mar. La Playa de Palmas, justo frente a la isla, ya ostentó el riguroso sello internacional \"Bandera Azul\". Es una de las certificaciones ambientales más codiciadas del mundo, que acredita la altísima pureza, seguridad y aptitud del agua para el baño."
    }
  },
  {
    "id": "5aaccf1b",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Na prática, navegar e ancorar ao redor da Ilha de Palmas significa mergulhar nessas exatas águas cristalinas, compartilhando a mesma baía de padrão internacional. É uma garantia de que o seu banho de mar será feito em um dos ambientes mais preservados de todo o Sul do Brasil.",
      "en-US": "In practice, sailing and anchoring around Palmas Island means swimming in that same crystal-clear water, sharing the same world-class bay. It's a guarantee that your swim will be in one of the best-preserved environments in all of southern Brazil.",
      "es": "En la práctica, navegar y fondear alrededor de la Isla de Palmas significa bañarse en esas mismas aguas cristalinas, compartiendo la misma bahía de estándar internacional. Es la garantía de que tu baño de mar será en uno de los ambientes más preservados de todo el sur de Brasil."
    }
  },
  {
    "id": "9c3b9cad",
    "tipo": "titulo",
    "nivel": 2,
    "texto": {
      "pt-BR": "A Verdadeira Experiência de um Navegador",
      "en-US": "The True Navigator Experience",
      "es": "La Verdadera Experiencia de un Navegante"
    }
  },
  {
    "id": "b6afff73",
    "tipo": "paragrafo",
    "texto": {
      "pt-BR": "Sair da posição de turista e se tornar um Navegador ao alugar um barco particular permite que você explore os recantos mais escondidos desta ilha desabitada. Você foge da lotação das areias e ganha o seu próprio deck flutuante privativo. É o local perfeito para praticar snorkel, observar a rica vida marinha entre os costões rochosos e curtir a tranquilidade ouvindo apenas o som do mar.",
      "en-US": "Going from tourist to Navigator by renting a private boat lets you explore the most hidden corners of this uninhabited island. You escape the crowded sand and get your own private floating deck. It's the perfect spot for snorkeling, watching the rich marine life among the rocky shores and enjoying the peace with nothing but the sound of the sea.",
      "es": "Dejar de ser turista y convertirte en Navegante al alquilar un barco privado te permite explorar los rincones más escondidos de esta isla deshabitada. Escapas de las playas llenas y tienes tu propia cubierta flotante privada. Es el lugar perfecto para hacer snorkel, observar la rica vida marina entre los acantilados rocosos y disfrutar de la tranquilidad escuchando solo el sonido del mar."
    }
  },
  {
    "id": "e3c74d89",
    "tipo": "porque_boatzy",
    "titulo": {
      "pt-BR": "Por que escolher o Boatzy?",
      "en-US": "Why choose Boatzy?",
      "es": "¿Por qué elegir Boatzy?"
    },
    "intro": {
      "pt-BR": "Planejar o seu roteiro para a Ilha de Palmas precisa ser tão relaxante quanto o passeio em si. Ao utilizar a plataforma Boatzy, você garante a melhor experiência de reserva do mercado:",
      "en-US": "Planning your Palmas Island trip should be as relaxing as the trip itself. With Boatzy, you get the best booking experience on the market:",
      "es": "Planificar tu paseo a la Isla de Palmas tiene que ser tan relajante como el paseo en sí. Con Boatzy, te aseguras la mejor experiencia de reserva del mercado:"
    }
  },
  {
    "id": "b405499d",
    "tipo": "cta",
    "titulo": {
      "pt-BR": "Pronto para desbravar águas de padrão internacional?",
      "en-US": "Ready to explore world-class waters?",
      "es": "¿Listo para descubrir aguas de estándar internacional?"
    },
    "texto": {
      "pt-BR": "Acesse a busca do Boatzy, encontre o barco perfeito para o seu grupo e prepare-se para um dia inesquecível de conexão com a natureza!",
      "en-US": "Head to Boatzy's search, find the perfect boat for your group and get ready for an unforgettable day connecting with nature!",
      "es": "Entra en la búsqueda de Boatzy, encuentra el barco perfecto para tu grupo y prepárate para un día inolvidable de conexión con la naturaleza."
    }
  }
]$json$::jsonb,
  '2026-08-16T20:50:54-03:00'
) ON CONFLICT (slug) DO NOTHING;

COMMIT;
