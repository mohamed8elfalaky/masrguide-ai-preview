/* MasrGuide Intelligence Engine (MIE) v0.1 - runs in the browser and in Node, no keys, no network.
   Components: text normalisation, data-derived gazetteer, trained intent classifier (softmax regression),
   trained name-lookup ranker (logistic regression), tools (search / compare / access / food / budget / plan / edit),
   template answers (ar + en) with verified / estimate / unknown labels, and a verification pass. */
(function (root) {
  'use strict';

  /* ---------- text ---------- */
  var AR_DIG = '٠١٢٣٤٥٦٧٨٩';
  function norm(s) {
    s = String(s == null ? '' : s).toLowerCase();
    s = s.replace(/[٠-٩]/g, function (d) { return AR_DIG.indexOf(d); });
    s = s.replace(/[\u064B-\u0652\u0640\u060C\u061B\u061F\u066A-\u066D]/g, ' ');
    s = s.replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
    s = s.replace(/[^\u0600-\u06FFa-z0-9\s.]/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();
    return s;
  }
  function stem(w) { // light Arabic stemmer: strip ال / وال / بال / لل prefixes only
    if (/^[a-z0-9]/.test(w)) return w.length > 4 ? w.replace(/(ies|es|s)$/, '') : w;
    var r = w.replace(/^(وال|بال|كال|فال)/, '').replace(/^ال/, '').replace(/^لل/, '');
    return r.length >= 2 ? r : w;
  }
  function toks(s) { return norm(s).split(' ').filter(Boolean).map(stem); }
  function trigrams(s) { s = ' ' + norm(s).replace(/\s+/g, ' ') + ' '; var o = {}; for (var i = 0; i < s.length - 2; i++) o[s.substr(i, 3)] = 1; return o; }
  function jacc(a, b) { var i = 0, u = 0, k; for (k in a) { u++; if (b[k]) i++; } for (k in b) if (!a[k]) u++; return u ? i / u : 0; }
  function hav(a, b, c, d) {
    var R = 6371, x = Math.PI / 180, dl = (c - a) * x, dn = (d - b) * x;
    var h = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a * x) * Math.cos(c * x) * Math.sin(dn / 2) * Math.sin(dn / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  /* ---------- lexicons (categories, words) ---------- */
  var CAT_LEX = {
    religious: ['ديني', 'دينيه', 'جامع', 'مسجد', 'كنيسه', 'دير', 'ديره', 'اديره', 'مساجد', 'كنايس', 'اسلامي', 'قبطي', 'مسيحي', 'religious', 'mosque', 'church', 'monastery', 'islamic', 'coptic', 'pilgrimage', 'holy'],
    cultural: ['اثار', 'اثاري', 'اثريه', 'تاريخ', 'تاريخي', 'تاريخيه', 'متحف', 'متاحف', 'معبد', 'معابد', 'فرعوني', 'فراعنه', 'قلعه', 'قلاع', 'هرم', 'اهرامات', 'ثقافي', 'ثقافيه', 'historical', 'history', 'museum', 'museums', 'temple', 'temples', 'pharaonic', 'ancient', 'cultural', 'heritage', 'monument', 'monuments', 'castle', 'fort'],
    entertainment: ['ترفيه', 'ترفيهي', 'ترفيهيه', 'شاطي', 'شواطي', 'بحر', 'ملاهي', 'حديقه', 'حدائق', 'مول', 'سينما', 'خروجه', 'تغيير', 'استجمام', 'beach', 'beaches', 'fun', 'park', 'parks', 'mall', 'entertainment', 'recreational', 'recreation', 'amusement', 'relax', 'nightlife', 'cruise'],
    therapeutic: ['علاج', 'علاجي', 'علاجيه', 'استشفاء', 'طبي', 'طبيعي', 'سبا', 'كبريت', 'عيون', 'spa', 'medical', 'therapeutic', 'therapy', 'healing', 'wellness', 'sulphur', 'sulfur', 'hot', 'springs'],
    sports: ['رياضه', 'رياضي', 'رياضيه', 'غوص', 'غطس', 'تسلق', 'جولف', 'سباق', 'ركوب', 'sport', 'sports', 'diving', 'snorkeling', 'climbing', 'golf', 'kitesurf', 'surfing', 'hiking', 'adventure'],
    safari: ['سفاري', 'صحرا', 'صحراء', 'صحراوي', 'رمال', 'كثبان', 'واحه', 'واحات', 'باغي', 'جبل', 'safari', 'desert', 'oasis', 'dunes', 'camping', 'quad', 'jeep']
  };
  var CAT_NAMES = {
    religious: { ar: 'سياحة دينية', en: 'Religious' }, cultural: { ar: 'سياحة ثقافية وتاريخية', en: 'Cultural & historical' },
    entertainment: { ar: 'سياحة ترفيهية', en: 'Recreational' }, therapeutic: { ar: 'سياحة علاجية', en: 'Medical / therapeutic' },
    sports: { ar: 'سياحة رياضية', en: 'Sports' }, safari: { ar: 'سياحة سفاري', en: 'Safari' }
  };
  var CAT_STEM = {}; Object.keys(CAT_LEX).forEach(function (c) { CAT_LEX[c].forEach(function (w) { CAT_STEM[stem(norm(w))] = c; }); });
  var MEAL = { breakfast: ['فطار', 'افطار', 'فطور', 'breakfast'], lunch: ['غدا', 'غدي', 'غداء', 'lunch'], dinner: ['عشا', 'عشاء', 'dinner', 'supper'] };
  var DAYWORD = { 1: ['واحد', 'اول', 'الاول', 'first', '1st', 'one'], 2: ['تاني', 'ثاني', 'التاني', 'الثاني', 'second', '2nd', 'two'], 3: ['تالت', 'ثالث', 'التالت', 'الثالث', 'third', '3rd', 'three'], 4: ['رابع', 'الرابع', 'fourth', '4th', 'four'], 5: ['خامس', 'الخامس', 'fifth', '5th', 'five'] };
  var NUMWORD = { 'يوم': 1, 'يومين': 2, 'تلات': 3, 'ثلاث': 3, 'ثلاثه': 3, 'تلاته': 3, 'اربع': 4, 'اربعه': 4, 'خمس': 5, 'خمسه': 5, 'ست': 6, 'سته': 6, 'سبع': 7, 'سبعه': 7, 'اسبوع': 7, 'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, 'seven': 7, 'week': 7, 'weekend': 2 };

  /* ---------- model: build from data ---------- */
  function Engine(data, model) {
    this.d = data; this.model = model || null;
    var self = this, d = data;
    this.byId = {}; d.places.forEach(function (p) { self.byId[p.id] = p; });
    this.govById = {}; d.govs.forEach(function (g) { self.govById[g.id] = g; });
    // gazetteer: governorates + cities, all derived from data
    this.gaz = {}; // normalized phrase -> {gov, city?}
    function addG(phrase, gov, city) { var k = norm(phrase).split(' ').map(stem).join(' '); if (k.length >= 3 && !self.gaz[k]) self.gaz[k] = { gov: gov, city: city || null }; }
    d.govs.forEach(function (g) {
      addG(g.ar, g.id); addG(g.en, g.id);
      g.cities.forEach(function (c) { addG(c.ar, g.id, c.en); addG(c.en, g.id, c.en); });
    });
    d.places.forEach(function (p) { if (p.city) { addG(p.city.ar || '', p.gov, p.city.en); addG(p.city.en || '', p.gov, p.city.en); } });
    var ALIAS = { 'اسكندريه': 'alexandria', 'alex': 'alexandria', 'سيوه': 'matrouh', 'siwa': 'matrouh', 'الساحل الشمالي': 'matrouh', 'north coast': 'matrouh', 'سينا': 'south-sinai', 'سيناء': 'south-sinai', 'sinai': 'south-sinai', 'شرم': 'south-sinai', 'دهب': 'south-sinai', 'غردقه': 'red-sea', 'الغردقه': 'red-sea', 'مرسي علم': 'red-sea', 'وادي الجديد': 'new-valley', 'new valley': 'new-valley', 'الواحات': 'giza', 'فيوم': 'fayoum', 'zagazig': 'sharqia', 'زقازيق': 'sharqia', 'منصوره': 'dakahlia', 'mansoura': 'dakahlia', 'طنطا': 'gharbia', 'tanta': 'gharbia', 'مصر': null };
    Object.keys(ALIAS).forEach(function (k) { if (ALIAS[k]) addG(k, ALIAS[k]); });
    // town-level gazetteer (governorate fallback, labeled approximate)
    var TOWNS = {"sharqia": "ابوكبير|ابو كبير|abu kabir|abou kebir|abo kebir|abokbeer|فاقوس|faqous|فاقوس|ههيا|hehia|منيا القمح|minya el qamh|ديرب نجم|diarb negm|الحسينيه|husseiniya|كفر صقر|kafr saqr|الابراهيميه|ibrahimiya|مشتول السوق|mashtool|القرين|el qurein|بلبيس|belbeis|الصالحيه|salhia|ابو حماد|abu hammad|زقازيق|zagazig|العاشر|10th of ramadan|tenth of ramadan", "dakahlia": "ميت غمر|mit ghamr|طلخا|talkha|دكرنس|dekernes|السنبلاوين|sinbellawein|بلقاس|belqas|المطريه|matareya|شربين|sherbin|بني عبيد|beni ebeid|المنزله|manzala|ميت سلسيل|mit salsil|نبروه|nabaroh|المنصوره|mansoura", "gharbia": "المحله الكبري|المحله|mahalla|el mahalla|كفر الزيات|kafr el zayat|زفتي|zefta|سمنود|samannoud|بسيون|basyoun|قطور|qutur|السنطه|santa|طنطا|tanta", "monufia": "شبين الكوم|shebin el kom|منوف|menouf|السادات|sadat city|قويسنا|quesna|اشمون|ashmoun|بركه السبع|berket el sab|الباجور|bagour", "qalyubia": "بنها|benha|شبرا الخيمه|shubra el kheima|شبرا الخيمة|قليوب|qalyub|الخانكه|khanka|كفر شكر|kafr shokr|طوخ|tukh|القناطر|qanater|العبور|obour|الخصوص|khosous|شبين القناطر|shibin el qanater", "beheira": "دمنهور|damanhour|كفر الدوار|kafr el dawwar|رشيد|rashid|rosetta|ابو حمص|abu hummus|ايتاي البارود|itay el barud|ادكو|edko|وادي النطرون|wadi el natrun|حوش عيسي|hosh issa|الدلنجات|delengat|كوم حماده|kom hamada|شبراخيت|shubrakhit", "kafr-el-sheikh": "دسوق|desouk|بلطيم|baltim|مطوبس|metoubes|fuwwah|سيدي سالم|sidi salem|الحامول|hamoul|قلين|qallin", "damietta": "دمياط الجديده|new damietta|رأس البر|راس البر|ras el bar|فارسكور|faraskur|كفر سعد|kafr saad|الزرقا|zarqa|كفر البطيخ|kafr el battikh", "ismailia": "القنطره|qantara|فايد|fayed|التل الكبير|tel el kebir|القصاصين|qassasin|ابو صوير|abu sweir", "suez": "العين السخنه|ain sokhna|sokhna|السخنه|الجناين|ganayen", "port-said": "بورفؤاد|بور فؤاد|port fouad|port fuad|الضواحي|dawahy", "giza": "6 اكتوبر|السادس من اكتوبر|اكتوبر|6th of october|6 october|october city|الشيخ زايد|sheikh zayed|الهرم|haram|الدقي|dokki|العجوزه|agouza|امبابه|imbaba|الوراق|warraq|البدرشين|badrashin|العياط|ayat|اطفيح|atfih|الحوامديه|hawamdeya|حدائق الاهرام|hadayek el ahram|المنيب|moneeb|فيصل الجيزه|ابو النمرس|abu el numros|الواحات البحريه|bahariya|bawiti|الباويطي|ميت عقبه|mit okba|المهندسين|mohandessin|بولاق الدكرور|boulaq dakrour", "cairo": "مدينه نصر|nasr city|مصر الجديده|heliopolis|المعادي|maadi|التجمع|new cairo|القاهره الجديده|التجمع الخامس|fifth settlement|الشروق|shorouk|الرحاب|rehab|مدينتي|madinaty|المقطم|mokattam|حلوان|helwan|شبرا|shubra|عين شمس|ain shams|المطريه القاهره|matariya|دار السلام|dar el salam|الزيتون|zeitoun|السيده زينب|sayeda zeinab|العباسيه|abbasia|الزمالك|zamalek|وسط البلد|downtown|مصر القديمه|old cairo|15 مايو|15 may|badr city|العاصمه الاداريه|new capital|administrative capital|التبين|tebbin", "alexandria": "المنتزه|montaza|سيدي جابر|sidi gaber|سموحه|smouha|العجمي|agami|ابو قير|abu qir|abukir|برج العرب|borg el arab|العامريه|amreya|كليوباترا|cleopatra|محرم بك|moharam bek|المنشيه|mansheya|لوران|laurent|سيدي بشر|sidi bishr|اسكندريه", "fayoum": "سنورس|sennoures|طامية|tamiya|ابشواي|ibshway|اطسا|itsa|يوسف الصديق|youssef el seddik|قارون|qarun|الفيوم", "beni-suef": "الواسطي|wasta|اهناسيا|ahnasia|ببا|biba|الفشن|fashn|سمسطا|sumusta|بني سويف", "minya": "ملوي|mallawi|مغاغه|maghagha|ابو قرقاص|abu qurqas|سمالوط|samalut|بني مزار|beni mazar|العدوه|adwa|المنيا|مطاي|matai|دير مواس|deir mawas", "asyut": "ديروط|dairut|القوصيه|qusiya|ابنوب|abnub|منفلوط|manfalut|ابوتيج|abu tig|صدفا|sedfa|الغنايم|ghanayem|البداري|badari|اسيوط", "sohag": "جرجا|girga|اخميم|akhmim|طهطا|tahta|المراغه|maragha|طما|tema|البلينا|balyana|المنشاه|manshah|سوهاج|دار السلام سوهاج|ساقلته|saqulta", "qena": "نجع حمادي|nag hammadi|دشنا|dishna|قوص|qus|فرشوط|farshut|ابوتشت|abu tesht|قفط|qift|نقاده|naqada|قنا", "luxor": "ارمنت|armant|اسنا|esna|البياضيه|bayadiya|القرنه|qurna|الاقصر", "aswan": "كوم امبو|kom ombo|ادفو|edfu|نصر النوبه|nasr nubia|دراو|daraw|ابو سمبل|abu simbel|الشلال|السباعيه|sibaiya|اسوان", "red-sea": "سفاجا|safaga|القصير|quseir|مرسي علم|marsa alam|راس غارب|ras gharib|الجونه|el gouna|gouna|سهل حشيش|sahl hasheesh|الغردقه|hurghada|شلاتين|shalateen|حلايب|halayeb", "south-sinai": "شرم الشيخ|sharm el sheikh|دهب|dahab|نويبع|nuweiba|طابا|taba|سانت كاترين|saint catherine|st catherine|راس سدر|ras sudr|الطور|el tor|ابو رديس|abu rudeis|رأس محمد|ras mohamed", "north-sinai": "العريش|el arish|arish|رفح|rafah|الشيخ زويد|sheikh zuweid|بئر العبد|bir el abd", "matrouh": "مرسي مطروح|مطروح|marsa matruh|matrouh|العلمين|alamein|الضبعه|dabaa|سيوه|siwa|سيدي براني|sidi barrani|السلوم|salloum|النجيله|negila|راس الحكمه|ras el hekma", "new-valley": "الخارجه|kharga|الداخله|dakhla|الفرافره|farafra|بلاط|balat"};
    Object.keys(TOWNS).forEach(function (gv) { TOWNS[gv].split('|').forEach(function (nm) { var k = norm(nm).split(' ').map(stem).join(' '); if (k.length >= 3 && !self.gaz[k]) self.gaz[k] = { gov: gv, city: null, approx: nm }; }); });
    // OSM towns/villages (unverified, origin-only: never treated as a destination, to avoid false hits)
    var OT = (typeof root !== 'undefined' && root.MIE_TOWNS) || (typeof globalThis !== 'undefined' && globalThis.MIE_TOWNS) || [];
    OT.forEach(function (t) { var k = norm(t[0]).split(' ').map(stem).join(' '); if (k.length >= 4 && !self.gaz[k]) self.gaz[k] = { gov: t[1], city: null, approx: t[0], onlyOrigin: true }; });
    this.gazKeys = Object.keys(this.gaz).sort(function (a, b) { return b.length - a.length; });
    // place index: token sets, trigrams, idf
    this.df = {}; var N = d.places.length;
    this.P = d.places.map(function (p) {
      var nameT = toks((p.name.ar || '') + ' ' + (p.name.en || ''));
      var descT = toks((p.desc.ar || '') + ' ' + (p.desc.en || '') + ' ' + ((p.city && p.city.ar) || '') + ' ' + ((p.city && p.city.en) || ''));
      var set = {}; nameT.concat(descT).forEach(function (t) { set[t] = 1; });
      Object.keys(set).forEach(function (t) { self.df[t] = (self.df[t] || 0) + 1; });
      return { p: p, nameT: nameT, nameSet: (function () { var o = {}; nameT.forEach(function (t) { o[t] = 1; }); return o; })(), descT: descT,
        tfd: (function () { var o = {}; descT.forEach(function (t) { o[t] = (o[t] || 0) + 1; }); return o; })(),
        tri: [trigrams(p.name.ar || ''), trigrams(p.name.en || '')], len: descT.length + nameT.length };
    });
    this.triIdx = {}; this.P.forEach(function (r, ri) { [0, 1].forEach(function (v) { r.tri[v + 2 - 2]; var o = r.tri[v]; r['n' + v] = Object.keys(o).length; Object.keys(o).forEach(function (t) { (self.triIdx[t] = self.triIdx[t] || []).push(ri * 2 + v); }); }); });
    this.avgLen = this.P.reduce(function (a, x) { return a + x.len; }, 0) / N; this.N = N;
    this.cuisineLex = {}; d.cuisines.forEach(function (c) { [c.ar, c.en, c.id.replace(/_/g, ' ')].forEach(function (w) { if (w) { var k = norm(w).split(' ').map(stem).join(' '); self.cuisineLex[k] = c.id; } }); });
    var CX = { 'كشري': 'egyptian_beans', 'سمك': 'seafood', 'مشاوي': 'barbecue', 'فراخ': 'chicken', 'بيتزا': 'pizza', 'برجر': 'burger', 'فول': 'egyptian_beans', 'كباب': 'kebab', 'سي فود': 'seafood', 'مأكولات بحريه': 'seafood', 'fish': 'fish', 'seafood': 'seafood', 'italian': 'italian', 'oriental': 'oriental', 'egyptian': 'regional', 'مصري': 'regional', 'اكل مصري': 'regional', 'شرقي': 'oriental', 'تركي': 'turkish', 'ايطالي': 'italian', 'كافيه': 'coffee_shop', 'قهوه': 'coffee_shop', 'حلويات': 'cake' };
    Object.keys(CX).forEach(function (k) { self.cuisineLex[norm(k).split(' ').map(stem).join(' ')] = CX[k]; });
    this.cuisineKeys = Object.keys(this.cuisineLex).sort(function (a, b) { return b.length - a.length; });
  }
  var E = Engine.prototype;

  var KNOWNW = 'يومين يوم ايام ليالي ليله اسبوع ميزانيه ميزانيت صحابي اصحابي مراتي عيله اولادي رحله خطه برنامج جدول سفريه خروجه ايه اكل فطار غدا عشا day days night nights week trip'.split(' ');
  E.declitic = function (toks) {
    if (!this._known) { var k = {}, self = this; KNOWNW.forEach(function (w) { k[stem(w)] = 1; }); Object.keys(this.gaz).forEach(function (g) { g.split(' ').forEach(function (w) { if (w.length >= 3) k[w] = 1; }); }); this._known = k; }
    var out = [], K = this._known;
    toks.forEach(function (w) {
      if (/^[وبلف]/.test(w) && w.length >= 4 && !K[w]) { var r = stem(w.slice(1)); if (K[r]) { out.push(r); return; } r = w.slice(1); if (K[r]) { out.push(r); return; } if (w[0] === 'ل' && w[1] === 'ل') { r = stem('ال' + w.slice(2)); if (K[r]) { out.push(r); return; } } }
      out.push(w);
    });
    return out;
  };

  /* ---------- entity extraction ---------- */
  E.extract = function (text) {
    var n = norm(text), t = this.declitic(n.split(' ').map(stem)), j = ' ' + t.join(' ') + ' ';
    var ent = { govs: [], cities: [], places: [], cats: [], days: null, budget: null, people: null, meals: [], cuisine: null, origin: null, dayIdx: null, mods: {}, masked: '' };
    var masked = j, self = this, k, i;
    // budget: "3000 جنيه", "3k", "3 الاف", "budget 3000"
    var m = /(\d+(?:\.\d+)?)\s*(الف|الاف|k)(?= |$)/.exec(j);
    if (m) { ent.budget = Math.round(parseFloat(m[1]) * 1000); masked = masked.replace(m[0], ' <money> '); }
    else if ((m = /(\d{2,7})\s*(جنيه|جنيها|جنيهات|ج|egp|le|l e|pounds?|pound|ريال)(?= |$)/.exec(j))) { ent.budget = parseInt(m[1], 10); masked = masked.replace(m[0], ' <money> '); }
    else if ((m = /(?:اكتر من|اقل من|لحد|حوالي|تقريبا|max|up to|under|within|about|around)\s*(\d{3,7})(?= |$)/.exec(j))) { ent.budget = parseInt(m[1], 10); masked = masked.replace(m[1], ' <money> '); }
    else if ((m = /(?:ميزانيت\w*|budget|معايا|معي|مع|with|have|ي)\s*(\d{3,7})(?= |$)/.exec(j)) && !/(يوم|ايام|days?)/.test(j.substr(m.index + m[0].length, 6))) { ent.budget = parseInt(m[1], 10); masked = masked.replace(m[1], ' <money> '); }
    // days
    if ((m = /(\d+)\s*(يوم|ايام|day|days|nights?|ليالي|ليله|ayam|ayyam|youm)(?= |$)/.exec(j))) ent.days = Math.min(parseInt(m[1], 10), 14);
    else if ((m = /(?: |^)(يومين|اسبوع|week|weekend|يوم واحد|يوم|one day|a day)(?= |$)/.exec(j))) ent.days = (m[1] === 'يومين' || m[1] === 'weekend') ? 2 : (/اسبوع|week/.test(m[1]) ? 7 : 1);
    else if ((m = /(?: |^)(تلات|ثلاث|تلاته|اربع|اربعه|خمس|خمسه|ست|سته|سبع|سبعه|two|three|four|five|six|seven)\s*(ايام|يوم|days|day|ليالي|ليله|nights?|ayam|ayyam)(?= |$)/.exec(j))) ent.days = NUMWORD[m[1]];
    if (m && ent.days != null) masked = masked.replace(m[0], ' <days> ');
    // people
    if ((m = /(\d+)\s*(اشخاص|شخص|فرد|افراد|اصحاب|people|persons?|pax|guests|friends|adults)(?= |$)/.exec(j))) { ent.people = parseInt(m[1], 10); masked = masked.replace(m[0], ' <people> '); }
    else if (/(?: |^)(انا و?صحابي|اصحابي|صحابي|صحاب|friends|my friends|شله|مجموعه|group)(?= |$)/.test(j)) { ent.people = ent.people || null; ent.mods.friends = true; }
    else if (/(?: |^)(عيله|اولادي|اطفال|family|kids|children|with my kids)(?= |$)/.test(j)) ent.mods.family = true;
    else if (/(?: |^)(مراتي|خطيبتي|حبيبتي|رومانسي|honeymoon|couple|romantic|wife|girlfriend|زوجتي)(?= |$)/.test(j)) { ent.mods.couple = true; ent.people = ent.people || 2; }
    // modifiers
    if (/(?: |^)(ارخص|اقل تكلفه|اوفر|وفر|اقلل|قلل|اخفض|اوطي|cheaper|cheap|reduce|lower|save|less expensive|budget friendly|رخيص)(?= |$)/.test(j)) ent.mods.cheaper = true;
    if (/(?: |^)(مجاني|ببلاش|فري|free|no cost)(?= |$)/.test(j)) ent.mods.free = true;
    if (/(?: |^)(اغلي|فخم|luxury|expensive|premium)(?= |$)/.test(j)) ent.mods.luxury = true;
    if (/(?: |^)(مخفي|مخفيه|غير مشهور|مش مشهور|hidden|unknown|off the beaten|hidden gems?)(?= |$)/.test(j)) ent.mods.hidden = true;
    // day index (edit)
    for (var di in DAYWORD) DAYWORD[di].forEach(function (w) { var wn = stem(norm(w)); if (new RegExp('(?:يوم|day)\\s+' + wn + '(?= |$)|(?: |^)' + wn + '\\s+(?:يوم|day)(?= |$)').test(j)) ent.dayIdx = parseInt(di, 10); });
    if ((m = /(?:يوم|day)\s+(\d)(?= |$)/.exec(j))) ent.dayIdx = parseInt(m[1], 10);
    // meals
    Object.keys(MEAL).forEach(function (mk) { MEAL[mk].forEach(function (w) { if (new RegExp('(?: |^)' + stem(norm(w)) + '(?= |$)').test(j) && ent.meals.indexOf(mk) < 0) ent.meals.push(mk); }); });
    // cuisine
    for (i = 0; i < this.cuisineKeys.length; i++) { k = this.cuisineKeys[i]; if (k.length >= 3 && j.indexOf(' ' + k + ' ') >= 0) { ent.cuisine = this.cuisineLex[k]; masked = masked.replace(' ' + k + ' ', ' <cuisine> '); break; } }
    // origin: "من الزقازيق" / "from tanta"
    var gazHits = [];
    for (i = 0; i < this.gazKeys.length; i++) {
      k = this.gazKeys[i]; var pos = masked.indexOf(' ' + k + ' ');
      if (pos >= 0) {
        var before = masked.substring(Math.max(0, pos - 14), pos), isOrigin = /(^|\s)(من|from|leaving|starting|انا في|انا ف|ساكن في|ساكن ف|ساكنه في|بسكن في|coming from|اجي من|live in|im in|i am in)\s*$/.test(before) || /(من|from)\s*$/.test(before);
        if (this.gaz[k].onlyOrigin && !isOrigin) continue;
        gazHits.push({ k: k, g: this.gaz[k], origin: isOrigin, pos: pos });
        masked = masked.replace(' ' + k + ' ', isOrigin ? ' <origin> ' : ' <gov> ');
      }
    }
    gazHits.sort(function (a, b) { return a.pos - b.pos; });
    gazHits.forEach(function (h) {
      if (h.origin && !ent.origin) ent.origin = { gov: h.g.gov, city: h.g.city, approx: h.g.approx || null, label: h.k };
      else if (!h.origin) { if (ent.govs.indexOf(h.g.gov) < 0) ent.govs.push(h.g.gov); if (h.g.city && ent.cities.indexOf(h.g.city) < 0) ent.cities.push(h.g.city); }
    });
    // categories
    t.forEach(function (w) { var c = CAT_STEM[w]; if (c && ent.cats.indexOf(c) < 0) ent.cats.push(c); });
    // place mention (fuzzy, only if sufficiently specific)
    var stop = (this.model && this.model.stop) || [], SS = {}; stop.forEach(function (w) { SS[w] = 1; });
    var content = masked.split(' ').filter(function (w) { return w && w[0] !== '<' && !SS[w] && !/^\d+$/.test(w); }).join(' ');
    var pm = this.matchPlaces(n, 3), best = pm.filter(function (x) { return x.score >= 0.55; });
    if (!best.length && content && content !== n) { var pc = this.matchPlaces(content, 3); best = pc.filter(function (x) { return x.score >= 0.55; }); }
    ent.places = best;
    if (ent.places.length) { masked = masked + ' <place> '; }
    ent.masked = masked.replace(/\s+/g, ' ').trim();
    return ent;
  };

  /* ---------- name lookup ranker (trained) ---------- */
  var NAME_FEATS = ['bias', 'tri', 'tokcov', 'qcov', 'idfcov', 'prefix', 'exact', 'pop'];
  E.nameFeatures = function (q, rec) {
    var qt = toks(q), qs = {}; qt.forEach(function (x) { qs[x] = 1; });
    var qtri = trigrams(q), tri = Math.max(jacc(qtri, rec.tri[0]), jacc(qtri, rec.tri[1]));
    var common = 0, idfc = 0, idft = 0, self = this;
    Object.keys(qs).forEach(function (w) { var idf = Math.log(1 + self.N / (1 + (self.df[w] || 0))); idft += idf; if (rec.nameSet[w]) { common++; idfc += idf; } });
    var nameN = Object.keys(rec.nameSet).length || 1, qn = Object.keys(qs).length || 1;
    var nq = norm(q), prefix = 0, exact = 0;
    [rec.p.name.ar, rec.p.name.en].forEach(function (nm) { var x = norm(nm || ''); if (!x) return; if (x === nq) exact = 1; if (x.indexOf(nq) >= 0 && nq.length >= 4) prefix = 1; });
    return [1, tri, common / nameN, common / qn, idft ? idfc / idft : 0, prefix, exact, Math.min(1, Math.log10(1 + (rec.p.reviews || 0)) / 5)];
  };
  E.matchPlaces = function (q, k) {
    var W = (this.model && this.model.name && this.model.name.w) || [-3, 3, 2, 1, 2, 1, 2, 0.3], out = [], i, f, z, s, qtri = trigrams(q), qs = {}, self = this;
    toks(q).forEach(function (x) { qs[x] = 1; });
    var pre = [], inter = new Map(), qn = Object.keys(qtri), P = this.P;
    qn.forEach(function (t) { var l = self.triIdx[t]; if (l) for (var u = 0; u < l.length; u++) inter.set(l[u], (inter.get(l[u]) || 0) + 1); });
    var best = {};
    inter.forEach(function (c, key) { var ri = key >> 1, v = key & 1, r = P[ri], jc = c / (qn.length + r['n' + v] - c); if (!(best[ri] > jc)) best[ri] = jc; });
    Object.keys(best).forEach(function (ri) { var r = P[ri], ov = 0; for (var w in qs) if (r.nameSet[w]) ov++; pre.push({ i: +ri, s: best[ri] + 0.3 * ov }); });
    pre.sort(function (a, b) { return b.s - a.s; });
    for (var n = 0; n < Math.min(30, pre.length); n++) {
      i = pre[n].i; f = this.nameFeatures(q, this.P[i]); z = 0; for (var j = 0; j < f.length; j++) z += W[j] * f[j];
      s = 1 / (1 + Math.exp(-z)); out.push({ id: this.P[i].p.id, score: s });
    }
    out.sort(function (a, b) { return b.score - a.score; });
    return out.slice(0, k || 5);
  };

  /* ---------- intent classifier (trained softmax regression on hashed features) ---------- */
  var DIM = 1 << 15;
  function featurize(masked) {
    var w = masked.split(' ').filter(Boolean), f = {}, i;
    function add(k) { var h = hash(k) % DIM; f[h] = (f[h] || 0) + 1; }
    for (i = 0; i < w.length; i++) { add('w:' + w[i]); if (i + 1 < w.length) add('b:' + w[i] + '_' + w[i + 1]); }
    var s = ' ' + masked + ' ';
    for (var n = 3; n <= 4; n++) for (i = 0; i + n <= s.length; i++) add('c' + n + ':' + s.substr(i, n));
    var nrm = 0; for (var k in f) nrm += f[k] * f[k]; nrm = Math.sqrt(nrm) || 1; for (k in f) f[k] /= nrm;
    return f;
  }
  E.classify = function (masked) {
    var m = this.model && this.model.intent; if (!m) return { intent: 'other', p: 0, scores: {} };
    var f = featurize(masked), C = m.classes.length, z = new Array(C), c, k;
    for (c = 0; c < C; c++) { z[c] = m.b[c]; var row = m.W[c]; for (k in f) { var v = row[k]; if (v) z[c] += v * f[k]; } }
    var mx = Math.max.apply(null, z), sum = 0; for (c = 0; c < C; c++) { z[c] = Math.exp(z[c] - mx); sum += z[c]; }
    var best = 0; for (c = 0; c < C; c++) { z[c] /= sum; if (z[c] > z[best]) best = c; }
    var sec = -1; for (c = 0; c < C; c++) { if (c !== best && (sec < 0 || z[c] > z[sec])) sec = c; }
    return { intent: m.classes[best], p: z[best], alt: sec >= 0 ? m.classes[sec] : null, altP: sec >= 0 ? z[sec] : 0 };
  };

  /* ---------- tools ---------- */
  E.catLabel = function (c, lang) { return (CAT_NAMES[c] || { ar: c, en: c })[lang]; };
  E.tool = {};
  E.searchPlaces = function (o) {
    o = o || {}; var self = this, qt = o.q ? toks(o.q) : [], res = [];
    var avg = this.avgLen, k1 = 1.2, b = 0.75;
    this.P.forEach(function (r) {
      var p = r.p;
      if (o.gov && o.gov.length && o.gov.indexOf(p.gov) < 0) { if (!(o.city && o.city.length)) return; }
      if (o.city && o.city.length && o.city.indexOf(p.city && p.city.en) < 0 && !(o.gov && o.gov.length && !o.cityStrict)) return;
      if (o.cats && o.cats.length && o.cats.indexOf(p.cat) < 0) return;
      if (o.maxPrice != null && p.price.eg > o.maxPrice) return;
      if (o.exclude && o.exclude.indexOf(p.id) >= 0) return;
      var bm = 0; qt.forEach(function (t) { var tf = r.tfd[t] || 0 + (r.nameSet[t] ? 2 : 0); if (!tf) return; var idf = Math.log(1 + self.N / (1 + (self.df[t] || 0))); bm += idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * r.len / avg)); });
      var pop = Math.log10(1 + (p.reviews || 0)) / 5, rate = (p.rating || 0) / 5;
      var sc = 1.2 * pop + 1.0 * rate + 0.35 * Math.min(bm, 8);
      if (o.city && o.city.length && o.city.indexOf(p.city && p.city.en) >= 0) sc += 0.4;
      if (o.free && p.price.eg === 0) sc += 0.2;
      if (o.hidden) sc = 0.5 * rate + 0.3 * (1 - pop) + 0.2 * Math.min(bm, 8) * 0.1 + (p.hasPhoto ? 0.05 : 0); // prefer less-reviewed, decent rated
      res.push({ id: p.id, score: sc });
    });
    res.sort(function (a, b) { return b.score - a.score; });
    return res.slice(0, o.limit || 8).map(function (x) { return self.byId[x.id]; });
  };
  E.priceInfo = function (p, visitor) { // returns {v, status}
    var v = p.price[visitor || 'eg'];
    if (v > 0) return { v: v, status: 'verified-source' }; // from the place record (source cited on the place)
    return { v: null, status: 'unknown' }; // 0 in the data means unknown, not free
  };
  E.compare = function (a, b) { // governorates
    var self = this;
    function stat(g) {
      var ps = self.d.places.filter(function (p) { return p.gov === g; }), cats = {};
      ps.forEach(function (p) { cats[p.cat] = (cats[p.cat] || 0) + 1; });
      var priced = ps.filter(function (p) { return p.price.eg > 0; });
      var top = ps.slice().sort(function (x, y) { return (y.reviews || 0) - (x.reviews || 0); }).slice(0, 3);
      var inter = self.d.inter['cairo|' + g];
      return { gov: g, n: ps.length, cats: cats, pricedN: priced.length, avgTicket: priced.length ? Math.round(priced.reduce(function (s, p) { return s + p.price.eg; }, 0) / priced.length) : null,
        top: top, fromCairo: inter ? { km: inter.km, min: inter.min } : null, hoursKnown: ps.filter(function (p) { return p.hours; }).length };
    }
    return [stat(a), stat(b)];
  };
  E.access = function (placeId, originGov, originCity) {
    var p = this.byId[placeId]; if (!p) return null;
    var gi = this.d.gi[originGov]; var dist = p.dist && gi != null ? p.dist[gi] : null;
    var inter = this.d.inter[originGov + '|' + p.gov] || (originGov === p.gov ? null : null);
    var g = this.govById[originGov], hubs = [], hubCity = null;
    if (g) {
      var c = g.cities.filter(function (x) { return originCity && x.en === originCity; })[0] || g.cities[0];
      if (c) { hubCity = c; hubs = c.hubs; }
    }
    var km = dist ? dist[0] : null, min = dist ? dist[1] : null;
    var cost = null;
    if (inter) cost = { car: inter.car, bus: inter.bus, mini: inter.mini, train: inter.train };
    else if (km != null) cost = { car: Math.round(km * 8 / 100 * 22.25), bus: null, mini: null, train: null, local: true };
    return { place: p, origin: g, hubCity: hubCity, hubs: hubs, km: km, min: min, cost: cost, parking: p.parking, transportText: p.transport,
      sameGov: originGov === p.gov };
  };
  E.foodNear = function (placeId, cuisine, k) {
    var p = this.byId[placeId]; if (!p) return [];
    var list = p.food.slice(); if (cuisine) { var m = list.filter(function (x) { return x.c && x.c.indexOf(cuisine) >= 0; }); if (m.length) list = m; else return { none: true, list: list.slice(0, k || 3), wanted: cuisine }; }
    return list.slice(0, k || 3);
  };
  E.nearbyHelp = function (placeId, type, k) {
    var arr = (this.d.near[placeId] || []).filter(function (x) { return !type || x.t === type; });
    return arr.slice(0, k || 3);
  };

  /* ---------- planner ---------- */
  function parseHours(dur) { // returns {h, known}
    if (!dur || !dur.en) return { h: 1.5, known: false };
    var s = dur.en.toLowerCase(), m = /(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)\s*hour/.exec(s);
    if (m) return { h: (parseFloat(m[1]) + parseFloat(m[2])) / 2, known: true };
    if ((m = /(\d+(?:\.\d+)?)\s*hour/.exec(s))) return { h: parseFloat(m[1]), known: true };
    if (/half a day/.test(s)) return { h: 4, known: true };
    if (/day|night/.test(s) && /\d\s*[–-]?\s*\d?\s*days?/.test(s)) return { h: 8, known: true };
    if (/full day/.test(s)) return { h: 8, known: true };
    return { h: 1.5, known: false };
  }
  var DEFAULTS = { mealEgp: { breakfast: 60, lunch: 120, dinner: 130 }, localKmh: 35, placesPerDay: 3, startHour: 9 };
  E.planTrip = function (o) {
    // o: {govs[], cities[], days, budget, people, cats[], origin{gov}, cuisine, meals[], mods, exclude[]}
    var self = this, days = Math.max(1, Math.min(o.days || 1, 7)), per = days === 1 ? 4 : DEFAULTS.placesPerDay;
    var govs = o.govs && o.govs.length ? o.govs.slice() : null, chosenNote = null;
    var origin = (o.origin && o.origin.gov) || 'cairo';
    if (!govs) { // pick best-fitting governorate: quality places count weighted, nearer origin preferred, within budget
      var best = null;
      this.d.govs.forEach(function (g) {
        var ps = self.searchPlaces({ gov: [g.id], cats: o.cats, limit: per * days + 2, maxPrice: o.mods && o.mods.free ? 0 : null });
        if (ps.length < Math.min(per * days, 4)) return;
        var q = ps.reduce(function (s, p) { return s + (p.rating || 0) * Math.log10(1 + (p.reviews || 0)); }, 0) / ps.length;
        var inter = self.d.inter[origin + '|' + g.id], km = inter ? inter.km : 0;
        var travelCost = (inter ? inter.bus ? (inter.bus[0] + inter.bus[1]) / 2 : inter.car : 0) * 2 * (o.people || 1);
        var fit = o.budget ? Math.max(0, 1 - travelCost / (o.budget * 0.6)) : 1;
        var sc = q * (0.4 + 0.6 * fit) - km / 800;
        if (!best || sc > best.sc) best = { g: g.id, sc: sc };
      });
      govs = best ? [best.g] : ['cairo']; chosenNote = 'auto';
    }
    var want = per * days;
    var pool = this.searchPlaces({ gov: govs, city: o.cities, cats: o.cats, limit: Math.max(want * 3, 15), exclude: o.exclude, hidden: o.mods && o.mods.hidden, free: o.mods && o.mods.free, maxPrice: o.mods && o.mods.free ? 0 : null });
    if (o.mods && o.mods.family) pool = pool.filter(function (p) { return p.cat !== 'therapeutic'; });
    // choose, then cluster geographically: take top `want` by score, order by nearest-neighbour tour, cut into days
    var chosen = pool.slice(0, want + 2);
    if (chosen.length < want && !(o.cats && o.cats.length)) { /* fine */ }
    var days_ = this.splitDays(chosen, days);
    var plan = { origin: origin, govs: govs, days: days_.map(function (d) { return { stops: d.map(function (p) { return p.id; }) }; }), people: o.people || null, peopleAssumed: !o.people, cuisine: o.cuisine || null, meals: o.meals && o.meals.length ? o.meals : ['lunch'], note: chosenNote, cats: o.cats || [], cities: o.cities || [] };
    this.schedule(plan);
    plan.cost = this.costPlan(plan);
    return plan;
  };
  E.splitDays = function (places, days) {
    if (!places.length) return [[]];
    var rem = places.slice(), tour = [rem.shift()];
    while (rem.length) { var last = tour[tour.length - 1], bi = 0, bd = 1e9; rem.forEach(function (p, i) { var d = hav(last.lat, last.lng, p.lat, p.lng); if (d < bd) { bd = d; bi = i; } }); tour.push(rem.splice(bi, 1)[0]); }
    var out = [[]], used = 0, prev = null, CAP = 8.5;
    tour.forEach(function (p) {
      var h = Math.min(parseHours(p.duration).h, 4) + (prev ? hav(prev.lat, prev.lng, p.lat, p.lng) * 1.3 / DEFAULTS.localKmh : 0);
      if (used + h > CAP && out[out.length - 1].length) { if (out.length >= days) { return; } out.push([]); used = 0; prev = null; h = Math.min(parseHours(p.duration).h, 4); }
      out[out.length - 1].push(p); used += h + 0.4; prev = p;
    });
    return out.filter(function (d) { return d.length; });
  };
  E.schedule = function (plan) { // sequential timeline: lunch near 12:30-14:00, cap per-stop time, flag long days
    var self = this;
    plan.days.forEach(function (day) {
      var t = DEFAULTS.startHour, items = [], prev = null, lunchDone = plan.meals.indexOf('lunch') < 0;
      function lunch(near) { var at = Math.max(t, 12.5); items.push({ type: 'meal', meal: 'lunch', at: at, near: near }); t = at + 1; lunchDone = true; }
      day.stops.forEach(function (id) {
        var p = self.byId[id], dur = parseHours(p.duration), leg = null, hrs = Math.min(dur.h, 4);
        if (prev) { var km = hav(prev.lat, prev.lng, p.lat, p.lng) * 1.3; leg = { km: Math.round(km * 10) / 10, min: Math.round(km / DEFAULTS.localKmh * 60), estimate: true }; t += leg.min / 60; }
        if (!lunchDone && prev && (t >= 12.5 || t + hrs > 14.5)) lunch(prev.id);
        items.push({ type: 'visit', id: id, at: t, hours: hrs, hoursKnown: dur.known && dur.h <= 4, leg: leg, capped: dur.h > 4 });
        t += hrs; prev = p;
      });
      if (!lunchDone && prev) lunch(prev.id);
      if (plan.meals.indexOf('breakfast') >= 0 && day.stops.length) items.unshift({ type: 'meal', meal: 'breakfast', at: DEFAULTS.startHour - 1, near: day.stops[0] });
      if (plan.meals.indexOf('dinner') >= 0 && day.stops.length) items.push({ type: 'meal', meal: 'dinner', at: Math.max(t, 18.5), near: day.stops[day.stops.length - 1] });
      items.forEach(function (it) { if (it.type === 'meal') { var f = self.foodNear(it.near, plan.cuisine, 1); if (f && f.none) { it.restaurant = f.list[0] || null; it.cuisineMiss = true; } else it.restaurant = (f && f[0]) || null; } });
      var seen = {}; items.forEach(function (it) { if (it.type === 'meal' && it.restaurant) { if (seen[it.restaurant.id]) { var alt = (self.byId[it.near].food || []).filter(function (x) { return !seen[x.id]; })[0]; it.restaurant = alt || null; } if (it.restaurant) seen[it.restaurant.id] = 1; } });
      day.items = items; day.endAt = t; day.long = t > 19.5;
    });
    return plan;
  };
  E.costPlan = function (plan, visitor) {
    var self = this, ppl = plan.people || 1, tickets = 0, unknownN = 0, knownN = 0, meals = 0, lines = [];
    plan.days.forEach(function (day) { day.items.forEach(function (it) {
      if (it.type === 'visit') { var pi = self.priceInfo(self.byId[it.id], visitor); if (pi.v != null) { tickets += pi.v * ppl; knownN++; } else unknownN++; }
      else if (it.type === 'meal') meals += DEFAULTS.mealEgp[it.meal] * ppl;
    }); });
    var origin = plan.origin, home = plan.govs[0], inter = this.d.inter[origin + '|' + home], transport = null;
    if (origin !== home && inter) {
      var bus = inter.bus ? [inter.bus[0] * 2 * ppl, inter.bus[1] * 2 * ppl] : null, car = inter.car * 2;
      transport = { mode: 'bus', low: bus ? bus[0] : null, high: bus ? bus[1] : null, carFuel: car, km: inter.km, min: inter.min, estimate: true };
    }
    var local = 0; plan.days.forEach(function (d) { d.items.forEach(function (it) { if (it.leg) local += it.leg.km; }); });
    var localCost = Math.round(local * 6 * (ppl > 3 ? 1 : Math.ceil(ppl / 3))); // assumption: ~6 EGP/km shared taxi/ride, flagged
    var low = tickets + meals + (transport && transport.low || 0) + localCost, high = tickets + meals + (transport && transport.high || transport && transport.carFuel || 0) + localCost;
    return { tickets: tickets, ticketKnown: knownN, ticketUnknown: unknownN, meals: meals, transport: transport, local: localCost, lodging: null, totalLow: low, totalHigh: high, people: ppl };
  };
  E.reduceCost = function (plan, dayIdx) {
    var self = this, changes = [], used = {}; plan.days.forEach(function (d) { d.stops.forEach(function (s) { used[s] = 1; }); });
    var targets = dayIdx ? [plan.days[dayIdx - 1]] : plan.days;
    targets.forEach(function (day) {
      if (!day) return;
      var worst = null; day.stops.forEach(function (id, i) { var pi = self.priceInfo(self.byId[id]); if (pi.v != null && (!worst || pi.v > worst.v)) worst = { i: i, v: pi.v, id: id }; });
      if (!worst) return;
      var old = self.byId[worst.id];
      var alts = self.searchPlaces({ gov: plan.govs, cats: old.cat ? [old.cat] : null, limit: 12, exclude: Object.keys(used) }).filter(function (p) { return p.price.eg === 0 ? true : p.price.eg < worst.v * 0.6; });
      alts = alts.filter(function (p) { return hav(p.lat, p.lng, old.lat, old.lng) < 40; });
      if (alts.length) { var a = alts[0]; day.stops[worst.i] = a.id; used[a.id] = 1; changes.push({ from: worst.id, to: a.id }); }
    });
    this.schedule(plan); plan.cost = this.costPlan(plan); return changes;
  };
  E.regenDay = function (plan, dayIdx) {
    var day = plan.days[dayIdx - 1]; if (!day) return false;
    var used = []; plan.days.forEach(function (d) { used = used.concat(d.stops); });
    var ps = this.searchPlaces({ gov: plan.govs, cats: plan.cats, limit: day.stops.length + 3, exclude: used });
    ps = ps.slice(0, day.stops.length || 3); if (!ps.length) return false;
    day.stops = this.splitDays(ps, 1)[0].map(function (p) { return p.id; });
    this.schedule(plan); plan.cost = this.costPlan(plan); return true;
  };

  /* ---------- verification pass ---------- */
  E.verify = function (plan) {
    var self = this, issues = [], checked = 0, ids = {};
    plan.days.forEach(function (d, di) { d.stops.forEach(function (id) { checked++; var p = self.byId[id];
      if (!p) issues.push('unknown place ' + id); else {
        if (typeof p.lat !== 'number' || typeof p.lng !== 'number') issues.push('no coords ' + id);
        if (ids[id]) issues.push('duplicate stop ' + id); ids[id] = 1;
        if (plan.govs.indexOf(p.gov) < 0 && !plan.govs.length) issues.push('outside governorate ' + id);
      } }); });
    plan.days.forEach(function (d) { d.items.forEach(function (it) { if (it.type === 'meal' && it.restaurant) { checked++; if (!it.restaurant.id) issues.push('restaurant without OSM id'); } }); });
    return { checked: checked, issues: issues, ok: issues.length === 0 };
  };

  /* ---------- answer templates ---------- */
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function hh(t) { var h = Math.floor(t), m = Math.round((t - h) * 60); if (m === 60) { h++; m = 0; } return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }
  var MEALAR = { breakfast: 'فطار', lunch: 'غدا', dinner: 'عشا' }, MEALEN = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };
  var TAG = { ar: { v: '✓ مؤكد', e: '≈ تقدير', u: '؟ غير مؤكد' }, en: { v: '✓ source data', e: '≈ estimate', u: '? unknown' } };
  E.nm = function (p, lang) { return (p.name && (p.name[lang] || p.name.en)) || p.id; };
  E.gn = function (id, lang) { var g = this.govById[id]; return g ? g[lang] : id; };
  E.renderPlan = function (plan, lang) {
    var self = this, ar = lang === 'ar', out = [];
    plan.days.forEach(function (d, i) {
      out.push((ar ? 'اليوم ' + (i + 1) : 'Day ' + (i + 1)) + (plan.govs.length ? ' – ' + self.gn(plan.govs[0], lang) : ''));
      d.items.forEach(function (it) {
        if (it.type === 'visit') {
          var p = self.byId[it.id], pi = self.priceInfo(p), line = hh(it.at) + '  ' + self.nm(p, lang) + (ar ? ' (' + (it.hoursKnown ? '' : '≈ ') + it.hours + ' س)' : ' (' + (it.hoursKnown ? '' : '~') + it.hours + 'h)');
          line += pi.v != null ? (ar ? ' – تذكرة ' + fmt(pi.v) + ' جنيه ' : ' – ticket ' + fmt(pi.v) + ' EGP ') + TAG[lang].v : (ar ? ' – السعر ' : ' – price ') + TAG[lang].u;
          if (it.leg) line += (ar ? '  (انتقال ≈ ' + it.leg.km + ' كم، ≈ ' + it.leg.min + ' د)' : '  (travel ~' + it.leg.km + ' km, ~' + it.leg.min + ' min)');
          out.push(line);
        } else {
          var r = it.restaurant, mn = ar ? MEALAR[it.meal] : MEALEN[it.meal];
          var rl = r ? ((r.n && (r.n[lang] || r.n.en)) || '?') + (r.c ? ' (' + r.c.slice(0, 2).join('/') + ')' : '') + ' – ' + (ar ? 'على بعد ' : '') + r.m + (ar ? ' م' : ' m away') : (ar ? 'مفيش مطعم متسجل قريب – ' + TAG.ar.u : 'no mapped restaurant nearby – ' + TAG.en.u);
          out.push(hh(it.at) + '  ' + mn + ': ' + rl + (it.cuisineMiss ? (ar ? ' (مفيش نوع الأكل المطلوب قريب)' : ' (requested cuisine not found nearby)') : ''));
        }
      });
      out.push('');
    });
    var c = plan.cost, L = [];
    if (ar) {
      L.push('التكلفة التقريبية' + (plan.peopleAssumed ? ' (لـ ' + c.people + ' فرد، افتراض – قولي العدد)' : ' لـ ' + c.people + ' فرد') + ':');
      L.push('• تذاكر: ' + (c.ticketKnown ? fmt(c.tickets) + ' جنيه ' + TAG.ar.v : 'غير محسوبة') + (c.ticketUnknown ? (c.ticketKnown ? ' + ' : ' – ') + c.ticketUnknown + ' مكان سعره ' + TAG.ar.u : ''));
      L.push('• أكل: ' + fmt(c.meals) + ' جنيه ' + TAG.ar.e + ' (متوسط افتراضي: فطار 60، غدا 120، عشا 130 للفرد)');
      if (c.transport) L.push('• سفر ذهاب وعودة بالأتوبيس: ' + (c.transport.low != null ? fmt(c.transport.low) + '–' + fmt(c.transport.high) : '—') + ' جنيه ' + TAG.ar.e + ' (' + c.transport.km + ' كم، ≈ ' + Math.round(c.transport.min / 60 * 10) / 10 + ' س بالعربية؛ بنزين العربية ≈ ' + fmt(c.transport.carFuel) + ' جنيه)');
      L.push('• تنقلات داخلية: ≈ ' + fmt(c.local) + ' جنيه ' + TAG.ar.e);
      L.push('• الإقامة: غير محسوبة (مفيش داتا أسعار فنادق) ' + TAG.ar.u);
      L.push('الإجمالي بدون إقامة: ≈ ' + fmt(c.totalLow) + (c.totalHigh !== c.totalLow ? '–' + fmt(c.totalHigh) : '') + ' جنيه');
    } else {
      L.push('Approximate cost' + (plan.peopleAssumed ? ' (for ' + c.people + ', assumed – tell me the group size)' : ' for ' + c.people) + ':');
      L.push('- Tickets: ' + (c.ticketKnown ? fmt(c.tickets) + ' EGP ' + TAG.en.v : 'not counted') + (c.ticketUnknown ? (c.ticketKnown ? ' + ' : ' - ') + c.ticketUnknown + ' place(s) with price ' + TAG.en.u : ''));
      L.push('- Food: ' + fmt(c.meals) + ' EGP ' + TAG.en.e + ' (default averages: 60 / 120 / 130 per person)');
      if (c.transport) L.push('- Round trip by bus: ' + (c.transport.low != null ? fmt(c.transport.low) + '-' + fmt(c.transport.high) : 'n/a') + ' EGP ' + TAG.en.e + ' (' + c.transport.km + ' km; car fuel ~' + fmt(c.transport.carFuel) + ' EGP)');
      L.push('- Local transport: ~' + fmt(c.local) + ' EGP ' + TAG.en.e);
      L.push('- Lodging: not included (no hotel price data) ' + TAG.en.u);
      L.push('Total without lodging: ~' + fmt(c.totalLow) + (c.totalHigh !== c.totalLow ? '-' + fmt(c.totalHigh) : '') + ' EGP');
    }
    return out.concat(L).join('\n');
  };

  /* ---------- orchestrator ---------- */
  E.newState = function () { return { lang: null, plan: null, last: null, origin: null, people: null, budget: null }; };
  E.detectLang = function (t) { return /[\u0600-\u06FF]/.test(t) ? 'ar' : 'en'; };
  E.chat = function (text, state) {
    state = state || this.newState();
    var lang = this.detectLang(text), ent = this.extract(text), cl = this.classify(ent.masked), intent = cl.p < 0.35 ? 'other' : cl.intent, self = this, calls = [], reply = '';
    var ar = lang === 'ar';
    var intent0 = intent;
    // rule overrides on top of the trained classifier: follow-ups on an existing plan
    if (state.plan && (ent.mods.cheaper || ent.dayIdx) && /edit|plan|other|budget/.test(intent)) intent = 'edit_plan';
    // open outing request: if we asked for missing details last turn, merge the answer and plan
    var usedPend = false;
    if (state.pend && (ent.govs.length || ent.cities.length || ent.days || ent.budget || ent.people)) {
      intent = 'plan_trip'; usedPend = true;
      ent.cats = (ent.cats && ent.cats.length) ? ent.cats : (state.pend.cats || []);
      state.pend = null;
    }
    // origin-destination phrasing: "انا من X عايز اروح Y". Unknown X -> ask only for the governorate.
    var ntx = norm(text);
    if (state.pendOrigin && !ent.places.length && (ent.govs.length || ent.cities.length)) {
      var po = state.pendOrigin; state.pendOrigin = null;
      ent.origin = { gov: ent.govs[0], city: ent.cities[0] || null, approx: po.label, label: po.label };
      ent.govs = po.govs.slice(); ent.places = po.places.slice(); ent.cities = []; intent = 'get_there';
    } else if (!ent.origin && !state.pendOrigin) {
      var mo = /(?:^| )(?:انا |اني )?(?:من|جاي من|جايه من|ساكن في|ساكن ف|i am from|im from|i m from|coming from|from) ([^ ]+(?: [^ ]+)?) (?:و ?عايز|و ?عاوز|عايز|عاوز|رايح|اروح|هروح|و ?نفسي|ونفسي|بدي|and i want|i want|want to go|going to|to go)(?: |$)/.exec(ntx);
      if (mo && (ent.govs.length || ent.places.length) && !/^(القاهره|الاقصر|اسوان)$/.test(mo[1])) {
        var unknownName = mo[1];
        state.pendOrigin = { label: unknownName, govs: ent.govs.slice(), places: ent.places.slice() };
        var rs0 = { intent: 'get_there', p: cl.p, entities: ent, lang: lang, calls: calls, needs: 'origin_governorate' };
        rs0.reply = ar ? 'مش لاقي "' + unknownName + '" في بياناتي كمدينة. انت في أنهي محافظة؟ (أحسب لك الطريق منها ≈ تقريبي)' : 'I could not find "' + unknownName + '" as a city in my data. Which governorate are you in? (I will calculate from there, approximate.)';
        rs0.state = state; state.last = 'get_there'; return rs0;
      }
    }
    if (ent.origin) state.origin = ent.origin;
    if (ent.people) state.people = ent.people;
    if (ent.budget) state.budget = ent.budget;
    // ---- multi-turn memory: carry city, days and the last place across turns when this message has none of its own
    var nt = ' ' + norm(text) + ' ';
    if (/ (طقس|الجو|جو|مطر|هتمطر|بتمطر|ممطر|حراره|الحراره|درجه الحراره|weather|rain|raining|temperature|hot|cold|humid) /.test(nt) && !/ (ارخص|اغلي|cheaper) /.test(nt)) intent = 'weather';
    if (/(احجز|حجز|book|reserve|reservation)/.test(norm(text)) && /(تذكر|فندق|طاول|رحل|سفاري|tour|ticket|hotel|table|safari|guide|قطر|train|cruise|نيل)/.test(norm(text))) intent = 'booking';
    if (/ (اتفسح|نتفسح|نتفسحو|تفسح|اتنزه|نتنزه) /.test(nt) && !ent.places.length && !/(plan_trip)/.test(intent) && !/ (احجز|ازاي|اكل|مطعم) /.test(nt)) intent = 'plan_trip';
    if (/(what can you do|what do you do|ايه اللي تقدر|تقدر تعمل ايه|انت بتعمل ايه|بتعمل ايه)/.test(norm(text)) && !ent.places.length) intent = 'greet_help';
    if (/(غطس|غوص|diving|snorkel|رحلات نيليه|رحله نيليه|فلوكه|felucca|nile cruise|منطاد|balloon|رياضات مائيه|water sports|جت سكي)/.test(norm(text)) && !/(احجز|book)/.test(norm(text)) && /^(other|weather|discover|plan_trip|food|place_info)$/.test(intent)) intent = 'activities';
    if (/^(other|greet_help)$/.test(intent) && (ent.people || ent.budget || ent.days) && state.plan && !ent.places.length) intent = 'plan_trip';
    var memo = [];
    if (!ent.places.length && state.lastPlace && /^(food|place_info|get_there|nearby_help|booking)$/.test(intent) && !ent.govs.length) { ent.places = [{ id: state.lastPlace }]; memo.push('place'); }
    if (!ent.govs.length && !ent.cities.length && state.gov && /^(discover|activities|plan_trip|food|weather|booking|compare)$/.test(intent) && !ent.places.length) { ent.govs = [state.gov]; memo.push('gov'); }
    if (!ent.days && state.days && intent === 'plan_trip') { ent.days = state.days; memo.push('days'); }
    if (ent.govs.length === 1) state.gov = ent.govs[0];
    if (ent.days) state.days = ent.days;
    if (ent.places.length) state.lastPlace = ent.places[0].id;
    var asAct = false;
    if (intent === 'activities') { if (!ent.cats.length) ent.cats = ['safari', 'entertainment', 'sports']; intent = 'discover'; asAct = true; }
    // ---- deliberate step: confidence gate + second-pass slot check. Prefer a short question over a wrong answer.
    var TH = (typeof process !== 'undefined' && process.env && process.env.MIE_TH) ? parseFloat(process.env.MIE_TH) : 0.6;
    var LBL = { discover: ['اقتراحات أماكن', 'place suggestions'], plan_trip: ['خطة رحلة', 'a trip plan'], get_there: ['طريقة الوصول', 'how to get there'], food: ['أكل ومطاعم', 'food and restaurants'], weather: ['الطقس', 'weather'], place_info: ['معلومات عن مكان', 'info about a place'], compare: ['مقارنة', 'a comparison'], budget: ['الميزانية', 'budget'], edit_plan: ['تعديل الخطة', 'editing the plan'], booking: ['الحجز', 'booking'], nearby_help: ['خدمات قريبة', 'nearby services'], activities: ['أنشطة', 'activities'] };
    var ruleSet = intent !== intent0;
    var needSlot = null;
    if (!ruleSet && !usedPend && !state.pendOrigin) {
      if (intent === 'compare' && ent.places.length + ent.govs.length + ent.cities.length < 2 && cl.p < 0.85 && !/ (ولا|or|vs) /.test(nt)) needSlot = ar ? 'تقارن بين إيه وإيه؟ اكتب اسمين.' : 'What do you want to compare? Give me two names.';
    }
    var lowConf = !ruleSet && !usedPend && !state.pendOrigin && cl.p < TH && intent !== 'greet_help';
    if (lowConf || needSlot) {
      var alt = (cl.alt && cl.alt !== intent && LBL[cl.alt] && cl.altP > 0.15) ? cl.alt : null, first = LBL[intent] && intent !== 'other' ? intent : null;
      var q;
      if (needSlot) q = needSlot;
      else if (first && alt) q = ar ? 'مش متأكد إني فاهمك. تقصد ' + LBL[first][0] + ' ولا ' + LBL[alt][0] + '؟' : 'I am not sure I got you. Do you mean ' + LBL[first][1] + ' or ' + LBL[alt][1] + '?';
      else if (first) q = ar ? 'مش متأكد إني فاهمك. تقصد ' + LBL[first][0] + '؟ قولي أكتر.' : 'I am not sure I understood. Do you mean ' + LBL[first][1] + '? Tell me a bit more.';
      else q = ar ? 'مش متأكد إني فاهم قصدك. ممكن توضحلي؟ أقدر أساعدك في: أماكن، خطة رحلة، طريقة الوصول، أكل، طقس، حجز.' : 'I am not sure what you mean. I can help with places, trip plans, getting there, food, weather and booking. Can you rephrase?';
      var rg = { intent: intent, p: cl.p, entities: ent, lang: lang, calls: calls, abstain: true, reply: q, alt: alt, state: state };
      state.last = 'clarify'; return rg;
    }
    var res = { intent: intent, p: cl.p, entities: ent, lang: lang, calls: calls };
    if (asAct) res.activities = true;
    function say(a, e) { reply = ar ? a : e; }
    switch (intent) {
      case 'plan_trip': {
        if (!usedPend && !ent.govs.length && !ent.cities.length && !ent.places.length && !ent.budget && !state.budget && !ent.days) {
          state.pend = { cats: ent.cats || [] };
          say('تمام، عايز أظبطلك خروجة حلوة. قولي بس: في أنهي مدينة أو محافظة؟ كام يوم؟ ميزانيتك كام تقريبا؟ وانتو كام واحد؟ (تقدر تجاوب على اللي تعرفه والباقي هختاره أنا من الداتا وأقولك).', 'Sure, let me set up an outing. Tell me: which city or governorate? How many days? Roughly what budget? How many people? Answer what you know and I will pick the rest from the data and tell you.');
          break;
        }
        var o = { govs: ent.govs, cities: ent.cities, days: ent.days || 1, budget: state.budget, people: state.people || ent.people, cats: ent.cats, origin: state.origin, cuisine: ent.cuisine, meals: ent.meals, mods: ent.mods };
        if (ent.places.length && !ent.govs.length) { var pp = self.byId[ent.places[0].id]; o.govs = [pp.gov]; calls.push({ tool: 'place_gov', id: pp.id }); }
        var plan = this.planTrip(o); calls.push({ tool: 'plan_trip', args: { govs: plan.govs, days: o.days, cats: o.cats } });
        state.plan = plan; res.plan = plan; res.verification = this.verify(plan);
        var head = ar ? 'تمام، دي خطة ' + plan.days.length + ' يوم' + (plan.note === 'auto' ? ' في ' + this.gn(plan.govs[0], 'ar') + ' (اخترتها أنا من الداتا حسب الميزانية والقرب – غيّر لو عايز غيرها)' : ' في ' + plan.govs.map(function (g) { return self.gn(g, 'ar'); }).join(' و')) + ':'
          : 'Here is a ' + plan.days.length + '-day plan' + (plan.note === 'auto' ? ' in ' + this.gn(plan.govs[0], 'en') + ' (chosen from the data by budget and distance - tell me if you prefer another)' : ' in ' + plan.govs.map(function (g) { return self.gn(g, 'en'); }).join(' & ')) + ':';
        var body = this.renderPlan(plan, lang), warn = '';
        if (state.budget) { var fits = plan.cost.totalLow <= state.budget; warn = '\n' + (ar ? (fits ? '✓ الإجمالي التقريبي (بدون إقامة) داخل ميزانيتك ' + fmt(state.budget) + ' جنيه.' : 'الإجمالي التقريبي أعلى من ميزانيتك ' + fmt(state.budget) + ' جنيه – قولي "خليها أرخص" وأنا أعدل.') : (fits ? 'Within your ' + fmt(state.budget) + ' EGP budget (excluding lodging).' : 'Above your ' + fmt(state.budget) + ' EGP budget - say "make it cheaper" and I will adjust.')); }
        reply = head + '\n\n' + body + warn; break;
      }
      case 'edit_plan': {
        if (!state.plan) { say('مفيش خطة لسه أعدّل عليها. قولي "خطط لي يومين في ..." الأول.', 'There is no plan to edit yet. Ask me to plan a trip first.'); break; }
        var plan2 = state.plan, before = plan2.cost.totalLow;
        if (ent.mods.cheaper) { var ch = this.reduceCost(plan2, ent.dayIdx); calls.push({ tool: 'reduce_cost', changes: ch });
          if (!ch.length) { say('مفيش بديل أرخص مناسب في نفس المحافظة بالداتا الحالية، فسيبت الخطة زي ما هي.', 'No cheaper alternative in the same governorate in the current data, so I left the plan unchanged.'); break; }
          reply = (ar ? 'عدّلت: ' + ch.map(function (c) { return self.nm(self.byId[c.from], 'ar') + ' ← ' + self.nm(self.byId[c.to], 'ar'); }).join('، ') + '\nالإجمالي كان ≈ ' + fmt(before) + ' وبقى ≈ ' + fmt(plan2.cost.totalLow) + ' جنيه (بدون إقامة).' : 'Changed: ' + ch.map(function (c) { return self.nm(self.byId[c.from], 'en') + ' -> ' + self.nm(self.byId[c.to], 'en'); }).join(', ') + '\nTotal was ~' + fmt(before) + ' now ~' + fmt(plan2.cost.totalLow) + ' EGP (no lodging).') + '\n\n' + this.renderPlan(plan2, lang); }
        else if (ent.dayIdx) { var ok = this.regenDay(plan2, ent.dayIdx); calls.push({ tool: 'regen_day', day: ent.dayIdx }); reply = ok ? (ar ? 'غيّرت اليوم ' + ent.dayIdx + ':\n\n' : 'Changed day ' + ent.dayIdx + ':\n\n') + this.renderPlan(plan2, lang) : (ar ? 'مفيش يوم بالرقم ده في الخطة.' : 'There is no such day in the plan.'); }
        else say('تحب أعدّل إيه؟ ممكن "خليها أرخص" أو "غيّر اليوم التاني".', 'What should I change? e.g. "make it cheaper" or "change day 2".');
        res.plan = plan2; res.verification = this.verify(plan2); break;
      }
      case 'discover': {
        var ps = this.searchPlaces({ gov: ent.govs, city: ent.cities, cats: ent.cats, limit: 5, hidden: ent.mods.hidden, free: ent.mods.free, maxPrice: ent.mods.free ? 0 : null, q: ent.cats.length || ent.govs.length ? null : text });
        if (ent.govs.length) ps = ps.filter(function (p) { return ent.govs.indexOf(p.gov) >= 0; });
        calls.push({ tool: 'search_places', args: { gov: ent.govs, cats: ent.cats } }); res.places = ps;
        if (!ps.length) { say('ملقتش أماكن بالمواصفات دي في الداتا بتاعتي.', 'I found no places matching that in my data.'); break; }
        reply = (ar ? 'أحسن ' + ps.length + ' أماكن' + (ent.govs.length ? ' في ' + ent.govs.map(function (g) { return self.gn(g, 'ar'); }).join(' و') : '') + (ent.cats.length ? ' (' + ent.cats.map(function (c) { return CAT_NAMES[c].ar; }).join('، ') + ')' : '') + ':\n' : 'Top ' + ps.length + ' places' + (ent.govs.length ? ' in ' + ent.govs.map(function (g) { return self.gn(g, 'en'); }).join(' & ') : '') + ':\n') +
          ps.map(function (p, i) { var pi = self.priceInfo(p); return (i + 1) + '. ' + self.nm(p, lang) + ' – ' + self.catLabel(p.cat, lang) + ' – ⭐' + p.rating + ' – ' + (pi.v != null ? fmt(pi.v) + (ar ? ' جنيه ' : ' EGP ') + TAG[lang].v : (ar ? 'السعر ' : 'price ') + TAG[lang].u); }).join('\n'); break;
      }
      case 'compare': {
        var gs = ent.govs.slice(0, 2); if (gs.length < 2) { say('قولي مكانين أو محافظتين أقارن بينهم، مثلا "قارن بين سيوة والفيوم".', 'Name two governorates to compare, e.g. "compare Siwa and Fayoum".'); break; }
        var cs = this.compare(gs[0], gs[1]); calls.push({ tool: 'compare', args: gs });
        reply = cs.map(function (s) { return (ar ? '▪ ' + self.gn(s.gov, 'ar') + ': ' + s.n + ' مكان في الداتا' : '▪ ' + self.gn(s.gov, 'en') + ': ' + s.n + ' places in the data') +
          (s.fromCairo ? (ar ? '، ' + s.fromCairo.km + ' كم من القاهرة (≈ ' + Math.round(s.fromCairo.min / 60 * 10) / 10 + ' س بالعربية) ' + TAG.ar.e : ', ' + s.fromCairo.km + ' km from Cairo (~' + Math.round(s.fromCairo.min / 60 * 10) / 10 + ' h by car) ' + TAG.en.e) : '') +
          '\n   ' + (ar ? 'أنواع: ' : 'types: ') + Object.keys(s.cats).map(function (c) { return CAT_NAMES[c][lang] + ' ' + s.cats[c]; }).join('، ') +
          '\n   ' + (ar ? 'متوسط تذاكر معروفة: ' : 'avg known ticket: ') + (s.avgTicket != null ? fmt(s.avgTicket) + (ar ? ' جنيه (من ' + s.pricedN + ' مكان فقط)' : ' EGP (from only ' + s.pricedN + ' places)') : TAG[lang].u) +
          '\n   ' + (ar ? 'أشهر: ' : 'top: ') + s.top.map(function (p) { return self.nm(p, lang); }).join('، '); }).join('\n');
        break;
      }
      case 'get_there': {
        var target = ent.places.length ? this.byId[ent.places[0].id] : null; var og = state.origin || (ent.origin) || null;
        if (!target && ent.govs.length) { var tg = this.searchPlaces({ gov: [ent.govs[ent.govs.length - 1]], limit: 1 })[0]; if (tg) { target = tg; state.lastPlace = tg.id; calls.push({ tool: 'top_place_in_gov', args: [tg.gov] }); if (ent.govs.length > 1 && !state.origin) state.origin = { gov: ent.govs[0] }; } }
        if (!target) { say('إنت عايز تروح فين بالظبط؟ اكتب اسم المكان.', 'Which place do you want to get to?'); break; }
        var ogov = og ? og.gov : null, assumed = false; if (!ogov) { ogov = ent.govs[0] && ent.govs[0] !== target.gov ? ent.govs[0] : 'cairo'; assumed = true; }
        var a = this.access(target.id, ogov, og && og.city); calls.push({ tool: 'access', args: [target.id, ogov] }); res.access = a;
        var hub = a.hubs && a.hubs[0];
        if (a.sameGov || a.km == null) { /* still give what we have */ }
        var lines = [];
        if (og && og.approx) lines.push(ar ? '• ملحوظة: "' + og.approx + '" مش مدينة مسجلة عندي، فالحساب من محافظة ' + (a.origin ? a.origin.ar : '') + ' ≈ تقريبي (لو قلتلي أقرب مدينة كبيرة هضبطها).' : '• Note: "' + og.approx + '" is not a mapped city in my data, so this is calculated from ' + (a.origin ? a.origin.en : '') + ' governorate ≈ approximate.');
        lines.push(ar ? 'من ' + (a.origin ? a.origin.ar : '') + (assumed ? ' (افتراض – قولي انت منين)' : '') + ' إلى ' + self.nm(target, 'ar') + ':' : 'From ' + (a.origin ? a.origin.en : '') + (assumed ? ' (assumed - tell me where you are)' : '') + ' to ' + self.nm(target, 'en') + ':');
        (function () {
          function hubTxt(h) { var nmh = ar ? h.ar : h.en; return nmh + ' ' + (h.verified ? TAG[lang].v : TAG[lang].u); }
          var CT = { sharqia: ['موقف عبود', 'موقف أحمد حلمي (رمسيس)'], qalyubia: ['موقف عبود (شبرا)'], dakahlia: ['موقف أحمد حلمي (رمسيس)'], gharbia: ['موقف أحمد حلمي (رمسيس)'], monufia: ['موقف أحمد حلمي (رمسيس)', 'موقف عبود'], damietta: ['موقف أحمد حلمي (رمسيس)'], 'kafr-el-sheikh': ['موقف أحمد حلمي (رمسيس)'], beheira: ['موقف أحمد حلمي (رمسيس)'], suez: ['موقف جسر السويس'], ismailia: ['موقف جسر السويس'], 'port-said': ['موقف جسر السويس'], 'south-sinai': ['موقف جسر السويس'], 'north-sinai': ['موقف جسر السويس'], 'red-sea': ['موقف جسر السويس'], fayoum: ['موقف المنيب'], 'beni-suef': ['موقف المنيب'], minya: ['موقف المنيب'], asyut: ['موقف المنيب'], sohag: ['موقف المنيب'], qena: ['موقف المنيب'], luxor: ['موقف المنيب'], aswan: ['موقف المنيب'] };
          var oc = a.hubCity, ohubs = (a.hubs || []);
          var head = ar ? '• اركب من: ' : '• Board at: ';
          if (og && og.approx) lines.push(ar ? '• في ' + og.approx + ' نفسها: اسم موقف الميكروباص المحلي ؟ مش عندي في الداتا (اسأل أهل البلد، ومعتاد يكون في موقف على الطريق الرئيسي ؟)' : '• In ' + og.approx + ' itself: the local microbus stop name is ? not in my data (ask locally).');
          if (ohubs.length) lines.push(head + ohubs.map(hubTxt).join(ar ? ' | ' : ' | ') + (oc ? (ar ? ' (في ' + oc.ar + (og && og.approx ? '، أقرب مدينة رئيسية في المحافظة' : '') + ')' : ' (in ' + oc.en + ')') : ''));
          else lines.push(head + (ar ? '؟ مفيش اسم موقف متسجل للمدينة دي' : '? no stop name on record for this origin'));
          var dg = self.govById[target.gov], dc = dg && (dg.cities.filter(function (x) { return target.city && x.en === target.city.en; })[0] || dg.cities[0]);
          var dh = (dc && dc.hubs) || [];
          var arr = [];
          if (target.gov === 'cairo' && ogov !== 'cairo' && CT[ogov]) arr = CT[ogov];
          if (dh.length) lines.push((ar ? '• توصل في: ' : '• Arrive at: ') + dh.map(hubTxt).join(' | ') + (dc ? (ar ? ' (' + dc.ar + ')' : ' (' + dc.en + ')') : ''));
          if (arr.length) lines.push((ar ? '• ولو داخل القاهرة بالميكروباص/الأتوبيس من ' + (a.origin ? a.origin.ar : '') + ': غالبًا بتوصل ' + arr.join(' أو ') + ' ؟ معروف شعبيًا، مش من مصدر منشور (اتأكد قبل ما تتحرك)' : '• Into Cairo by bus/microbus: usually ' + arr.join(' or ') + ' ? common knowledge, not from a published source'));
          else if (!dh.length) lines.push(ar ? '• توصل في: ؟ مفيش اسم موقف وصول متسجل' : '• Arrive at: ? no arrival stop on record');
        })();
        if (a.km != null) lines.push(ar ? '• المسافة ≈ ' + a.km + ' كم، ≈ ' + Math.round(a.min / 60 * 10) / 10 + ' ساعة بالعربية ' + TAG.ar.e : '• Distance ~' + a.km + ' km, ~' + Math.round(a.min / 60 * 10) / 10 + ' h by car ' + TAG.en.e);
        if (a.cost) {
          var cc = a.cost;
          lines.push((ar ? '• بنزين عربية ≈ ' + fmt(cc.car) + ' جنيه (بدون رسوم طريق) ' : '• Car fuel ~' + fmt(cc.car) + ' EGP (no tolls) ') + TAG[lang].e);
          if (cc.bus) lines.push((ar ? '• أتوبيس ≈ ' + cc.bus[0] + '–' + cc.bus[1] + ' جنيه ' : '• Intercity bus ~' + cc.bus[0] + '-' + cc.bus[1] + ' EGP ') + TAG[lang].e);
          if (cc.train) lines.push((ar ? '• قطر ≈ ' + cc.train[0] + '–' + cc.train[1] + ' جنيه ' : '• Train ~' + cc.train[0] + '-' + cc.train[1] + ' EGP ') + TAG[lang].e);
          else if (!cc.local) lines.push(ar ? '• قطر: مفيش خدمة ركاب بين المحافظتين في الداتا' : '• Train: no passenger rail between these governorates in the data');
          if (cc.mini) lines.push((ar ? '• ميكروباص ≈ ' + cc.mini[0] + '–' + cc.mini[1] + ' جنيه (بدون مصدر منشور) ' : '• Microbus ~' + cc.mini[0] + '-' + cc.mini[1] + ' EGP (no published source) ') + TAG[lang].u);
        }
        if (a.transportText) lines.push((ar ? '• داخل المنطقة: ' + a.transportText.ar : '• On arrival: ' + a.transportText.en));
        lines.push(a.parking ? (ar ? '• أقرب موقف عربيات في OSM على بعد ' + a.parking.m + ' م ' + TAG.ar.u + (a.parking.name ? ' (' + a.parking.name + ')' : '') : '• Nearest mapped parking (OSM): ' + a.parking.m + ' m ' + TAG.en.u) : (ar ? '• موقف عربيات: مفيش موقف متسجل في OSM قريب ' + TAG.ar.u : '• Parking: none mapped in OSM nearby ' + TAG.en.u));
        reply = lines.join('\n'); break;
      }
      case 'food': {
        var tp = ent.places.length ? this.byId[ent.places[0].id] : (state.plan ? this.byId[state.plan.days[0].stops[0]] : null);
        if (!tp && ent.govs.length) { var sp = this.searchPlaces({ gov: ent.govs, limit: 1 }); tp = sp[0] || null; }
        if (!tp) { say('أكل جنب أنهي مكان؟ قولي اسم المكان.', 'Near which place? Tell me the place name.'); break; }
        var f = this.foodNear(tp.id, ent.cuisine, 4); calls.push({ tool: 'food_near', args: [tp.id, ent.cuisine] });
        var list = f.none ? f.list : f, miss = f.none;
        if (!list.length) { say('مفيش مطاعم متسجلة قريبة من ' + this.nm(tp, 'ar') + ' في الداتا ' + TAG.ar.u, 'No restaurants are mapped near ' + this.nm(tp, 'en') + ' ' + TAG.en.u); break; }
        reply = (miss ? (ar ? 'مفيش النوع ده قريب من ' + this.nm(tp, 'ar') + '، دي أقرب مطاعم موجودة:\n' : 'That cuisine is not mapped near ' + this.nm(tp, 'en') + '; nearest restaurants instead:\n') : (ar ? 'مطاعم قريبة من ' + this.nm(tp, 'ar') + ':\n' : 'Restaurants near ' + this.nm(tp, 'en') + ':\n')) +
          list.map(function (r) { return '• ' + ((r.n && (r.n[lang] || r.n.en)) || '?') + (r.c ? ' (' + r.c.slice(0, 3).join('/') + ')' : '') + ' – ' + r.m + (ar ? ' م' : ' m'); }).join('\n') + '\n' + (ar ? 'السعر والمواعيد: ' + TAG.ar.u + ' (مفيش مصدر مجاني)' : 'Prices and hours: ' + TAG.en.u + ' (no free source)'); break;
      }
      case 'booking': {
        var bp = ent.places.length ? this.byId[ent.places[0].id] : null;
        var head = ar ? 'أنا مش بعمل حجوزات ومعنديش ربط بأي موقع حجز أو دفع، فمقدرش أحجزلك بنفسي. ' : 'I cannot book or pay for anything; I have no booking or payment connection. ';
        var lines2 = [head];
        if (bp) { var bpi = this.priceInfo(bp); calls.push({ tool: 'get_place', args: [bp.id] });
          lines2.push((ar ? 'اللي عندي عن ' + this.nm(bp, 'ar') + ' من الداتا:\n• التذكرة: ' : 'What I have on ' + this.nm(bp, 'en') + ':\n• Ticket: ') + (bpi.v != null ? fmt(bpi.v) + (ar ? ' جنيه ' : ' EGP ') + TAG[lang].v : TAG[lang].u));
          lines2.push((ar ? '• المواعيد: ' : '• Hours: ') + ((bp.hours && (bp.hours[lang] || bp.hours.en || bp.hours.ar)) ? (bp.hours[lang] || bp.hours.en || bp.hours.ar) + ' ' + TAG[lang].v : TAG[lang].u));
          lines2.push(ar ? 'غالبا التذاكر بتتشرى من شباك المكان أو موقعه الرسمي؛ مفيش لينك رسمي متأكد منه عندي ' + TAG.ar.u : 'Tickets are usually bought at the site gate or its official website; I have no verified official link ' + TAG.en.u);
        } else {
          lines2.push(ar ? 'الفنادق والطيران والقطر والطاولات: مفيش عندي داتا أسعار ولا إتاحة ' + TAG.ar.u + '. ممكن أساعدك تخطط الرحلة وتعرف المواعيد وسعر التذكرة لو معروف، والحجز نفسه من الموقع أو التطبيق الرسمي.' : 'Hotels, flights, trains and tables: I have no price or availability data ' + TAG.en.u + '. I can help plan the trip and show ticket prices and hours where known; the booking itself is done on the official site or app.');
        }
        reply = lines2.join('\n'); break;
      }
      case 'place_info': {
        if (!ent.places.length) { say('تقصد أنهي مكان؟', 'Which place do you mean?'); break; }
        var pl = this.byId[ent.places[0].id], pi2 = this.priceInfo(pl); calls.push({ tool: 'get_place', args: [pl.id] });
        reply = (ar ? pl.name.ar : pl.name.en) + ' – ' + this.gn(pl.gov, lang) + ' – ' + this.catLabel(pl.cat, lang) + '\n' + (pl.desc[lang] || pl.desc.en) + '\n' +
          (ar ? '• التذكرة: ' : '• Ticket: ') + (pi2.v != null ? fmt(pi2.v) + (ar ? ' جنيه (مصري) ' : ' EGP (Egyptian) ') + TAG[lang].v : TAG[lang].u) + '\n' + (ar ? '• المواعيد: ' : '• Hours: ') + (pl.hours ? pl.hours[lang] + ' ' + TAG[lang].v : TAG[lang].u) + '\n' + (ar ? '• مدة الزيارة: ' : '• Visit time: ') + (pl.duration ? pl.duration[lang] : TAG[lang].u) + '\n' + (ar ? '• الإحداثيات: ' : '• Coordinates: ') + pl.lat + ', ' + pl.lng + ' ' + (pl.coords === 'verified' ? TAG[lang].v : TAG[lang].e) + '\n' + (ar ? 'المصدر: ' : 'Source: ') + pl.source;
        res.places = [pl]; break;
      }
      case 'nearby_help': {
        var np = ent.places.length ? this.byId[ent.places[0].id] : null; var ty = /(صيدل|pharm)/.test(norm(text)) ? 'pharmacy' : 'hospital';
        if (!np) { say('جنب أنهي مكان؟', 'Near which place?'); break; }
        var h = this.nearbyHelp(np.id, ty, 3); calls.push({ tool: 'nearby_help', args: [np.id, ty] });
        reply = h.length ? (ar ? (ty === 'pharmacy' ? 'صيدليات' : 'مستشفيات') + ' قريبة من ' + this.nm(np, 'ar') + ' (OpenStreetMap):\n' : (ty === 'pharmacy' ? 'Pharmacies' : 'Hospitals') + ' near ' + this.nm(np, 'en') + ' (OpenStreetMap):\n') + h.map(function (x) { return '• ' + ((x.n && (x.n[lang] || x.n.en)) || '?') + ' – ' + x.m + (ar ? ' م' : ' m'); }).join('\n') + '\n' + (ar ? 'للطوارئ اتصل 123 (إسعاف) أو 122 (شرطة) – اتأكد من الأرقام الرسمية.' : 'Emergencies: 123 (ambulance) / 122 (police) - confirm official numbers.') : (ar ? 'مفيش ' + (ty === 'pharmacy' ? 'صيدليات' : 'مستشفيات') + ' متسجلة قريبة في الداتا ' + TAG.ar.u : 'None mapped nearby in the data ' + TAG.en.u);
        break;
      }
      case 'budget': {
        if (state.plan) { var c2 = state.plan.cost; reply = this.renderPlan(state.plan, lang).split('\n').filter(function (l) { return /^(•|-|التكلفة|Approx|الإجمالي|Total)/.test(l); }).join('\n'); }
        else if (ent.budget) { var o2 = { govs: ent.govs, days: ent.days || 2, budget: ent.budget, people: ent.people, cats: ent.cats, origin: state.origin, mods: ent.mods }; var pln = this.planTrip(o2); state.plan = pln; res.plan = pln; res.verification = this.verify(pln); reply = (ar ? 'على ميزانية ' + fmt(ent.budget) + ' جنيه، دي أقرب خطة:\n\n' : 'For ' + fmt(ent.budget) + ' EGP, here is the closest plan:\n\n') + this.renderPlan(pln, lang); }
        else say('قولي ميزانيتك وعدد الأيام وأنا أطلعلك خطة.', 'Tell me your budget and number of days and I will build a plan.');
        break;
      }
      case 'weather': say('الطقس لسه مش متوصل في النسخة دي. هنوصله بخدمة مجانية (Open-Meteo) في مرحلة جاية. تقدر تسألني عن الأماكن والخطط والتكاليف.', 'Weather is not connected in this version yet (a free service, Open-Meteo, is planned for a later phase). I can help with places, plans and costs.'); break;
      case 'greet_help': say('أهلا! أنا مساعد مصر جايد. أقدر أخطط رحلتك (بميزانية وأيام)، أرشحلك أماكن، أقارن بين محافظتين، أقولك إزاي توصل وتكلفته، وأرشحلك مطاعم قريبة. كل رقم بعلّم عليه مؤكد ولا تقدير.', 'Hi! I am the MasrGuide assistant. I can plan a trip by budget and days, suggest places, compare governorates, tell you how to get there and what it costs, and find nearby restaurants. Every number is labelled verified or estimate.'); break;
      default: say('مش متأكد فهمت قصدك. جرب: "خطط لي يومين في الإسكندرية بـ 3000 جنيه" أو "إزاي أروح سيوة من القاهرة".', 'I am not sure I understood. Try: "plan 2 days in Alexandria for 3000 EGP" or "how do I get to Siwa from Cairo".');
    }
    res.reply = reply; res.state = state; state.last = intent; return res;
  };

  var api = { Engine: Engine, norm: norm, toks: toks, featurize: featurize, DIM: DIM, hash: hash, CAT_NAMES: CAT_NAMES, hav: hav };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MIE = api;
})(typeof window !== 'undefined' ? window : globalThis);
