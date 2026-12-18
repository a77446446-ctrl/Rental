/**
 * Генератор лёгких информационных SEO-страниц в стиле eco-gorniy.ru.
 * Все посадочные страницы объединяют смежные запросы без дублей и ведут на главную страницу.
 */

const { escapeHtml } = require('../utils/html');

const SEO_LANDINGS = [
  {
    slug: 'baza-otdyha-v-podmoskove',
    path: '/baza-otdyha-v-podmoskove/',
    navLabel: 'База отдыха в Подмосковье',
    kicker: 'Отдых в Московской области',
    title: 'База отдыха в Подмосковье — цены, домики и условия | eco-gorniy.ru',
    h1: 'База отдыха в Подмосковье',
    description: 'База отдыха в Подмосковье (д. Пашуково): домики для отдыха с семьёй и детьми, лес и озеро рядом, баня, мангал и честные цены. Выбор дат на главной странице.',
    lead: 'Спокойная база отдыха в Богородском округе Подмосковья (д. Пашуково, Горный проезд) — всего около 40 км от Москвы. Уютные домики с панорамными окнами, зелёная территория, лес и озеро рядом. Подойдёт для выходных вдвоём, семейного отдыха с детьми и перезагрузки на природе.',
    leftTitle: 'Что входит и кому подойдёт',
    highlights: [
      'Отдельные уютные домики в тихом месте без городской суеты — отличный формат, если вы ищете дом отдыха в Подмосковье.',
      'Удобно для спокойного отдыха с детьми в Подмосковье: закрытая природа вокруг, свежий воздух, прогулки у леса и озера.',
      'Прямое бронирование без комиссий посредников: вы сразу видите свободные даты и предварительный расчёт стоимости.',
      'Возможность выбрать подходящий вариант по бюджету — акции и актуальные цены на отдых в Подмосковье недорого видны в календаре на главной странице.',
      'На территории доступны беседка, мангальная зона, тёплые вечера у костра и баня (сауна) по запросу.',
    ],
    faqTitle: 'Частые вопросы',
    faqs: [
      {
        q: 'Где находится база отдыха и как далеко от Москвы?',
        a: 'Московская область, Богородский городской округ, д. Пашуково, Горный проезд — примерно 40 км от МКАД.',
      },
      {
        q: 'Можно ли приехать с семьёй и детьми?',
        a: 'Да, формат домиков хорошо подходит для семейного отдыха на природе. Уточнить вместимость конкретного домика можно на главной странице.',
      },
      {
        q: 'Как узнать актуальную стоимость и свободные даты?',
        a: 'На главной странице работает онлайн-календарь свободных дат, акций и расчёта стоимости за выбранный период.',
      },
    ],
    priority: '0.8',
    changefreq: 'weekly',
  },
  {
    slug: 'baza-otdyha-u-ozera',
    path: '/baza-otdyha-u-ozera/',
    navLabel: 'База отдыха у озера в лесу',
    kicker: 'Природа, лес и озеро',
    title: 'База отдыха у озера в лесу в Подмосковье — цены | eco-gorniy.ru',
    h1: 'База отдыха у озера в лесу',
    description: 'База отдыха у озера в лесу в Подмосковье (д. Пашуково). Тихие домики с панорамным видом на природу, свежий воздух, беседка и мангал. Заявка онлайн.',
    lead: 'Если хочется сменить ритм города на тишину хвойного и смешанного леса, свежий воздух и близость воды, приезжайте в д. Пашуково. Домики расположены на природе рядом с лесом и озером — с панорамными окнами, мангалом и уютной зоной отдыха.',
    leftTitle: 'Особенности отдыха в лесу у озера',
    highlights: [
      'Панорамные окна с видом на лес и естественный свет в любое время года.',
      'Свежий воздух, пение птиц и тишина — комфортный формат для отдыха у озера в Подмосковье.',
      'Простор для вечернего отдыха: беседка, костровая и мангальная зоны для ужинов на природе.',
      'Внутри домиков предусмотрены удобства для круглогодичного проживания, а для желающих — баня и дополнительные услуги.',
      'Быстрое онлайн-бронирование через главную страницу без лишних звонков.',
    ],
    faqTitle: 'Частые вопросы',
    faqs: [
      {
        q: 'Есть ли рядом озеро и лес для прогулок?',
        a: 'Да, база отдыха находится в окружении леса рядом с озером — отличное место для неспешных прогулок и фото на природе.',
      },
      {
        q: 'Подходят ли домики для отдыха зимой и в межсезонье?',
        a: 'Да, домики рассчитаны на круглогодичный отдых в лесу в Подмосковье.',
      },
      {
        q: 'Можно ли пожарить шашлык и посидеть у костра?',
        a: 'Да, на территории есть мангальная зона и беседка. Подробности по каждому домику доступны на главной странице.',
      },
    ],
    priority: '0.8',
    changefreq: 'weekly',
  },
  {
    slug: 'arenda-doma-v-podmoskove-posutochno',
    path: '/arenda-doma-v-podmoskove-posutochno/',
    navLabel: 'Аренда дома посуточно',
    kicker: 'Посуточное бронирование',
    title: 'Аренда дома в Подмосковье посуточно — цены и бронь | eco-gorniy.ru',
    h1: 'Аренда дома в Подмосковье посуточно',
    description: 'Снять дом в Подмосковье посуточно напрямую у базы отдыха eco-gorniy.ru (д. Пашуково). Домики у озера, баня и сауна, мангал, календарь дат онлайн.',
    lead: 'Прямая аренда дома в Подмосковье посуточно на базе отдыха в д. Пашуково (Богородский округ). Выбирайте свободные даты в онлайн-календаре, отмечайте дополнительные услуги (например, баню или сауну) и оставляйте заявку напрямую без посредников.',
    leftTitle: 'Условия посуточной аренды',
    highlights: [
      'Снять дом в Подмосковье посуточно можно как на выходные (пятница–воскресенье), так и на будни или несколько дней.',
      'Прозрачный расчёт цены сразу на сайте: стоимость зависит от выбранных дат, дня недели, числа гостей и доп. услуг.',
      'Доступны домики с удобствами и возможностью заказать баню или сауну для полноценного расслабления.',
      'Быстрая связь с администратором через встроенный чат на сайте, по телефону или в мессенджере.',
      'Честные условия без скрытых комиссий: бронирование подтверждается напрямую.',
    ],
    faqTitle: 'Частые вопросы',
    faqs: [
      {
        q: 'Во сколько заезд и выезд?',
        a: 'Стандартные правила заезда и выезда отображаются на главной странице в блоке оформления заявки (обычно заезд с 16:00, выезд до 14:00 по МСК).',
      },
      {
        q: 'Можно ли снять дом с баней или сауной?',
        a: 'Да, баня/сауна и другие дополнительные услуги выбираются при оформлении заявки на главной странице (наличие уточняется для конкретного домика).',
      },
      {
        q: 'Как забронировать нужные даты?',
        a: 'Перейдите на главную страницу, выберите свободные даты в календаре, укажите количество гостей и отправьте заявку.',
      },
    ],
    priority: '0.8',
    changefreq: 'weekly',
  },
  {
    slug: 'arenda-doma-v-schelkovo',
    path: '/arenda-doma-v-schelkovo/',
    navLabel: 'Рядом со Щёлково и Ногинском',
    kicker: 'Богородский округ, д. Пашуково',
    title: 'Аренда дома рядом со Щёлково и Ногинском | eco-gorniy.ru',
    h1: 'Аренда дома рядом со Щёлково и Ногинском',
    description: 'Аренда дома рядом со Щёлково и Ногинском в д. Пашуково (Богородский округ). Уютные домики в лесу у озера, баня, мангал и быстрый выезд из города.',
    lead: 'Ищете, где отдохнуть рядом со Щёлково или Ногинском? Наша база отдыха расположена в деревне Пашуково (Богородский городской округ, Горный проезд) — удобно добираться на автомобиле из Щёлково, Ногинска и Москвы на выходные или праздники.',
    leftTitle: 'Почему удобно приехать к нам',
    highlights: [
      'Близкое расположение для жителей Щёлково, Ногинска и восточного направления Подмосковья.',
      'Вместо городской квартиры — отдельный домик в лесу у озера с панорамными окнами и тишиной.',
      'Есть парковка, Wi-Fi, мангальная зона, беседка и возможность посетить баню.',
      'Не нужно тратить полдня на дорогу: можно выехать после работы в пятницу и уже вечером отдыхать на природе.',
      'Точные координаты, карта проезда и календарь свободных дат доступны на главной странице.',
    ],
    faqTitle: 'Частые вопросы',
    faqs: [
      {
        q: 'Точный адрес базы отдыха?',
        a: 'Московская область, Богородский городской округ, д. Пашуково, Горный проезд.',
      },
      {
        q: 'Удобно ли добираться из Щёлково и Ногинска?',
        a: 'Да, деревня Пашуково находится поблизости от Щёлково и Ногинска — маршрут удобно построить прямо по карте в разделе «Контакты» на главной странице.',
      },
      {
        q: 'Есть ли парковка для гостей?',
        a: 'Да, для гостей базы отдыха предусмотрена парковка рядом с территорией домиков.',
      },
    ],
    priority: '0.8',
    changefreq: 'weekly',
  },
];

