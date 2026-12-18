/**
 * Сервис тематических SEO-страниц для eco-gorniy.ru.
 * Объединяет похожие поисковые запросы в 4 полноценные страницы без дублей и клонов,
 * подставляя реальные домики, фотографии, цены и услуги из базы.
 */

const { escapeHtml } = require('../utils/html');
const { toSameOriginMediaPath } = require('../routes/media.routes');

const SEO_LANDINGS = [
  {
    slug: 'arenda-doma-v-podmoskove-posutochno',
    path: '/arenda-doma-v-podmoskove-posutochno/',
    shortLabel: 'Аренда дома посуточно',
    kicker: 'Отдых в Подмосковье недорого · Без посредников',
    titleForBrand: (brand) => `Аренда дома в Подмосковье посуточно — цены | ${brand}`,
    h1: 'Аренда дома в Подмосковье посуточно',
    description: 'Снять дом в Подмосковье посуточно для отдыха в лесу у озера недорого. Реальные фото, прозрачные цены, календарь дат и бронь без посредников.',
    lead: 'Если вы ищете, где отдохнуть в Московской области вдали от городского шума, выберите уютный домик на базе отдыха у озера в д. Пашуково (Богородский округ, 40 км от МКАД). Прямое бронирование от собственника без скрытых комиссий, панорамные окна с видом на лес и понятный календарь свободных дат.',
    metaStats: [
      { value: '40 км', label: 'от МКАД по удобному маршруту' },
      { value: '24/7', label: 'онлайн-календарь и поддержка в чате' },
      { value: '16:00 / 14:00', label: 'заезд и выезд по московскому времени' },
    ],
    articleTitle: 'Где отдохнуть в Московской области недорого и с комфортом',
    paragraphs: [
      'Посуточная аренда дома в Подмосковье — лучший способ сменить обстановку на выходные или провести несколько спокойных дней в будни. В отличие от крупных перегруженных отелей, у нас камерная территория в лесу у озера: свежий воздух, тишина, собственный мангал и беседка рядом с домиком.',
      'Снять дом в Подмосковье посуточно можно как для романтического уикенда вдвоём, так и для компании друзей или семьи. В каждом домике есть всё необходимое для комфортного проживания в любое время года: тёплое отопление, оборудованная кухня, современная ванная комната, постельное бельё, полотенца и стабильный Wi-Fi.',
      'Чтобы отдых в Подмосковье обошёлся недорого, выбирайте заезд в будние дни (воскресенье — четверг) или следите за акционными датами в онлайн-календаре на главной странице. Актуальная цена за выбранный период рассчитывается автоматически с учётом количества гостей и дополнительных услуг — ещё до отправки заявки.',
    ],
    subHeading: 'Что входит в аренду домика',
    bullets: [
      'Уютный дом с панорамными окнами и видом на лес и природу.',
      'Полностью оборудованная кухонная зона с посудой и техникой.',
      'Чистое постельное бельё, полотенца и необходимые средства гигиены.',
      'Парковочное место на территории, мангальная зона и беседка для отдыха.',
      'Прямое онлайн-бронирование без посредников и наценок агрегаторов.',
    ],
    closingParagraph: 'После выбора свободных дат в календаре заявка сразу поступает администратору для подтверждения. Если у вас есть вопросы по заселению, маршруту или размещению с питомцем — напишите в чат на сайте, и мы оперативно поможем подобрать лучший вариант.',
    faq: [
      {
        q: 'Как снять дом в Подмосковье посуточно без посредников?',
        a: 'Выберите свободные даты и подходящий домик в онлайн-календаре на главной странице, укажите количество гостей и контакты — заявка поступит напрямую администратору базы отдыха.',
      },
      {
        q: 'Когда выгоднее отдыхать в Подмосковье недорого?',
        a: 'Наиболее выгодные тарифы действуют с воскресенья по четверг, а также в акционные даты, отмеченные специальным значком в календаре бронирования.',
      },
      {
        q: 'Во сколько заезд и выезд?',
        a: 'Стандартный заезд начинается с 16:00, выезд — до 14:00 по московскому времени. Ранний заезд или поздний выезд можно уточнить в чате с администратором.',
      },
      {
        q: 'Можно ли приехать с домашним питомцем?',
        a: 'В отдельных домиках разрешено проживание с питомцами (собака или кошка) — эта опция доступна при оформлении заявки и указана на карточке каждого дома.',
      },
    ],
  },
  {
    slug: 'arenda-doma-s-saunoy',
    path: '/arenda-doma-s-saunoy/',
    shortLabel: 'Дома с сауной и баней',
    kicker: 'Отдых у озера · Баня и сауна',
    titleForBrand: (brand) => `Аренда дома с сауной и баней посуточно | ${brand}`,
    h1: 'Аренда дома с сауной и баней посуточно',
    description: 'Снять дом с сауной и баней у озера в Подмосковье посуточно. Уютные домики в лесу, беседка, мангал, реальные фото и онлайн-бронирование.',
    lead: 'Полноценная перезагрузка начинается с хорошего пара и прогулки у воды. У нас можно снять дом с сауной или забронировать русскую баню рядом с лесным озером в Подмосковье — для тёплого вечера в кругу близких в любое время года.',
    metaStats: [
      { value: 'Круглый год', label: 'комфортный отдых зимой и летом' },
      { value: 'У озера', label: 'чистый лесной воздух и тишина' },
      { value: 'Онлайн', label: 'прозрачный расчёт аренды и услуг' },
    ],
    articleTitle: 'Почему гости выбирают аренду домов с сауной посуточно у озера',
    paragraphs: [
      'Аренда дома с сауной или баней посуточно — отличный вариант как для спокойного уикенда вдвоём, так и для празднования дня рождения или встречи с друзьями. Вам не нужно никуда ехать после парной: тёплый дом с мягкой кроватью, душем и чаем находится прямо рядом.',
      'Осенью и зимой особенно приятно совместить горячий пар с прогулкой по хвойному лесу и тёплым вечером у костра, а летом — отдохнуть в беседке у озера и приготовить ужин на мангале. Все дополнительные услуги, включая банные опции, удобно выбираются прямо при оформлении бронирования.',
      'Мы тщательно следим за чистотой, температурой и подготовкой каждого объекта перед заездом. На странице каждого домика опубликованы реальные фотографии интерьера и территории, актуальный календарь занятости и список удобств, чтобы отдых прошёл без неприятных сюрпризов.',
    ],
    subHeading: 'Преимущества отдыха с баней и сауной в лесу',
    bullets: [
      'Приватная территория без посторонних компаний и городского трафика.',
      'Возможность добавить банные услуги и принадлежности при бронировании.',
      'Беседка, мангальная зона и панорамные окна с видом на лес.',
      'Просторная парковка для гостей, приезжающих на нескольких автомобилях.',
      'Круглогодичное проживание с современным отоплением и горячей водой.',
    ],
    closingParagraph: 'Посмотрите актуальные свободные даты для каждого домика и добавьте нужные услуги в форме бронирования — итоговая стоимость обновится автоматически. Если нужно уточнить детали по сауне, бане или чану, напишите нам в чат.',
    faq: [
      {
        q: 'Можно ли снять дом с сауной на одни сутки или выходные?',
        a: 'Да, аренда домов с сауной и баней доступна посуточно: на одну ночь в будни, на выходные или на более длительный срок при наличии свободных дат в календаре.',
      },
      {
        q: 'Как добавить баню или сауну к бронированию?',
        a: 'При оформлении заявки на главной странице раскройте блок дополнительных услуг и отметьте нужные позиции — их стоимость сразу добавится к расчёту.',
      },
      {
        q: 'Есть ли мангальная зона рядом с домиками?',
        a: 'Да, для гостей оборудована уютная зона с мангалом и беседкой, где удобно готовить на свежем воздухе в любую погоду.',
      },
      {
        q: 'Как быстро подтверждается бронь на выходные?',
        a: 'После отправки онлайн-заявки администратор проверяет даты и связывается с вами по телефону или в чате для оперативного подтверждения.',
      },
    ],
  },
  {
    slug: 'otdyh-s-detmi-v-podmoskove',
    path: '/otdyh-s-detmi-v-podmoskove/',
    shortLabel: 'Отдых с детьми в лесу',
    kicker: 'Семейный отдых у озера · Тихая природа',
    titleForBrand: (brand) => `Отдых с детьми в Подмосковье в домиках | ${brand}`,
    h1: 'Отдых с детьми в Подмосковье в домиках в лесу',
    description: 'Семейный отдых с детьми в Подмосковье: уютные домики в лесу у озера, тихая территория, свежий воздух, беседка и мангал. Бронь напрямую.',
    lead: 'Когда хочется вывезти семью из города на чистый воздух без утомительных переездов, идеально подойдут уютные домики в лесу для отдыха с детьми. Дорога из Москвы занимает около часа, а на территории вас ждут спокойствие, природа и все привычные городские удобства.',
    metaStats: [
      { value: 'Тихо', label: 'уединённая лесная территория' },
      { value: 'Удобно', label: 'оборудованная кухня и тёплый дом' },
      { value: 'Рядом', label: 'быстрая дорога без долгих переездов' },
    ],
    articleTitle: 'Комфортный отдых с детьми в домиках в лесу у озера',
    paragraphs: [
      'Отдых в подмосковье в домиках с семьёй требует продуманного быта: тёплый пол и стабильное отопление, горячий душ, чистая кухня с посудой для приготовления привычной еды ребёнку и спокойный сон без шумных дорог под окнами. Все наши объекты созданы именно для такого уединённого семейного отдыха.',
      'Утром дети просыпаются под пение птиц и смотрят в панорамные окна на лес, днём семья гуляет вдоль озера и дышит хвойным воздухом, а вечером можно устроить пикник в беседке или посидеть вместе в уютном доме. Такая смена обстановки нравится и малышам, и школьникам, и родителям.',
      'Вместимость каждого дома указана честно: при бронировании выберите нужное количество гостей (включая детей), чтобы заранее увидеть актуальную стоимость проживания. При необходимости можно оставить пожелания в комментарии к заявке.',
    ],
    subHeading: 'Почему родителям удобно отдыхать у нас',
    bullets: [
      'Безопасная и спокойная атмосфера без шумных ночных мероприятий.',
      'Полноценная кухня, холодильник и посуда для детского питания и домашних завтраков.',
      'Чистое постельное бельё, полотенца и стабильный Wi-Fi для отдыха и фильмов вечером.',
      'Удобный подъезд на автомобиле и парковка прямо рядом с территорией.',
      'Небольшое расстояние от Москвы, Ногинска и Щёлково — дети не устанут в дороге.',
    ],
    closingParagraph: 'Подберите подходящий по вместимости домик в лесу для отдыха с семьёй, проверьте свободные даты в календаре и отправьте заявку — мы с радостью поможем организовать спокойный и запоминающийся выезд на природу.',
    faq: [
      {
        q: 'Сколько гостей вмещает домик для семейного отдыха?',
        a: 'Вместимость зависит от выбранного домика и указана на карточке объекта. При оформлении заявки выберите фактическое количество гостей в календаре.',
      },
      {
        q: 'Есть ли кухня и посуда, чтобы готовить еду детям?',
        a: 'Да, в домиках предусмотрена оборудованная кухонная зона с базовой посудой, чтобы вы могли комфортно готовить завтраки и семейные ужины.',
      },
      {
        q: 'Можно ли приехать с собакой или кошкой вместе с семьёй?',
        a: 'В некоторых домиках разрешён заезд с питомцами — проверьте отметку о размещении с животными на странице конкретного дома или уточните в чате.',
      },
      {
        q: 'Подходят ли домики для отдыха с детьми зимой?',
        a: 'Да, все объекты круглогодичные: в домах тепло, есть горячая вода и всё необходимое для комфортной зимовки на природе.',
      },
    ],
  },
  {
    slug: 'arenda-doma-noginsk-schelkovo',
    path: '/arenda-doma-noginsk-schelkovo/',
    shortLabel: 'Рядом с Ногинском и Щёлково',
    kicker: 'Богородский округ · д. Пашуково',
    titleForBrand: (brand) => `Аренда дома в Ногинске и Щёлково у озера | ${brand}`,
    h1: 'Аренда дома рядом с Ногинском и Щёлково',
    description: 'Снять домик в лесу у озера рядом с Ногинском и Щёлково (д. Пашуково). Удобный подъезд, тихая природа, сауна, мангал и бронь без посредников.',
    lead: 'База отдыха расположена в деревне Пашуково (Богородский городской округ, Горный проезд) — всего в 15–25 минутах езды от Ногинска и Щёлково. Удобный вариант, если нужно быстро отдохнуть в Московской области на природе без долгих пробок.',
    metaStats: [
      { value: '15–25 мин', label: 'удобная дорога от Ногинска и Щёлково' },
      { value: 'д. Пашуково', label: 'Богородский городской округ' },
      { value: 'Прямая бронь', label: 'без комиссий и переплат' },
    ],
    articleTitle: 'Уютные домики в лесу у озера между Ногинском и Щёлково',
    paragraphs: [
      'Если вам нужна аренда дома в Ногинске или аренда дома в Щёлково на выходные, обратите внимание на деревню Пашуково. Это тихое зелёное место в Богородском городском округе рядом с лесом и озером, куда удобно добраться как со стороны Горьковского, так и со стороны Щёлковского шоссе.',
      'Такое расположение особенно ценят местные жители, когда хочется спонтанно вырваться на природу после рабочей недели, отметить семейный праздник или пригласить гостей на вечер у мангала и в беседке. Нет необходимости тратить полдня на дорогу — уже через полчаса после выезда из города вы среди деревьев и тишины.',
      'На сайте доступны актуальные фотографии каждого домика, интерактивная карта территории и живой онлайн-календарь занятости. Вы сразу видите свободные даты, реальную стоимость аренды и можете забронировать подходящий объект напрямую у владельцев.',
    ],
    subHeading: 'Как удобно добраться и что есть рядом',
    bullets: [
      'Удобный заезд на автомобиле из Ногинска, Щёлково, Электростали, Балашихи и Москвы.',
      'Точный адрес для навигатора: Московская область, Богородский городской округ, д. Пашуково, Горный проезд.',
      'Тихая территория с парковкой рядом с домиками, лесом и озером.',
      'Беседка, мангальная зона, возможность заказать банные услуги и провести вечер на свежем воздухе.',
      'Оперативная связь с администратором через встроенный чат или по телефону.',
    ],
    closingParagraph: 'Не знаете, где можно отдохнуть в Московской области на ближайшие выходные? Проверьте свободные даты в календаре прямо сейчас и забронируйте уютный домик недалеко от Ногинска и Щёлково.',
    faq: [
      {
        q: 'Где именно находятся домики?',
        a: 'Московская область, Богородский городской округ, деревня Пашуково, Горный проезд — удобная транспортная доступность из Ногинска, Щёлково и Москвы.',
      },
      {
        q: 'Далеко ли ехать из Ногинска или Щёлково?',
        a: 'Поездка на автомобиле обычно занимает около 15–25 минут в зависимости от точки отправления и дорожной обстановки.',
      },
      {
        q: 'Есть ли парковка для гостей?',
        a: 'Да, на территории предусмотрена удобная парковка для автомобилей гостей.',
      },
      {
        q: 'Можно ли посмотреть территорию и домики перед бронированием?',
        a: 'Все актуальные фото интерьеров и территории опубликованы на страницах домиков, а уточнить детали маршрута или договориться об удобном времени можно через чат на сайте.',
      },
    ],
  },
];

