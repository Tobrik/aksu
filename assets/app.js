/* Aksu project page: maps, wave filter animation, ВОЭС calculator, tables. Plain ES5-ish JS for old browsers. */
(function () {
  'use strict';
  var G = window.AKSU_GEO, INSET = window.AKSU_INSET, SITE = window.AKSU_SITE;
  function $(s) { return document.querySelector(s); }
  function fmt(n, d) { return n.toFixed(d || 0).replace('.', ','); }
  function grp(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  var NS = 'http://www.w3.org/2000/svg';

  /* ---------- header ---------- */
  var top = $('#top'), flight = $('#flight');
  function onScroll() {
    var lim = flight ? flight.offsetHeight - 70 : 200;
    top.classList.toggle('solid', window.pageYOffset > lim);
  }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if ('IntersectionObserver' in window) {
    var links = {}; Array.prototype.forEach.call(document.querySelectorAll('.nav a'), function (a) { links[a.getAttribute('href').slice(1)] = a; });
    var navIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var a = links[e.target.id]; if (!a) return;
        if (e.isIntersecting) {
          Object.keys(links).forEach(function (k) { links[k].classList.remove('on'); }); a.classList.add('on');
          if (a.scrollIntoView && window.innerWidth < 900) { var nav = a.parentNode; nav.scrollLeft = a.offsetLeft - nav.clientWidth / 2 + a.clientWidth / 2; }
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(links).forEach(function (k) { var s = document.getElementById(k); if (s) navIO.observe(s); });
  }

  /* ---------- geometry helpers for the basin map (1200 x 1298) ---------- */
  var BW = 1200, BH = 1298;
  var river = G ? G.river : [];
  function rAt(km) {
    for (var i = 1; i < river.length; i++) if (river[i][3] >= km) {
      var a = river[i - 1], b = river[i], t = (km - a[3]) / ((b[3] - a[3]) || 1);
      return [(a[0] + (b[0] - a[0]) * t) * BW, (a[1] + (b[1] - a[1]) * t) * BH];
    }
    var l = river[river.length - 1]; return [l[0] * BW, l[1] * BH];
  }
  function riverPath(fromKm, toKm) {
    var d = '';
    river.forEach(function (r) { if (r[3] >= fromKm && r[3] <= toKm) d += (d ? 'L' : 'M') + (r[0] * BW).toFixed(1) + ',' + (r[1] * BH).toFixed(1); });
    return d;
  }
  function deltaPath() { return G.delta.map(function (p, i) { return (i ? 'L' : 'M') + (p[0] * BW).toFixed(1) + ',' + (p[1] * BH).toFixed(1); }).join(''); }
  function pl(name) { var p = G.places[name]; return [p[0] * BW, p[1] * BH]; }
  function label(x, y, t, cls, anchor, size) {
    return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" class="' + (cls || '') + '" font-size="' + (size || 24) + '" text-anchor="' + (anchor || 'start') + '">' + t + '</text>';
  }
  var WKM = 174.93, KM2PX = BW / WKM;
  var deltaLen = 0;
  if (G) for (var di = 1; di < G.delta.length; di++) deltaLen += Math.hypot((G.delta[di][0] - G.delta[di - 1][0]) * WKM, (G.delta[di][1] - G.delta[di - 1][1]) * 189.27);
  var lastKm = river.length ? river[river.length - 1][3] : 270;

  /* ---------- territory map ---------- */
  function terrMap() {
    var svg = $('#terr-svg'); if (!svg || !G) return;
    var area = riverPath(65, 999) + deltaPath().replace(/^M/, 'L');
    var m = pl('matay'), post = rAt(228), zh = pl('zhansugurov'), ak = pl('aksu'), mouth = pl('mouth'), src = rAt(0), le = pl('lepsy');
    svg.innerHTML =
      '<path d="' + area + '" fill="none" stroke="rgba(214,18,126,.32)" stroke-width="22" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<path d="' + area + '" fill="none" stroke="#ff5fae" stroke-width="24" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="2 10" opacity=".9"/>' +
      '<path d="' + riverPath(0, 999) + '" fill="none" stroke="#2fd3f5" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="' + deltaPath() + '" fill="none" stroke="#2fd3f5" stroke-width="3.5" stroke-dasharray="9 7"/>' +
      '<circle cx="' + src[0] + '" cy="' + src[1] + '" r="7" fill="#2fd3f5" stroke="#fff" stroke-width="2"/>' +
      label(src[0] - 14, src[1] + 40, 'исток, ледники ~3700 м', '', 'end', 32) +
      '<circle cx="' + zh[0] + '" cy="' + zh[1] + '" r="8" fill="#fff"/>' + label(zh[0] - 16, zh[1] + 10, 'Жансугуров', '', 'end', 34) +
      '<circle cx="' + ak[0] + '" cy="' + ak[1] + '" r="8" fill="#fff"/>' + label(ak[0] - 16, ak[1] + 10, 'с. Аксу', '', 'end', 34) +
      '<circle cx="' + le[0] + '" cy="' + le[1] + '" r="7" fill="#fff"/>' + label(le[0] + 12, le[1] - 12, 'Лепсы', '', 'start', 30) +
      '<rect x="' + (post[0] - 11) + '" y="' + (post[1] - 11) + '" width="22" height="22" fill="#d6127e" stroke="#fff" stroke-width="3"/>' +
      label(m[0] - 20, m[1] + 58, 'ст. Матай,', 'pt', 'start', 32) + label(m[0] - 20, m[1] + 92, 'пост Казгидромета', 'pt', 'start', 32) +
      label(mouth[0] + 18, mouth[1] - 10, 'залив Кукан', 'wt', 'start', 34) +
      label(250, 70, 'оз. Балкаш', 'wt', 'middle', 42) +
      label(rAt(140)[0] + 24, rAt(140)[1] + 44, 'р. Аксу', 'wt', 'start', 40) +
      label(720, 290, 'р. Лепсы', 'wt', 'start', 34) +
      label(1180, 1280, 'Жетысуский Алатау', '', 'end', 32) +
      label(rAt(66)[0] + 26, rAt(66)[1] + 12, 'начало участка, км 65', 'pt', 'start', 30) +
      '<g transform="translate(40,1230)"><line x1="0" y1="0" x2="' + (20 * KM2PX).toFixed(1) + '" y2="0" stroke="#fff" stroke-width="4"/><line x1="0" y1="-8" x2="0" y2="8" stroke="#fff" stroke-width="3"/><line x1="' + (20 * KM2PX).toFixed(1) + '" y1="-8" x2="' + (20 * KM2PX).toFixed(1) + '" y2="8" stroke="#fff" stroke-width="3"/>' + label(0, -16, '20 км', '', 'start', 30) + '</g>' +
      '<g transform="translate(1150,60)"><path d="M0,-34 L10,0 L0,-8 L-10,0Z" fill="#fff"/>' + label(0, 30, 'С', '', 'middle', 30) + '</g>';
    var main = lastKm - 65, total = main + deltaLen, areaKm2 = Math.round(total / 10) * 10;
    var ak2 = $('#area-km2'); if (ak2) ak2.textContent = '≈ ' + areaKm2;
    var ac = $('#area-calc'); if (ac) ac.textContent = 'русло от Таусамалы (км 65) до конца на карте, около ' + Math.round(main / 5) * 5 + ' км, плюс рукава дельты, около ' + Math.round(deltaLen / 5) * 5 + ' км; ширина зоны 2 × 500 м = 1 км. На карте полоса нарисована шире, чем в масштабе';
  }

  function inset() {
    var box = $('#inset'); if (!box || !INSET) return;
    var b = INSET.box;
    box.innerHTML = '<svg viewBox="0 0 ' + INSET.w + ' ' + INSET.h + '" role="img" aria-label="Казахстан, участок отмечен у озера Балкаш">' +
      '<path d="' + INSET.kaz + '" fill="#e9e3cf" stroke="#13242e" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<path d="' + INSET.lakes + '" fill="#8fd0ea" stroke="#1b6fa8" stroke-width=".8"/>' +
      '<rect x="' + (b[0] - 3) + '" y="' + (b[1] - 3) + '" width="' + (b[2] + 6) + '" height="' + (b[3] + 6) + '" fill="rgba(214,18,126,.25)" stroke="#d6127e" stroke-width="2.5"/>' +
      '<circle cx="' + INSET.astana[0] + '" cy="' + INSET.astana[1] + '" r="5" fill="#13242e"/><text x="' + (INSET.astana[0] + 8) + '" y="' + (INSET.astana[1] + 4) + '" font-size="24">Астана</text>' +
      '<circle cx="' + INSET.almaty[0] + '" cy="' + INSET.almaty[1] + '" r="5" fill="#13242e"/><text x="' + (INSET.almaty[0] - 8) + '" y="' + (INSET.almaty[1] + 4) + '" font-size="24" text-anchor="end">Алматы</text>' +
      '<text x="' + (b[0] + b[2] + 6) + '" y="' + (b[1] + 12) + '" font-size="26" fill="#d6127e">Аксу</text>' +
      '<text x="12" y="' + (INSET.h - 12) + '" font-size="26">Казахстан</text></svg>';
  }

  /* ---------- sediment table ---------- */
  var SED = [
    ['Свинец, Pb', 11.63, 6.79], ['Марганец, Mn', 255.1, 166.2], ['Цинк, Zn', 3.51, 1.83], ['Мышьяк, As', 3.06, 3.71],
    ['Медь, Cu', 0.67, 0.15], ['Кадмий, Cd', 0.11, 0.08], ['Хром, Cr', 0.18, 0.08]
  ];
  function sedTable() {
    var tb = $('#sed-table tbody'); if (!tb) return;
    tb.innerHTML = SED.map(function (r) {
      var pct = (r[2] - r[1]) / r[1] * 100, w = Math.min(50, Math.abs(pct) / 100 * 50);
      var bar = pct < 0 ? '<i class="down" style="right:50%;width:' + w.toFixed(1) + '%"></i>' : '<i class="up" style="left:50%;width:' + w.toFixed(1) + '%"></i>';
      return '<tr><td>' + r[0] + '</td><td>' + fmt(r[1], 2) + '</td><td>' + fmt(r[2], 2) + '</td><td class="bar-col"><span class="chg"><span class="chg-bar">' + bar + '</span><b>' + (pct > 0 ? '+' : '−') + Math.abs(Math.round(pct)) + '%</b></span></td></tr>';
    }).join('');
  }

  /* ---------- measures ---------- */
  var IC = {
    tree: '<circle cx="38" cy="30" r="20" fill="#2f7d3a"/><circle cx="26" cy="38" r="13" fill="#3f9a4b"/><circle cx="50" cy="38" r="13" fill="#3f9a4b"/><rect x="35" y="44" width="6" height="22" fill="#7a4a24"/><path d="M6 68h64" stroke="#1b6fa8" stroke-width="5" stroke-linecap="round"/>',
    filter: '<rect x="8" y="22" width="60" height="34" rx="8" fill="none" stroke="#1b6fa8" stroke-width="4"/><path d="M18 26v26M26 26v26M34 26v26M42 26v26M50 26v26" stroke="#5fb0d6" stroke-width="2"/><rect x="56" y="24" width="5" height="30" fill="#d6127e"/><circle cx="24" cy="38" r="4" fill="#a8551b"/><circle cx="40" cy="44" r="3" fill="#7a5a3a"/><path d="M30 56v12h16V56" fill="none" stroke="#1b6fa8" stroke-width="4"/>',
    layers: '<rect x="12" y="10" width="52" height="12" rx="3" fill="#c9a27a"/><rect x="12" y="26" width="52" height="12" rx="3" fill="#3b3f42"/><rect x="12" y="42" width="52" height="12" rx="3" fill="#e0a21b"/><rect x="12" y="58" width="52" height="10" rx="3" fill="#5fb0d6"/>',
    turbine: '<circle cx="38" cy="38" r="26" fill="none" stroke="#1b6fa8" stroke-width="4"/><path d="M38 38 L38 14 A24 24 0 0 1 58 30Z M38 38 L58 50 A24 24 0 0 1 34 62Z M38 38 L18 46 A24 24 0 0 1 22 18Z" fill="#5fb0d6"/><circle cx="38" cy="38" r="5" fill="#d6127e"/>',
    ingot: '<path d="M10 52 L20 34 H58 L68 52Z" fill="#c96f3b"/><path d="M20 34 L28 22 H50 L58 34Z" fill="#e0915a"/><path d="M10 52 H68 V60 H10Z" fill="#a8551b"/>',
    dump: '<path d="M6 60 L18 30 H58 L70 60Z" fill="#c9a27a"/><path d="M6 60 H70" stroke="#13242e" stroke-width="4"/><path d="M12 64 H64" stroke="#5f6b70" stroke-width="3" stroke-dasharray="4 3"/><path d="M20 40 h36" stroke="#7a5a3a" stroke-width="3"/><path d="M24 30 V18 M52 30 V18" stroke="#13242e" stroke-width="3"/>',
    sensor: '<rect x="28" y="8" width="20" height="36" rx="4" fill="#13242e"/><path d="M38 44 V66" stroke="#13242e" stroke-width="4"/><path d="M8 58 Q23 50 38 58 T68 58" fill="none" stroke="#1b6fa8" stroke-width="4"/><circle cx="38" cy="20" r="5" fill="#ffd43b"/>'
  };
  var MEASURES = [
    ['tree', 'Водоохранная зона и тугайный пояс', 'Убираем мусор и свалки с берегов, выносим из зоны то, что там запрещено. Вдоль русла сажаем иву, тополь-турангу, лох и тамариск: это деревья тугайного леса.', 'Корни держат берег в паводок. Полоса деревьев задерживает сток с полей и дорог, даёт тень и укрытие рыбам и птицам.', 'Климат сухой, поэтому только местные засухоустойчивые породы. Сажаем весной и осенью, первые два года поливаем. В самом русле не сажаем, чтобы не мешать паводку.'],
    ['filter', 'Волновой фильтр на водозаборе', 'Первая ступень каждой ВОЭС: механическая очистка с автоматической сменой цилиндров.', 'Убирает мусор, ветки, пластик и крупный ил. Без него угольные засыпки и мембраны забились бы за несколько дней.', 'В паводок мусора больше всего. Цилиндры меняются сами, людям не нужно лезть в воду.'],
    ['layers', 'Многоступенчатая очистка от тяжёлых металлов', 'Отстойник, затем сорбция (активированный и модифицированный уголь, ионообменные волокна), ионообменные смолы, ультрафильтрация. Обратный осмос только для части потока.', 'Каждая ступень снимает своё: ил с металлами, растворённые медь, свинец, кадмий и цинк, мелкую взвесь. Осмос дочищает самую грязную воду.', 'Порядок только от грубой ступени к тонкой: ил и органика быстро забивают тонкие мембраны.'],
    ['turbine', 'Энергия реки: деривационные турбины', 'Часть воды идёт по обводному каналу, набирает напор и крутит турбину. Плотины нет.', 'Станция сама питает насосы и очистку, излишек уходит в сеть и на низконапорные станции.', 'На водозаборе рыбозащитная сетка. По руслу всегда идёт основная часть стока.'],
    ['ingot', 'Переработка металлов', 'Ил, отработанные смолы и концентрат осмоса везём в цех у ст. Матай. Металлы выделяют электролизом и плавкой, слитки продают.', 'Металлы не возвращаются ни в реку, ни в Балкаш. Продажа слитков окупает часть расходов.', 'Цех стоит вне водоохранной зоны, вода в цехе ходит по замкнутому кругу.'],
    ['dump', 'Полигон для отходов, которые нельзя переработать', 'Изолированное хранилище: на дне глиняный слой и плёнка, вокруг дренаж и контрольные скважины.', 'То, что нельзя переработать, не попадает ни в воду, ни в почву. Скважины сразу покажут утечку.', 'Далеко от реки и сёл, на возвышенности, где не бывает паводков. Место выбирают по грунтам и глубине грунтовых вод.'],
    ['sensor', 'Мониторинг', 'Датчики мутности и электропроводности на входе и выходе каждой ВОЭС. Пробы воды и ила каждые 20 км, данные поста Казгидромета у Матая.', 'Видно, работает ли очистка. Новый источник загрязнения находим сразу, а не через год.', 'Данные открытые. Раз в полгода сравниваем их с бюллетенем Казгидромета.']
  ];
  function measures() {
    var box = $('#measures'); if (!box) return;
    box.innerHTML = '<div class="ms-head"><span></span><span>Мероприятие</span><span>Как помогает</span><span>Природные условия и безопасность</span></div>' +
      MEASURES.map(function (m) {
        return '<div class="ms"><div class="ms-pic"><svg viewBox="0 0 76 76" aria-hidden="true">' + IC[m[0]] + '</svg></div>' +
          '<div><h4>' + m[1] + '</h4><p>' + m[2] + '</p></div>' +
          '<div><span class="lbl">Как помогает</span><p>' + m[3] + '</p></div>' +
          '<div class="ms-c3"><span class="lbl">Условия и безопасность</span><p>' + m[4] + '</p></div></div>';
      }).join('');
  }

  /* ---------- wave filter ---------- */
  function waveFilter() {
    var svg = $('#wf-svg'); if (!svg) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    svg.innerHTML =
      '<defs><pattern id="wfmesh" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V9M0 0H9" stroke="#7fb5c9" stroke-width="1" opacity=".6"/></pattern>' +
      '<linearGradient id="wfsteel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9c9d6"/><stop offset="1" stop-color="#5f8798"/></linearGradient></defs>' +
      '<text id="wf-phase" x="-50" y="36" font-size="26" style="font-size:26px;fill:#5fe0ff">Всасывание</text>' +
      '<rect x="-52" y="150" width="160" height="44" fill="rgba(95,224,255,.2)" stroke="#8fb3c4" stroke-width="2"/>' +
      '<g id="wf-in"></g>' +
      '<rect x="110" y="96" width="420" height="150" rx="14" fill="rgba(95,224,255,.1)" stroke="url(#wfsteel)" stroke-width="4"/>' +
      '<rect x="292" y="242" width="56" height="8" fill="#123f54"/>' +
      '<g id="wf-cylg"><rect x="150" y="112" width="268" height="118" rx="10" fill="url(#wfmesh)" stroke="#b9d6e2" stroke-width="2.5"/><g id="wf-trash"></g></g>' +
      '<g id="wf-springs" stroke="#ffd43b" stroke-width="2" fill="none"></g>' +
      '<rect id="wf-mem" x="420" y="112" width="9" height="118" rx="2" fill="#5fe0ff"/>' +
      '<line x1="470" y1="104" x2="470" y2="238" stroke="#8fb3c4" stroke-width="4" stroke-dasharray="12 6"/>' +
      '<line id="wf-vin" x1="108" y1="150" x2="108" y2="194" stroke="#ffd43b" stroke-width="5" stroke-linecap="round"/>' +
      '<line id="wf-vout" x1="532" y1="150" x2="532" y2="194" stroke="#ffd43b" stroke-width="5" stroke-linecap="round"/>' +
      '<rect x="534" y="150" width="216" height="44" fill="rgba(95,224,255,.2)" stroke="#8fb3c4" stroke-width="2"/>' +
      '<g id="wf-out"></g>' +
      '<rect x="288" y="246" width="64" height="112" fill="rgba(95,224,255,.1)" stroke="url(#wfsteel)" stroke-width="4"/>' +
      '<line id="wf-rod" stroke="#c9dde5" stroke-width="6" stroke-linecap="round"/>' +
      '<rect id="wf-piston" x="293" y="262" width="54" height="24" rx="3" fill="url(#wfsteel)"/>' +
      '<circle cx="320" cy="392" r="24" fill="none" stroke="#8fb3c4" stroke-width="3"/><circle cx="320" cy="392" r="4" fill="#8fb3c4"/>' +
      '<circle id="wf-pin" r="5" fill="#ffd43b"/>' +
      '<line x1="450" y1="98" x2="450" y2="58" stroke="#8fb3c4" stroke-width="3"/>' +
      '<ellipse id="wf-cam" cx="440" cy="106" rx="10" ry="5" fill="#ffd43b"/>' +
      '<rect id="wf-float" x="438" y="66" width="24" height="22" rx="6" fill="#ff5fae"/>' +
      '<rect x="484" y="38" width="40" height="22" rx="4" fill="#13242e" stroke="#8fb3c4" stroke-width="2"/><circle cx="490" cy="49" r="3" fill="#ff3b3b"/>' +
      '<line id="wf-beam" x1="484" y1="49" x2="452" y2="49" stroke="#ff3b3b" stroke-width="2" stroke-dasharray="4 3"/>' +
      '<text x="-52" y="140" class="lab">Вход: вода с мусором</text>' +
      '<text x="-52" y="216" class="lab">Входной клапан</text>' +
      '<text x="152" y="88" class="lab">Фильтровой цилиндр</text>' +
      '<text x="122" y="268" class="lab">Гидравлическая камера</text>' +
      '<text x="360" y="268" class="lab">Мембрана на пружинах</text>' +
      '<text x="540" y="216" class="lab">Нагнетающий клапан</text>' +
      '<text x="560" y="140" class="lab">Выход: чистая вода</text>' +
      '<text x="372" y="62" class="lab">Поплавок</text>' +
      '<text x="532" y="54" class="lab">Лазерный датчик</text>' +
      '<text x="362" y="318" class="lab">Плунжерный насос</text>' +
      '<text x="352" y="398" class="lab">Гидромотор (привод)</text>' +
      '<text id="wf-alarm" x="532" y="80" style="fill:#ff5fae" opacity="0">уровень достигнут</text>' +
      '<text id="wf-away" x="150" y="80" style="fill:#ff5fae" opacity="0">заполненный цилиндр уходит на разгрузку</text>';
    var el = function (id) { return document.getElementById(id); };
    var trashG = el('wf-trash'), cylG = el('wf-cylg'), mem = el('wf-mem'), springs = el('wf-springs'), vin = el('wf-vin'), vout = el('wf-vout');
    var piston = el('wf-piston'), rod = el('wf-rod'), pin = el('wf-pin'), cam = el('wf-cam'), flo = el('wf-float'), beam = el('wf-beam');
    var inG = el('wf-in'), outG = el('wf-out'), phaseT = el('wf-phase'), alarm = el('wf-alarm'), away = el('wf-away');
    var fillOut = el('wf-fill'), steps = document.querySelectorAll('#wf-steps li'), playBtn = el('wf-play'), swapBtn = el('wf-swap');
    var seed = 7; function rnd() { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; }
    var COLORS = ['#a8551b', '#c9a27a', '#7d8c5a', '#5f6b70', '#d8c9a8'];
    var MAX = 24, trash = [], C = 2.6, st = { t: 0, swap: -1, playing: !reduce }, lastPh = -1;
    var inArrows = [], outDrops = [];
    for (var i = 0; i < 3; i++) { var a = document.createElementNS(NS, 'path'); a.setAttribute('d', 'M-8,-9 L4,0 L-8,9'); a.setAttribute('fill', 'none'); a.setAttribute('stroke', '#5fe0ff'); a.setAttribute('stroke-width', '3'); inG.appendChild(a); inArrows.push(a); }
    for (var j = 0; j < 5; j++) { var c = document.createElementNS(NS, 'circle'); c.setAttribute('r', '4'); c.setAttribute('fill', '#5fe0ff'); outG.appendChild(c); outDrops.push(c); }
    function addTrash(n) {
      for (var k = 0; k < n && trash.length < MAX; k++) {
        var s = document.createElementNS(NS, rnd() > 0.5 ? 'circle' : 'rect');
        var size = 4 + rnd() * 6, col = COLORS[Math.floor(rnd() * COLORS.length)];
        if (s.tagName === 'circle') s.setAttribute('r', (size / 2).toFixed(1)); else { s.setAttribute('width', size.toFixed(1)); s.setAttribute('height', (size * 0.6).toFixed(1)); }
        s.setAttribute('fill', col);
        var r1 = rnd(), tx = 165 + 240 * (1 - r1 * r1), ty = 122 + rnd() * 98;
        trash.push({ el: s, sx: -40 + rnd() * 60, sy: 160 + rnd() * 24, tx: tx, ty: ty, born: st.t, rot: rnd() * 90 });
        trashG.appendChild(s);
      }
    }
    function place(p, x, y) {
      if (p.el.tagName === 'circle') { p.el.setAttribute('cx', x.toFixed(1)); p.el.setAttribute('cy', y.toFixed(1)); }
      else { p.el.setAttribute('x', x.toFixed(1)); p.el.setAttribute('y', y.toFixed(1)); p.el.setAttribute('transform', 'rotate(' + p.rot.toFixed(0) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')'); }
    }
    function spring(x0, x1, y) {
      var n = 8, d = 'M' + x0 + ',' + y, w = (x1 - x0) / n;
      for (var k = 1; k < n; k++) d += 'L' + (x0 + w * k).toFixed(1) + ',' + (y + (k % 2 ? -6 : 6));
      return d + 'L' + x1 + ',' + y;
    }
    function setStep(n) {
      if (n === lastPh) return; lastPh = n;
      Array.prototype.forEach.call(steps, function (li) { li.classList.toggle('on', +li.getAttribute('data-ph') === n); });
    }
    function draw() {
      var fill = trash.length / MAX, shift = 9 * Math.pow(fill, 1.4), lift = 21 * Math.pow(fill, 1.2);
      var swapping = st.swap >= 0, cyc = st.t % C, suction = cyc < C / 2, f = suction ? cyc / (C / 2) : (cyc - C / 2) / (C / 2);
      // pump
      var th = suction ? f * Math.PI : Math.PI + f * Math.PI; if (swapping) th = 0;
      var px = 320 + 24 * Math.sin(th), py = 392 - 24 * Math.cos(th), bottom = py - Math.sqrt(92 * 92 - (px - 320) * (px - 320));
      piston.setAttribute('y', (bottom - 24).toFixed(1)); rod.setAttribute('x1', 320); rod.setAttribute('y1', bottom.toFixed(1)); rod.setAttribute('x2', px.toFixed(1)); rod.setAttribute('y2', py.toFixed(1));
      pin.setAttribute('cx', px.toFixed(1)); pin.setAttribute('cy', py.toFixed(1));
      // valves
      var open = Math.sin(Math.PI * f) * 55;
      vin.setAttribute('transform', 'rotate(' + (suction && !swapping ? -open : 0).toFixed(1) + ' 108 150)');
      vout.setAttribute('transform', 'rotate(' + (!suction && !swapping ? -open : 0).toFixed(1) + ' 532 150)');
      // flows
      inArrows.forEach(function (a, k) { var x = -40 + ((f + k / 3) % 1) * 140; a.setAttribute('transform', 'translate(' + x.toFixed(1) + ',172)'); a.setAttribute('opacity', suction && !swapping ? 0.95 : 0); });
      outDrops.forEach(function (d, k) { var x = 545 + ((f + k / 5) % 1) * 195; d.setAttribute('cx', x.toFixed(1)); d.setAttribute('cy', 172 + (k % 2 ? 6 : -6)); d.setAttribute('opacity', !suction && !swapping ? 0.9 : 0); });
      // trash
      trash.forEach(function (p) {
        var age = Math.min(1, (st.t - p.born) / (C / 2)), e = age * age * (3 - 2 * age);
        place(p, p.sx + (p.tx - p.sx) * e, p.sy + (p.ty - p.sy) * e + Math.sin(age * Math.PI) * -10);
      });
      // membrane, springs, cam, float, sensor
      mem.setAttribute('x', (420 + shift).toFixed(1));
      springs.innerHTML = [135, 171, 207].map(function (y) { return '<path d="' + spring(429 + shift, 470, y) + '"/>'; }).join('');
      cam.setAttribute('transform', 'rotate(' + (-shift * 5).toFixed(1) + ' 440 106)');
      flo.setAttribute('y', (66 - lift).toFixed(1));
      var hit = 66 - lift <= 50;
      beam.setAttribute('stroke', hit ? '#ff5fae' : '#ff3b3b'); beam.setAttribute('stroke-width', hit ? 4 : 2); beam.setAttribute('stroke-dasharray', hit ? 'none' : '4 3');
      alarm.setAttribute('opacity', hit ? 1 : 0);
      // swap
      if (swapping) {
        var sw = st.swap, y = sw < 0.5 ? -150 * (sw / 0.5) : -150 * (1 - (sw - 0.5) / 0.5);
        cylG.setAttribute('transform', 'translate(0,' + y.toFixed(1) + ')');
        cylG.setAttribute('opacity', sw < 0.5 ? 1 - sw : 0.5 + (sw - 0.5));
        away.setAttribute('opacity', sw < 0.55 ? 1 : 0);
      } else { cylG.removeAttribute('transform'); cylG.setAttribute('opacity', 1); away.setAttribute('opacity', 0); }
      var ph = swapping ? 3 : (suction ? 0 : (fill > 0.6 ? 2 : 1));
      phaseT.textContent = ['Всасывание', 'Нагнетание', 'Мусор давит на мембрану', 'Смена цилиндра'][ph];
      setStep(ph);
      if (fillOut) fillOut.textContent = Math.round(fill * 100) + '%';
    }
    var prevCyc = 0, lastNow = 0;
    function tick(now) {
      requestAnimationFrame(tick);
      var dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0; lastNow = now;
      if (!st.playing || !visible) return;
      if (st.swap >= 0) {
        st.swap += dt / 2.6;
        if (st.swap >= 0.5 && trash.length) { trash.forEach(function (p) { trashG.removeChild(p.el); }); trash = []; }
        if (st.swap >= 1) { st.swap = -1; st.t = 0; prevCyc = 0; }
        draw(); return;
      }
      st.t += dt;
      var cyc = Math.floor(st.t / C);
      if (st.t % C < dt && cyc !== prevCyc) {
        prevCyc = cyc;
        if (trash.length >= MAX * 0.92) { st.swap = 0; draw(); return; }
      }
      var inSuction = (st.t % C) < C / 2;
      if (inSuction && !tick.added) { addTrash(3); tick.added = true; }
      if (!inSuction) tick.added = false;
      draw();
    }
    var visible = true;
    if ('IntersectionObserver' in window) {
      var wio = new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }, { threshold: 0.05 });
      wio.observe(svg);
    }
    playBtn.addEventListener('click', function () {
      st.playing = !st.playing; playBtn.textContent = st.playing ? 'Пауза' : 'Пуск'; playBtn.setAttribute('aria-pressed', st.playing ? 'true' : 'false');
    });
    swapBtn.addEventListener('click', function () {
      addTrash(MAX); trash.forEach(function (p) { p.born = st.t - 5; }); st.swap = -1; draw();
      setTimeout(function () { st.swap = 0; if (!st.playing) { st.playing = true; playBtn.textContent = 'Пауза'; playBtn.setAttribute('aria-pressed', 'true'); } }, 900);
    });
    if (reduce) { playBtn.textContent = 'Пуск'; playBtn.setAttribute('aria-pressed', 'false'); addTrash(12); trash.forEach(function (p) { p.born = -5; }); st.t = 1.9; }
    else { addTrash(6); trash.forEach(function (p) { p.born = -5; }); }
    draw();
    requestAnimationFrame(tick);
  }

  /* ---------- ВОЭС route ---------- */
  var ST_IC = {
    intake: '<path d="M6 30h28" stroke="#1b6fa8" stroke-width="4"/><path d="M12 10v26M20 10v26M28 10v26" stroke="#13242e" stroke-width="2.5"/>',
    wave: '<rect x="4" y="12" width="32" height="18" rx="5" fill="none" stroke="#1b6fa8" stroke-width="3"/><path d="M10 14v14M16 14v14M22 14v14" stroke="#5fb0d6" stroke-width="2"/><rect x="28" y="13" width="3" height="16" fill="#d6127e"/>',
    turbine: '<circle cx="20" cy="20" r="14" fill="none" stroke="#d6127e" stroke-width="3"/><path d="M20 20L20 7A13 13 0 0 1 31 14Z M20 20L31 27A13 13 0 0 1 18 33Z M20 20L9 25A13 13 0 0 1 11 10Z" fill="#d6127e"/>',
    settle: '<path d="M6 8h28l-6 26H12Z" fill="none" stroke="#1b6fa8" stroke-width="3"/><path d="M11 28h18" stroke="#a8551b" stroke-width="5"/>',
    carbon: '<rect x="8" y="6" width="24" height="28" rx="4" fill="none" stroke="#1b6fa8" stroke-width="3"/><circle cx="15" cy="16" r="3" fill="#3b3f42"/><circle cx="24" cy="14" r="3" fill="#3b3f42"/><circle cx="19" cy="24" r="3" fill="#3b3f42"/><circle cx="26" cy="27" r="2.5" fill="#3b3f42"/>',
    resin: '<rect x="8" y="6" width="24" height="28" rx="4" fill="none" stroke="#1b6fa8" stroke-width="3"/><circle cx="15" cy="16" r="3.5" fill="#e0a21b"/><circle cx="25" cy="15" r="3.5" fill="#e0a21b"/><circle cx="19" cy="25" r="3.5" fill="#e0a21b"/><circle cx="27" cy="27" r="3" fill="#e0a21b"/>',
    uf: '<path d="M6 20h28" stroke="#1b6fa8" stroke-width="3"/><path d="M12 8v24M20 8v24M28 8v24" stroke="#5fb0d6" stroke-width="2" stroke-dasharray="2 2"/>',
    ro: '<rect x="6" y="12" width="28" height="16" rx="8" fill="none" stroke="#1b6fa8" stroke-width="3"/><path d="M10 20h20" stroke="#5fb0d6" stroke-width="3"/><path d="M20 28v8" stroke="#d6127e" stroke-width="3"/>',
    ret: '<path d="M6 26 Q14 18 20 26 T34 26" fill="none" stroke="#1b6fa8" stroke-width="4"/><path d="M20 4v14m-6-6 6 6 6-6" fill="none" stroke="#2f7d3a" stroke-width="3"/>'
  };
  var STATIONS = [
    ['intake', 'Водозабор', 'решётка и рыбозащитная сетка'],
    ['wave', 'Волновой фильтр', 'мусор, ветки, пластик'],
    ['turbine', 'Турбина', 'энергия для всей станции', 'power'],
    ['settle', 'Отстойник', 'песок и ил вместе с металлами'],
    ['carbon', 'Уголь', 'сорбция растворённых металлов'],
    ['resin', 'Смолы', 'ионный обмен: медь, свинец, кадмий, цинк'],
    ['uf', 'Ультрафильтрация', 'мелкая взвесь и коллоиды'],
    ['ro', 'Обратный осмос', 'только для части воды'],
    ['ret', 'Возврат в реку', 'датчики на выходе']
  ];
  function route() {
    var box = $('#route'); if (!box) return;
    box.innerHTML = '<span class="route-token" aria-hidden="true"></span>' + STATIONS.map(function (s) {
      return '<div class="st' + (s[3] ? ' ' + s[3] : '') + '"><div class="st-dot"><svg viewBox="0 0 40 40" aria-hidden="true">' + ST_IC[s[0]] + '</svg></div><h4>' + s[1] + '</h4><p>' + s[2] + '</p></div>';
    }).join('');
  }

  /* ---------- calculator ---------- */
  function calc() {
    var q = $('#in-q'), h = $('#in-h'); if (!q || !h) return;
    var chips = document.querySelectorAll('.chip');
    function upd() {
      var Q = +q.value, Hh = +h.value;
      var P = 1000 * 9.81 * Q * Hh * 0.8 / 1000;
      var base = Q * 1000 * 9.81 * 5 / 0.7 / 1000;
      var roPerQ = 1000 * 9.81 * 101.3 / 0.7 / 1000;
      var rest = P - base, top = Math.max(P, base);
      $('#out-q').textContent = fmt(Q, 1) + ' м³/с';
      $('#out-h').textContent = fmt(Hh, Hh % 1 ? 1 : 0) + ' м';
      $('#q-share').textContent = 'Это ' + Math.round(Q / 11.2 * 100) + '% среднего расхода Аксу (11,2 м³/с). Остальное течёт по руслу.';
      $('#out-p').textContent = grp(P);
      $('#out-day').textContent = '≈ ' + grp(P * 24) + ' кВт·ч в сутки';
      $('#out-base').textContent = grp(base) + ' кВт';
      $('#bar-base').style.width = (Math.min(base, top) / top * 100).toFixed(1) + '%';
      var roBar = $('#bar-ro'), roOut = $('#out-ro'), verdict = $('#out-verdict'), lbl = roBar.parentNode.previousElementSibling;
      if (rest >= 0) {
        var share = rest / roPerQ / Q * 100;
        lbl.textContent = 'Остаток на обратный осмос';
        roBar.className = 'ro'; roBar.style.width = (rest / top * 100).toFixed(1) + '%'; roOut.textContent = grp(rest) + ' кВт';
        verdict.textContent = 'Хватает на базовую очистку всей воды из канала и на осмос для ' + (share < 1 ? fmt(share, 1) : Math.round(share)) + '% этой воды.';
      } else {
        lbl.textContent = 'Не хватает';
        roBar.className = 'bad'; roBar.style.width = (-rest / top * 100).toFixed(1) + '%'; roOut.textContent = grp(-rest) + ' кВт';
        verdict.textContent = 'Своей энергии мало: станции нужен излишек ВОЭС-1 по сети, или она должна брать меньше воды.';
      }
      Array.prototype.forEach.call(chips, function (c) { c.classList.toggle('on', +c.getAttribute('data-q') === Q && +c.getAttribute('data-h') === Hh); });
    }
    q.addEventListener('input', upd); h.addEventListener('input', upd);
    Array.prototype.forEach.call(chips, function (c) { c.addEventListener('click', function () { q.value = c.getAttribute('data-q'); h.value = c.getAttribute('data-h'); upd(); }); });
    upd();
  }

  /* ---------- before / after: site near Taussamaly (1200 x 950, 6.71 m/px) ---------- */
  function offsetLine(pts, d) {
    return pts.map(function (p, i) {
      var a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
      return [p[0] - ty / l * d, p[1] + tx / l * d];
    });
  }
  function pathOf(pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(''); }
  function nearestY(pts, y) { var best = pts[0]; pts.forEach(function (p) { if (Math.abs(p[1] - y) < Math.abs(best[1] - y)) best = p; }); return best; }
  function site() {
    var bef = $('#ba-before'), aft = $('#ba-after-svg'); if (!bef || !aft || !SITE) return;
    var rv = SITE.river, P = SITE.places, rp = pathOf(rv);
    var riverLine = '<path d="' + rp + '" fill="none" stroke="#2fd3f5" stroke-width="4" stroke-linejoin="round"/>';
    var towns = '<circle cx="' + P.zhansugurov[0] + '" cy="' + P.zhansugurov[1] + '" r="6" fill="#fff"/>' + label(P.zhansugurov[0] + 10, P.zhansugurov[1] - 10, 'Жансугуров', '', 'start', 28) +
      '<circle cx="' + P.taussamaly[0] + '" cy="' + P.taussamaly[1] + '" r="6" fill="#fff"/>' + label(P.taussamaly[0] + 12, P.taussamaly[1] + 30, 'Таусамалы', '', 'start', 26) +
      '<circle cx="' + P.esebulatova[0] + '" cy="' + P.esebulatova[1] + '" r="6" fill="#fff"/>' + label(P.esebulatova[0] - 12, P.esebulatova[1] - 12, 'Есеболат', '', 'end', 26) +
      label(990, 722, 'автодорога', '', 'middle', 22) + label(rv[8][0] + 16, rv[8][1], 'р. Аксу', 'wt', 'start', 30) +
      '<g transform="translate(40,915)"><line x1="0" y1="0" x2="' + (500 / SITE.mpp).toFixed(1) + '" y2="0" stroke="#fff" stroke-width="4"/>' + label(0, -12, '500 м', '', 'start', 22) + '</g>' +
      '<g transform="translate(1160,150)"><path d="M0,-34 L10,0 L0,-8 L-10,0Z" fill="#fff"/>' + label(0, 26, 'С', '', 'middle', 24) + '</g>';
    var src = function (x, y, t, anchor) { return '<circle cx="' + x + '" cy="' + y + '" r="11" fill="#e0631b" stroke="#fff" stroke-width="3"/>' + label(x + (anchor === 'end' ? -18 : 18), y + 8, t, 'bt', anchor || 'start', 25); };
    var bare = rv.filter(function (p) { return p[1] > 80 && p[1] < 640; });
    bef.innerHTML = riverLine +
      '<path d="' + pathOf(offsetLine(bare, 34)) + '" fill="none" stroke="#ff8a5c" stroke-width="5" stroke-dasharray="3 9" stroke-linecap="round"/>' +
      '<path d="' + pathOf(offsetLine(bare, -38)) + '" fill="none" stroke="#ff8a5c" stroke-width="5" stroke-dasharray="3 9" stroke-linecap="round"/>' +
      label(410, 470, 'голые берега', 'bt', 'end', 25) +
      src(850, 470, 'с полей: удобрения, медь') +
      src(470, 150, 'поля у реки', 'end') +
      src(560, 760, 'сток с трассы и посёлка') +
      src(445, 885, 'паводок: ил и мусор', 'end') +
      towns;
    // after
    var intake = nearestY(rv, 662), ret = nearestY(rv, 436), down = nearestY(rv, 220);
    var canal = [[intake[0] + 6, intake[1]], [intake[0] + 20, 612], [538, 540], [548, 462]];
    var beltL = offsetLine(rv, 42), beltR = offsetLine(rv, -42), zoneL = offsetLine(rv, 42 + 500 / SITE.mpp), zoneR = offsetLine(rv, -42 - 500 / SITE.mpp);
    var trees = '';
    [beltL, beltR].forEach(function (b) { b.forEach(function (p, i) { if (i % 2 === 0) trees += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (7 + (i * 7 % 5)) + '" fill="#3f9a4b" stroke="#1f5a2a" stroke-width="1.5"/>'; }); });
    aft.innerHTML =
      '<path d="' + pathOf(zoneL) + '" fill="none" stroke="#ff5fae" stroke-width="4" stroke-dasharray="14 9"/>' +
      '<path d="' + pathOf(zoneR) + '" fill="none" stroke="#ff5fae" stroke-width="4" stroke-dasharray="14 9"/>' +
      '<path d="' + pathOf(beltL) + '" fill="none" stroke="rgba(80,190,90,.55)" stroke-width="30" stroke-linejoin="round"/>' +
      '<path d="' + pathOf(beltR) + '" fill="none" stroke="rgba(80,190,90,.55)" stroke-width="30" stroke-linejoin="round"/>' + trees +
      '<path d="' + rp + '" fill="none" stroke="#5fe0ff" stroke-width="7" stroke-linejoin="round"/>' +
      '<path d="' + pathOf(canal) + '" fill="none" stroke="#0b5a7a" stroke-width="11" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<path d="' + pathOf(canal) + '" fill="none" stroke="#5fe0ff" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<path d="M574,446 L' + ret[0].toFixed(1) + ',' + ret[1].toFixed(1) + '" stroke="#5fe0ff" stroke-width="6" stroke-linecap="round"/>' +
      '<circle cx="' + (intake[0] + 6) + '" cy="' + intake[1] + '" r="13" fill="#0b5a7a" stroke="#5fe0ff" stroke-width="4"/>' +
      '<rect x="526" y="424" width="50" height="40" rx="3" fill="#d6127e" stroke="#fff" stroke-width="3"/>' +
      '<path d="M540 444 l8 -10 v8 h8 l-8 10 v-8z" fill="#fff"/>' +
      '<rect x="470" y="420" width="40" height="28" fill="#f2f2f2" stroke="#13242e" stroke-width="3"/>' +
      '<path d="M470 434 L410 404" stroke="#f2f2f2" stroke-width="5" stroke-dasharray="10 6"/>' +
      [[intake[0] + 34, intake[1] - 8], [ret[0] + 26, ret[1] - 2], [down[0] + 26, down[1]]].map(function (p) {
        return '<rect x="' + (p[0] - 9) + '" y="' + (p[1] - 9) + '" width="18" height="18" transform="rotate(45 ' + p[0] + ' ' + p[1] + ')" fill="#ffd43b" stroke="#13242e" stroke-width="2.5"/>';
      }).join('') +
      label(551, 408, 'ВОЭС-1', 'pt', 'middle', 32) +
      label(568, 560, 'канал 1,4 км, напор ≈ 18 м', '', 'start', 23) +
      label(intake[0] - 26, intake[1] - 4, 'водозабор с', '', 'end', 23) + label(intake[0] - 26, intake[1] + 22, 'рыбозащитной сеткой', '', 'end', 23) +
      label(462, 410, 'площадка цилиндров', '', 'end', 22) +
      label(down[0] + 46, down[1] + 8, 'датчик ниже станции', '', 'start', 22) +
      label(beltR[30][0] - 30, beltR[30][1] - 4, 'тугайный пояс', 'gt', 'end', 25) +
      (function () { var Z = zoneL[0][0] > zoneR[0][0] ? zoneL : zoneR, p = nearestY(Z, 300); return label(p[0] + 14, p[1], 'граница', 'pt', 'start', 23) + label(p[0] + 14, p[1] + 26, 'водоохранной зоны', 'pt', 'start', 23); })() +
      towns;
    var box = $('#ba-box'), range = $('#ba-range'), after = $('#ba-after'), handle = $('#ba-handle');
    function setPos(v) { after.style.clipPath = 'inset(0 0 0 ' + v + '%)'; after.style.webkitClipPath = 'inset(0 0 0 ' + v + '%)'; handle.style.left = v + '%'; }
    range.addEventListener('input', function () { setPos(range.value); });
    function animateTo(v) {
      var from = +range.value, t0 = null;
      function st(ts) { if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / 500), e = k * k * (3 - 2 * k), val = from + (v - from) * e; range.value = val; setPos(val); if (k < 1) requestAnimationFrame(st); }
      requestAnimationFrame(st);
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-ba]'), function (b) { b.addEventListener('click', function () { animateTo(+b.getAttribute('data-ba')); }); });
    setPos(range.value);
  }

  /* ---------- basin zones map ---------- */
  function basin() {
    var svg = $('#basin-svg'), leg = $('#basin-legend'); if (!svg || !G) return;
    var full = riverPath(0, 999), area = riverPath(65, 999) + deltaPath().replace(/^M/, 'L');
    var v1 = rAt(67), v2 = rAt(108), v3 = rAt(218), post = rAt(228), m = pl('matay'), dump = [0.30 * BW, 0.47 * BH];
    var zh = pl('zhansugurov'), ak = pl('aksu'), mouth = pl('mouth');
    var common = '<path d="' + full + '" fill="none" stroke="#2fd3f5" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="' + deltaPath() + '" fill="none" stroke="#2fd3f5" stroke-width="3.5" stroke-dasharray="9 7"/>' +
      '<circle cx="' + zh[0] + '" cy="' + zh[1] + '" r="6" fill="#fff"/>' + label(zh[0] - 16, zh[1] + 10, 'Жансугуров', '', 'end', 34) +
      '<circle cx="' + ak[0] + '" cy="' + ak[1] + '" r="6" fill="#fff"/>' + label(ak[0] - 16, ak[1] + 10, 'с. Аксу', '', 'end', 34) +
      label(mouth[0] + 18, mouth[1] - 10, 'залив Кукан', 'wt', 'start', 34) + label(250, 70, 'оз. Балкаш', 'wt', 'middle', 42);
    var sq = function (p, fill, stroke) { return '<rect x="' + (p[0] - 11) + '" y="' + (p[1] - 11) + '" width="22" height="22" rx="3" fill="' + fill + '" stroke="' + (stroke || '#fff') + '" stroke-width="3"/>'; };
    var before = '<g id="bm-b">' +
      '<ellipse cx="1000" cy="712" rx="120" ry="62" fill="rgba(224,99,27,.15)" stroke="#ff8a5c" stroke-width="4" stroke-dasharray="10 7"/>' + label(1000, 816, 'орошаемые поля', 'bt', 'middle', 32) +
      '<ellipse cx="770" cy="842" rx="70" ry="40" fill="rgba(224,99,27,.15)" stroke="#ff8a5c" stroke-width="4" stroke-dasharray="10 7"/>' +
      '<circle cx="' + v1[0] + '" cy="' + (v1[1] + 40) + '" r="11" fill="#e0631b" stroke="#fff" stroke-width="3"/>' + label(v1[0] + 20, v1[1] + 52, 'паводки: ил и мусор', 'bt', 'start', 32) +
      sq(post, '#fff', '#d6127e') + label(m[0] - 20, m[1] + 60, 'пост Матай: 3 класс', 'bt', 'start', 32) + label(m[0] - 20, m[1] + 94, '(1 полугодие 2025)', 'bt', 'start', 28) +
      label(250, 114, 'бессточное: металлы копятся', 'bt', 'middle', 32) +
      '</g>';
    var after = '<g id="bm-a">' +
      '<path d="' + area + '" fill="none" stroke="rgba(80,190,90,.75)" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<path d="' + full + '" fill="none" stroke="#5fe0ff" stroke-width="4" stroke-linejoin="round"/>' +
      sq(v1, '#d6127e') + label(v1[0] + 22, v1[1] + 10, 'ВОЭС-1', 'pt', 'start', 36) +
      sq(v2, '#d6127e') + label(v2[0] + 22, v2[1] + 10, 'ВОЭС-2', 'pt', 'start', 36) +
      sq(v3, '#d6127e') + label(v3[0] + 4, v3[1] + 46, 'ВОЭС-3', 'pt', 'middle', 36) +
      sq(post, '#fff', '#d6127e') + label(post[0] - 18, post[1] - 18, 'пост', 'pt', 'end', 30) +
      sq([m[0] + 26, m[1] - 22], '#a8551b') + label(m[0] + 46, m[1] - 34, 'цех у ст. Матай', '', 'start', 34) +
      '<rect x="' + (dump[0] - 13) + '" y="' + (dump[1] - 11) + '" width="26" height="22" fill="url(#hatch)" stroke="#fff" stroke-width="3"/>' +
      label(dump[0], dump[1] + 44, 'полигон', '', 'middle', 34) + label(dump[0], dump[1] + 76, 'место уточнят изыскания', '', 'middle', 26) +
      '<path d="M' + v1[0] + ',' + v1[1] + ' L' + (v2[0] + 2) + ',' + v2[1] + '" stroke="#ff5fae" stroke-width="3" stroke-dasharray="2 6" stroke-linecap="round"/>' +
      '</g>';
    svg.innerHTML = '<defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#c9a27a"/><path d="M0 0V8" stroke="#7a5a3a" stroke-width="4"/></pattern></defs>' + common + before + after;
    var LEG = {
      b: [['sym-field', 'орошаемые поля: забор воды и смыв'], ['sym-src', 'паводки несут ил и мусор'], ['sym-post', 'пост Казгидромета, вода 3 класса'], ['sym-river', 'русло Аксу']],
      a: [['sym-voes', 'ВОЭС-1, ВОЭС-2, ВОЭС-3'], ['sym-belt', 'водоохранная зона с тугайным поясом (шире масштаба)'], ['sym-proc', 'цех переработки металлов у Турксиба'], ['sym-dump', 'полигон для неперерабатываемых отходов'], ['sym-post', 'пост Казгидромета: проверка результата'], ['sym-zone', 'излишек энергии ВОЭС-1 по сети']]
    };
    var bB = $('#bm-before'), bA = $('#bm-after');
    function mode(m2) {
      document.getElementById('bm-b').style.display = m2 === 'b' ? '' : 'none';
      document.getElementById('bm-a').style.display = m2 === 'a' ? '' : 'none';
      bB.setAttribute('aria-selected', m2 === 'b'); bA.setAttribute('aria-selected', m2 === 'a');
      leg.innerHTML = '<h3 class="h3">' + (m2 === 'a' ? 'После' : 'Сейчас') + '</h3><ul>' + LEG[m2].map(function (l) { return '<li><i class="sym ' + l[0] + '"></i>' + l[1] + '</li>'; }).join('') + '</ul>';
    }
    bB.addEventListener('click', function () { mode('b'); }); bA.addEventListener('click', function () { mode('a'); });
    mode('a');
  }

  /* ---------- timeline, KPI, Karatal chart ---------- */
  var STAGES = [
    ['1 год', 'Обследование', 'Пробы воды и ила каждые 20 км, поиск источников, изыскания площадок, оценка воздействия на среду, разрешения.', 'Пока не известно, откуда идут металлы, нельзя выбрать ступени очистки и места для станций.'],
    ['1–3 год', 'Водоохранная зона', 'Уборка берегов, посадка тугайного пояса, полив первые два года.', 'Это самое дешёвое мероприятие, а деревья растут годами, поэтому начинаем рано.'],
    ['2–3 год', 'Пилотная ВОЭС-1 у Таусамалы', 'Испытываем волновой фильтр и все ступени очистки, меряем энергию.', 'Здесь больше всего энергии. Ошибки дешевле найти на одной станции, чем на трёх.'],
    ['3–4 год', 'Цех у ст. Матай и полигон', 'Цех переработки металлов и изолированный полигон.', 'К этому времени у пилотной станции накопится ил и смолы, их нужно куда-то везти.'],
    ['4–6 год', 'ВОЭС-2 и ВОЭС-3', 'Строим по результатам пилота. Низконапорные станции получают излишек энергии ВОЭС-1.', 'Ставим ниже полей и перед дельтой, чтобы защитить Балкаш.'],
    ['всегда', 'Мониторинг и переход в ГЭС', 'Датчики и бюллетени Казгидромета. Когда вода три года подряд 1–2 класса, снимаем фильтры и переносим модули на Каратал.', 'Без замеров нельзя доказать, что реке стало лучше.']
  ];
  function timeline() {
    var box = $('#timeline'); if (!box) return;
    box.innerHTML = STAGES.map(function (s) {
      return '<li class="tl"><span class="tl-when">' + s[0] + '</span><span class="tl-dot"></span><div><h4>' + s[1] + '</h4><p>' + s[2] + '</p></div><p class="why-now"><span class="lbl">Почему в этот момент</span>' + s[3] + '</p></li>';
    }).join('');
    var kv = $('#kpi-sed');
    if (kv) kv.innerHTML = [['Pb', '6,79'], ['Mn', '166,2'], ['Zn', '1,83'], ['Cu', '0,15']].map(function (v) { return '<div class="kv"><b>' + v[1] + '</b><span>' + v[0] + ', 2025</span></div>'; }).join('');
    var pb = $('#pb-chart');
    if (pb) {
      var rows = [['Каратал, мост', 70.78], ['Каратал, Уштобе', 56.21], ['Каратал, Текели', 55.49], ['Аксу, Матай', 6.79, 'aksu']];
      pb.innerHTML = rows.map(function (r) { return '<div class="pb-row' + (r[2] ? ' ' + r[2] : '') + '"><span>' + r[0] + '</span><span class="pb-bar"><i style="width:' + (r[1] / 75 * 100).toFixed(1) + '%"></i></span><b>' + fmt(r[1], 1) + '</b></div>'; }).join('') +
        '<p class="small" style="margin:4px 0 0">свинец в иле, мг/кг, 1 полугодие 2025</p>';
    }
  }

  /* ---------- FAQ and sources ---------- */
  var FAQ = [
    ['Почему не построить сразу ГЭС?', 'ГЭС с плотиной перекроет путь рыбе, а водохранилище будет задерживать ил вместе с металлами, и они начнут копиться прямо в нём. У ВОЭС плотины нет. В ГЭС её превратим, когда вода станет чистой.'],
    ['Хватит ли энергии на обратный осмос для всей воды?', 'Нет, и мы это посчитали. Осмос для всего канала ВОЭС-1 (2 м³/с) требует около 2800 кВт, а турбина даёт около 280. Поэтому осмос работает только для 5% воды и для самых грязных мест, а основную работу делают уголь и смолы.'],
    ['Не навредит ли станция рыбе?', 'Плотины нет, по руслу всегда идёт основная часть стока. На водозаборе рыбозащитная сетка. На низконапорных ВОЭС-2 и ВОЭС-3 можно поставить шнековые турбины (винт Архимеда): рыба проходит через них почти без травм.'],
    ['Медь может быть природной. Зачем тогда чистить?', 'Магний выше фона, и за год вода ухудшилась со 2 до 3 класса. Балкаш бессточный, поэтому даже природные металлы копятся в нём годами. А ещё ВОЭС ловят ил и мусор паводков.'],
    ['Куда денутся металлы?', 'Ил, отработанные смолы и концентрат едут в цех у ст. Матай. Медь, цинк и свинец выделяют и продают слитками. Остаток кладут на полигон с изоляцией.'],
    ['Почему полигон, а не просто закопать?', 'Из обычной ямы металлы уйдут с грунтовыми водами обратно в реку. На полигоне дно из глины и плёнки, а скважины вокруг показывают, нет ли утечки.'],
    ['Кто будет платить?', 'Стоимость в задании не оценивается. Но у проекта есть свои доходы: продажа металлов и излишка электроэнергии.'],
    ['Почему работы идут именно в таком порядке?', 'Сначала узнаём источники, иначе фильтры будут лечить следствие. Посадки начинаем рано, потому что деревья растут годами. Пилот строим раньше остальных станций, чтобы исправить ошибки на одной.']
  ];
  var SRC = [
    ['РГП «Казгидромет». Информационный бюллетень о состоянии окружающей среды г. Алматы, Алматинской и Жетысуской областей за 1 полугодие 2025 года: качество воды и донные отложения, р. Аксу, ст. Матай.', 'https://www.kazhydromet.kz/uploads/calendar/275/polugodie_1_file/697985282b969almaty-i-almatinskaya-oblast-rus-2025-polgodovoy.pdf'],
    ['РГП «Казгидромет». Тот же бюллетень за 1 полугодие 2024 года.', 'https://www.kazhydromet.kz/uploads/calendar/184/polugodie_1_file/6698e25f6ee17almaty-i-almatinskaya-oblast-rus-2024-polugodovoy.pdf'],
    ['Аксу (река, впадает в Балхаш). Википедия. Длина, площадь бассейна, расход, минерализация, устье приведены по изданию «Казахстан. Национальная энциклопедия», т. I, 2004, с. 151.', 'https://ru.wikipedia.org/wiki/Аксу_(река,_впадает_в_Балхаш)'],
    ['Aksu (Lake Balkhash). Wikipedia: сток в Балкаш ограничен из-за орошения.', 'https://en.wikipedia.org/wiki/Aksu_(Lake_Balkhash)'],
    ['Правила установления границ водоохранных зон и полос. Приказ Министра водных ресурсов и ирригации РК № 120-НҚ от 9 июня 2025 года, п. 13 (пойма плюс 500 м).', 'https://adilet.zan.kz/rus/docs/V2500036238'],
    ['OpenStreetMap, участники. Русло реки Аксу (relation 19186384) и населённые пункты. Лицензия ODbL.', 'https://www.openstreetmap.org/relation/19186384'],
    ['Sentinel-2 cloudless 2024, EOX IT Services GmbH (содержит изменённые данные Copernicus Sentinel 2024). Спутниковые снимки для карт и 3D-полёта.', 'https://s2maps.eu'],
    ['Terrain Tiles, AWS Open Data (Mapzen; рельеф по данным SRTM и др.). Высоты для 3D-полёта и продольного профиля.', 'https://registry.opendata.aws/terrain-tiles/'],
    ['Natural Earth. Граница Казахстана и озёра для врезки.', 'https://www.naturalearthdata.com'],
    ['Фото: Coopypasted, «Ущелье реки Аксу вниз по течению» и «вверх по течению», CC BY-SA 4.0, Wikimedia Commons.', 'https://commons.wikimedia.org/wiki/File:Ущелье_реки_Аксу_вниз_по_течению.jpg'],
    ['Фото: Arba Travel, «Джунгарский Алатау», CC BY-SA 4.0; On The Hidden Mountain, «Ледник Жамбыла», CC0. Wikimedia Commons.', 'https://commons.wikimedia.org/wiki/File:Джунгарский_Алатау.jpg'],
    ['Фото: Nikolai Bulykin, «Матай, станция», CC BY-SA 4.0; My cardio, «Tugay forest in autumn», CC BY-SA 4.0. Wikimedia Commons.', 'https://commons.wikimedia.org/wiki/File:Матай,_станция.jpg'],
    ['Фото: Bugman, «Ion exchange resin beads», public domain; David Shankbone, «Reverse osmosis membrane element layers», CC BY 3.0. Wikimedia Commons.', 'https://commons.wikimedia.org/wiki/File:Reverse_osmosis_membrane_element_layers.jpg'],
    ['Схема и принцип волнового фильтра: разработка команды проекта.', '']
  ];
  function faqSrc() {
    var f = $('#faq'); if (f) f.innerHTML = FAQ.map(function (q) { return '<details><summary>' + q[0] + '</summary><p>' + q[1] + '</p></details>'; }).join('');
    var s = $('#src'); if (s) s.innerHTML = SRC.map(function (r) { return '<li>' + r[0] + (r[1] ? ' <a href="' + encodeURI(r[1]).replace(/%25/g, '%') + '" target="_blank" rel="noopener">' + r[1].replace(/^https?:\/\//, '').split('/')[0] + '</a>' : '') + '</li>'; }).join('');
  }

  function run(fn) { try { fn(); } catch (e) { if (window.console) console.error(e); } }
  [terrMap, inset, sedTable, measures, waveFilter, route, calc, site, basin, timeline, faqSrc].forEach(run);
})();