const SEO_REDIRECTS = {
  '/otdyh-v-podmoskove-nedorogo': '/baza-otdyha-v-podmoskove/',
  '/otdyh-v-podmoskove-nedorogo/': '/baza-otdyha-v-podmoskove/',
  '/otdyh-s-detmi-v-podmoskove': '/baza-otdyha-v-podmoskove/',
  '/otdyh-s-detmi-v-podmoskove/': '/baza-otdyha-v-podmoskove/',
  '/baza-otdyha-v-lesu': '/baza-otdyha-u-ozera/',
  '/baza-otdyha-v-lesu/': '/baza-otdyha-u-ozera/',
};

function findLandingByPath(reqPath) {
  const clean = String(reqPath || '').replace(/\/+$/, '');
  return SEO_LANDINGS.find((item) => `/${item.slug}` === clean) || null;
}

function getRedirectTarget(reqPath) {
  const raw = String(reqPath || '');
  return SEO_REDIRECTS[raw] || null;
}

function formatPriceHint(minPrice) {
  const n = Number(minPrice);
  if (!Number.isFinite(n) || n <= 0) {
    return 'Актуальные цены и выбор на главной странице';
  }
  return `от ${Math.round(n).toLocaleString('ru-RU')} ₽ / сутки`;
}

function renderSeoLandingHtml(landing, context = {}) {
  const domain = String(context.domain || 'https://eco-gorniy.ru').replace(/\/+$/, '');
  const brandName = String(context.brandName || 'ЭКО Горный').trim();
  const logoUrl = String(context.logoUrl || '').trim();
  const checkIn = String(context.checkInTime || '16:00').trim();
  const checkOut = String(context.checkOutTime || '14:00').trim();
  const phone = String(context.phone || '').trim();
  const address = String(context.address || 'Московская область, Богородский городской округ, д. Пашуково, Горный проезд').trim();
  const metrikaId = String(context.metrikaId || '114026887').replace(/\D/g, '') || '114026887';
  const verification = String(context.verification || '').trim();
  const priceHint = formatPriceHint(context.minPrice);
  const canonicalUrl = `${domain}${landing.path}`;

  const brandInitials = brandName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || 'EG';

  const brandMarkHtml = logoUrl
    ? `<img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(brandName)}">`
    : escapeHtml(brandInitials);

  const highlightsHtml = landing.highlights
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join('\n          ');

  const faqsHtml = landing.faqs
    .map((faq) => `
          <div class="seo-faq-item">
            <h3>${escapeHtml(faq.q)}</h3>
            <p>${escapeHtml(faq.a)}</p>
          </div>`)
    .join('');

  const footerLinksHtml = SEO_LANDINGS
    .map((item) => {
      const currentAttr = item.slug === landing.slug ? ' aria-current="page"' : '';
      return `<a href="${item.path}"${currentAttr}>${escapeHtml(item.navLabel)}</a>`;
    })
    .join('\n        ');

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: landing.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Главная', item: `${domain}/` },
      { '@type': 'ListItem', position: 2, name: landing.h1, item: canonicalUrl },
    ],
  };

  const verificationMeta = verification
    ? `\n  <meta name="yandex-verification" content="${escapeHtml(verification)}">`
    : '';

  const phoneRow = phone
    ? `<tr><th>Телефон</th><td>${escapeHtml(phone)}</td></tr>`
    : '';

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(landing.title)}</title>
  <meta name="description" content="${escapeHtml(landing.description)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:site_name" content="${escapeHtml(brandName)}">
  <meta property="og:title" content="${escapeHtml(landing.title)}">
  <meta property="og:description" content="${escapeHtml(landing.description)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(domain)}/api/pwa-icon/512.png">${verificationMeta}
  <meta name="theme-color" content="#120f0d">
  <link rel="icon" href="/api/icon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/css/main.css?v=20261115-calendar">
  <link rel="stylesheet" href="/css/premium-theme.css?v=20261113-themes5">
  <link rel="stylesheet" href="/css/light-theme-v2.css?v=20261115-winter-mobile">
  <link rel="stylesheet" href="/css/seo-landing.css?v=20261218-1">
  <script type="application/ld+json">${JSON.stringify(breadcrumbSchema).replace(/</g, '\\u003c')}</script>
  <script type="application/ld+json">${JSON.stringify(faqSchema).replace(/</g, '\\u003c')}</script>
  <script src="/api/seo-config.js"></script>
  <script type="text/javascript">
    (function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
    m[i].l=1*new Date();
    for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
    k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})
    (window, document, "script", "https://mc.yandex.ru/metrika/tag.js", "ym");
    ym(${metrikaId}, "init", {
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      webvisor: true
    });
  </script>