// 301-редиректы для объединённых дублирующих адресов из SEO-аудита
const SEO_REDIRECTS = {
  '/otdyh-v-podmoskove-nedorogo': '/arenda-doma-v-podmoskove-posutochno/',
  '/otdyh-v-podmoskove-nedorogo/': '/arenda-doma-v-podmoskove-posutochno/',
  '/arenda-domov-s-saunoy-posutochno': '/arenda-doma-s-saunoy/',
  '/arenda-domov-s-saunoy-posutochno/': '/arenda-doma-s-saunoy/',
  '/arenda-doma-v-noginske': '/arenda-doma-noginsk-schelkovo/',
  '/arenda-doma-v-noginske/': '/arenda-doma-noginsk-schelkovo/',
  '/arenda-doma-v-schelkovo': '/arenda-doma-noginsk-schelkovo/',
  '/arenda-doma-v-schelkovo/': '/arenda-doma-noginsk-schelkovo/',
};

function formatRub(amount) {
  const num = Math.round(Number(amount) || 0);
  if (!num) return '';
  return `${num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₽`;
}

function extractMainImageUrl(cabin) {
  if (!cabin) return '';
  const rawList = Array.isArray(cabin.images_urls) ? cabin.images_urls : [];
  let chosen = '';
  for (const raw of rawList) {
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (parsed && parsed.url) {
        if (parsed.category === 'main') {
          chosen = parsed.url;
          break;
        }
        if (!chosen) chosen = parsed.url;
      }
    } catch (_e) {
      if (typeof raw === 'string' && raw.trim() && !chosen) chosen = raw.trim();
    }
  }
  return chosen ? toSameOriginMediaPath(chosen) : '';
}

function renderCabinCard(cabin) {
  const name = String(cabin.name || 'Домик').trim();
  const slugOrId = cabin.slug || cabin.id;
  const href = `/cabin.html?id=${encodeURIComponent(slugOrId)}`;
  const imgUrl = extractMainImageUrl(cabin);
  const priceText = cabin.base_price ? `от ${formatRub(cabin.base_price)} / сут.` : 'Цена по запросу';
  const guestsCount = Number(cabin.capacity || cabin.base_guests || 0);
  const guestsText = guestsCount > 0 ? `до ${guestsCount} гостей` : '';
  const rawDesc = String(cabin.description || '').replace(/\s+/g, ' ').trim();
  const shortDesc = rawDesc.length > 130 ? rawDesc.slice(0, 127).replace(/\s+\S*$/, '') + '…' : rawDesc;

  const imgHtml = imgUrl
    ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(name)} — аренда домика в лесу у озера" loading="lazy" decoding="async">`
    : '';

  return `<article class="seo-cabin-card">
    <a href="${href}" class="seo-cabin-media" aria-label="${escapeHtml(name)}">${imgHtml}</a>
    <div class="seo-cabin-body">
      <h3>${escapeHtml(name)}</h3>
      <p>${escapeHtml(shortDesc || 'Уютный домик в лесу у озера со всеми удобствами для комфортного отдыха в Подмосковье.')}</p>
      <div class="seo-cabin-meta">
        <span class="seo-cabin-price">${escapeHtml(priceText)}</span>
        ${guestsText ? `<span class="seo-cabin-guests">${escapeHtml(guestsText)}</span>` : ''}
      </div>
      <a href="${href}" class="btn btn-primary">Подробнее и фото</a>
    </div>
  </article>`;
}