</head>
<body class="seo-landing-page">
  <script>try{var _t=localStorage.getItem('siteTheme');if(_t&&_t!=='theme-dark')document.body.classList.add(_t);}catch(e){}</script>
  <div class="noise"></div>
  <div class="seo-landing-shell">
    <header class="seo-topbar">
      <a href="/" class="seo-brand" title="На главную страницу">
        <span class="seo-brand-mark">${brandMarkHtml}</span>
        <span class="seo-brand-text">
          <strong>${escapeHtml(brandName)}</strong>
          <span>Отдых у озера в Подмосковье</span>
        </span>
      </a>
      <a href="/" class="seo-topbar-cta">На главную</a>
    </header>

    <nav class="seo-breadcrumbs" aria-label="Хлебные крошки">
      <a href="/">Главная</a>
      <span aria-hidden="true">/</span>
      <span>${escapeHtml(landing.h1)}</span>
    </nav>

    <main>
      <section class="seo-hero">
        <div class="seo-kicker">${escapeHtml(landing.kicker)}</div>
        <h1>${escapeHtml(landing.h1)}</h1>
        <p class="seo-lead">${escapeHtml(landing.lead)}</p>

        <div class="seo-metrics">
          <div class="seo-metric">
            <strong>${escapeHtml(priceHint)}</strong>
            <span>Ориентир; точная стоимость зависит от дат и числа гостей на главной</span>
          </div>
          <div class="seo-metric">
            <strong>~40 км от Москвы</strong>
            <span>Богородский округ, д. Пашуково, Горный проезд</span>
          </div>
          <div class="seo-metric">
            <strong>Заезд ${escapeHtml(checkIn)} / выезд ${escapeHtml(checkOut)}</strong>
            <span>Прямое онлайн-бронирование без посредников</span>
          </div>
        </div>

        <div class="seo-actions">
          <a href="/" class="btn btn-primary">Подобрать даты и цену</a>
          <a href="/" class="btn btn-ghost">Смотреть каталог / календарь</a>
          <a href="/" class="btn btn-ghost">Оставить заявку</a>
          <a href="/" class="btn btn-ghost">Контакты</a>
        </div>
      </section>

      <section class="seo-grid">
        <article class="seo-card">
          <h2>${escapeHtml(landing.leftTitle)}</h2>
          <ul class="seo-list">
            ${highlightsHtml}
          </ul>
          <table class="seo-info-table">
            <tbody>
              <tr><th>Локация</th><td>${escapeHtml(address)}</td></tr>
              <tr><th>Заезд / выезд</th><td>с ${escapeHtml(checkIn)} до ${escapeHtml(checkOut)} (МСК)</td></tr>
              <tr><th>Стоимость</th><td>${escapeHtml(priceHint)} — актуальные цены и выбор на главной странице</td></tr>
              ${phoneRow}
            </tbody>
          </table>
          <div class="seo-card-footer">
            Все свободные даты, фотографии домиков и актуальные акции — на <a href="/" style="color: var(--gold);">главной странице</a>.
          </div>
        </article>

        <article class="seo-card">
          <h2>${escapeHtml(landing.faqTitle)}</h2>
          <div class="seo-faq-list">${faqsHtml}
          </div>
          <div class="seo-card-footer">
            Остались вопросы? Перейдите на <a href="/" style="color: var(--gold);">главную страницу</a> и напишите в онлайн-чат.
          </div>
        </article>
      </section>
    </main>

    <footer class="seo-footer">
      <div class="seo-footer-links" aria-label="Информационные разделы">
        <a href="/">Главная</a>
        ${footerLinksHtml}
      </div>
      <div class="seo-footer-note">© ${escapeHtml(brandName)}</div>
    </footer>
  </div>
</body>
</html>
`;
}

module.exports = {
  SEO_LANDINGS,
  SEO_REDIRECTS,
  findLandingByPath,
  getRedirectTarget,
  renderSeoLandingHtml,
};