function renderSeoLandingPage(page, context) {
  const {
    domain,
    brand,
    metrikaId,
    verification,
    cabins = [],
    services = [],
    checkInTime = '16:00',
    checkOutTime = '14:00',
  } = context;

  const safeBrand = String((brand && brand.name) || 'ЭКО Горный').trim();
  const pageTitle = page.titleForBrand(safeBrand);
  const canonicalUrl = `${domain}${page.path}`;
  const safeMetrikaId = /^\d+$/.test(String(metrikaId || '')) ? String(metrikaId) : '114026887';
  const verificationMeta = verification
    ? `<meta name="yandex-verification" content="${escapeHtml(verification)}">`
    : '';

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: page.faq.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Главная', item: `${domain}/` },
      { '@type': 'ListItem', position: 2, name: page.h1, item: canonicalUrl },
    ],
  };

  const cabinsHtml = cabins.length > 0
    ? `<div class="seo-cabins-grid">${cabins.map(renderCabinCard).join('\n')}</div>`
    : `<div class="seo-article"><p>Актуальные фотографии, описания и свободные даты наших домиков доступны на <a href="/#houses" style="color:var(--gold);">главной странице</a>.</p></div>`;

  const activeServices = (Array.isArray(services) ? services : [])
    .filter((s) => s && s.is_active !== false && s.name)
    .slice(0, 6);

  const servicesBlock = activeServices.length > 0
    ? `<div>
        <h4 style="margin:6px 0 10px;font-size:13px;letter-spacing:0.06em;text-transform:uppercase;color:var(--muted-2);">Дополнительные услуги</h4>
        <ul class="seo-services-list">
          ${activeServices.map((s) => `<li><span>${escapeHtml(s.name)}</span><strong>${escapeHtml(formatRub(s.price) || 'по запросу')}</strong></li>`).join('\n          ')}
        </ul>
      </div>`
    : '';

  const relatedLinksHtml = SEO_LANDINGS
    .filter((other) => other.slug !== page.slug)
    .map((other) => `<a href="${other.path}" class="seo-related-card"><strong>${escapeHtml(other.h1)}</strong><span>${escapeHtml(other.shortLabel)}</span></a>`)
    .join('\n          ');

  const footerSeoLinksHtml = SEO_LANDINGS
    .map((item) => `<a href="${item.path}">${escapeHtml(item.shortLabel)}</a>`)
    .join('\n        ');

  const safeFaqJson = JSON.stringify(faqJsonLd).replace(/</g, '\\u003c');
  const safeBreadcrumbJson = JSON.stringify(breadcrumbJsonLd).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(page.description)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  ${verificationMeta}

  <meta property="og:type" content="website">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:site_name" content="${escapeHtml(safeBrand)}">
  <meta property="og:title" content="${escapeHtml(pageTitle)}">
  <meta property="og:description" content="${escapeHtml(page.description)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(domain)}/api/pwa-icon/512.png">

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}">
  <meta name="twitter:description" content="${escapeHtml(page.description)}">
  <meta name="twitter:image" content="${escapeHtml(domain)}/api/pwa-icon/512.png">

  <meta name="theme-color" content="#120f0d">
  <link rel="manifest" href="/api/manifest.json">
  <link rel="icon" href="/api/icon.png">
  <link rel="apple-touch-icon" sizes="192x192" href="/api/pwa-icon/192.png">

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/css/main.css?v=20261218-seo1">
  <link rel="stylesheet" href="/css/premium-theme.css?v=20261113-themes5">
  <link rel="stylesheet" href="/css/light-theme-v2.css?v=20261113-themes5">
  <link rel="stylesheet" href="/css/seo-landing.css?v=20261218-1">

  <script type="application/ld+json">${safeFaqJson}</script>
  <script type="application/ld+json">${safeBreadcrumbJson}</script>

  <script src="/api/seo-config.js"></script>
  <script type="text/javascript">
    (function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
    m[i].l=1*new Date();
    for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
    k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})
    (window, document, "script", "https://mc.yandex.ru/metrika/tag.js", "ym");
    ym(${safeMetrikaId}, "init", {
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      webvisor: true
    });
  </script>
</head>
<body class="seo-page">
  <script>try{var _t=localStorage.getItem('siteTheme');if(_t)document.body.classList.add(_t);}catch(e){}</script>
  <div class="noise"></div>
  <div class="top-fade"></div>

  <header class="header">
    <a href="/" class="brand" id="main-logo-link">
      <div class="brand-mark has-image">
        <img src="/api/pwa-icon/192.png" alt="Логотип ${escapeHtml(safeBrand)}">
      </div>
      <div>
        <strong>${escapeHtml(safeBrand)}</strong>
      </div>
    </a>

    <nav class="nav">
      <a href="/#houses">Домики</a>
      <a href="/#features">Удобства</a>
      <a href="/#calendar">Календарь</a>
      <a href="/#territory">Территория</a>
      <a href="/#contacts">Контакты</a>
    </nav>

    <a href="/#booking" class="header-action">Забронировать</a>
  </header>

  <main class="seo-main">
    <nav class="seo-breadcrumbs" aria-label="Хлебные крошки">
      <a href="/">Главная</a>
      <span aria-hidden="true">/</span>
      <span>${escapeHtml(page.h1)}</span>
    </nav>

    <section class="seo-hero">
      <span class="seo-hero-kicker">${escapeHtml(page.kicker)}</span>
      <h1>${escapeHtml(page.h1)}</h1>
      <p class="seo-hero-lead">${escapeHtml(page.lead)}</p>
      <div class="seo-hero-actions">
        <a href="/#booking" class="btn btn-primary">Подобрать даты и цену</a>
        <a href="/#calendar" class="btn btn-ghost">Смотреть календарь</a>
      </div>
      <div class="seo-hero-meta">
        ${page.metaStats.map((stat) => `<div class="seo-meta-item"><strong>${escapeHtml(stat.value)}</strong><span>${escapeHtml(stat.label)}</span></div>`).join('\n        ')}
      </div>
    </section>

    <section class="seo-section">
      <h2>Наши домики и актуальные цены</h2>
      ${cabinsHtml}
    </section>

    <section class="seo-section seo-content-grid">
      <article class="seo-article">
        <h2>${escapeHtml(page.articleTitle)}</h2>
        ${page.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n        ')}
        <h3>${escapeHtml(page.subHeading)}</h3>
        <ul>
          ${page.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('\n          ')}
        </ul>
        <p>${escapeHtml(page.closingParagraph)}</p>
      </article>

      <aside class="seo-sidebar-card">
        <h3>Условия проживания</h3>
        <dl class="seo-conditions">
          <div><dt>Заезд</dt><dd>с ${escapeHtml(checkInTime)} (МСК)</dd></div>
          <div><dt>Выезд</dt><dd>до ${escapeHtml(checkOutTime)} (МСК)</dd></div>
          <div><dt>Локация</dt><dd>д. Пашуково, Горный проезд</dd></div>
          <div><dt>Парковка</dt><dd>На территории</dd></div>
          <div><dt>Бронирование</dt><dd>Прямое, без посредников</dd></div>
        </dl>
        ${servicesBlock}
        <a href="/#booking" class="btn btn-primary">Оставить заявку онлайн</a>
        <a href="/#contacts" class="btn btn-ghost">Контакты и схема проезда</a>
      </aside>
    </section>

    <section class="seo-section">
      <h2>Частые вопросы</h2>
      <div class="seo-faq-list">
        ${page.faq.map((item, idx) => `<details class="seo-faq-item"${idx === 0 ? ' open' : ''}>
          <summary>${escapeHtml(item.q)}</summary>
          <div class="seo-faq-answer">${escapeHtml(item.a)}</div>
        </details>`).join('\n        ')}
      </div>
    </section>

    <section class="seo-section">
      <h2>Другие направления отдыха</h2>
      <div class="seo-related-links">
        ${relatedLinksHtml}
      </div>
    </section>
  </main>

  <footer class="footer">
    <div class="footer-brand">
      <div>
        <strong>${escapeHtml(safeBrand)}</strong>
      </div>
    </div>

    <div class="footer-slogan">Отдых в лесу у озера в Подмосковье</div>

    <div class="footer-contact-links">
      <a href="/#booking">Забронировать</a>
      <a href="/#contacts">Контакты</a>
    </div>

    <nav class="footer-seo-links" aria-label="Популярные направления">
      <a href="/">Главная</a>
      ${footerSeoLinksHtml}
    </nav>
  </footer>

  <script src="/js/api.js?v=20261114-2" defer></script>
  <script src="/js/pwa.js?v=20261113-themes5" defer></script>
</body>
</html>`;
}

module.exports = {
  SEO_LANDINGS,
  SEO_REDIRECTS,
  renderSeoLandingPage,
};
