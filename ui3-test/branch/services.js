/* MasrGuide — خدمات قريبة + طرق وصول + شراكات
   الربط تلقائي: كل خدمة مربوطة بمدينة، والتطبيق يعرض لأي مكان
   الخدمات الموجودة في مدينته (مطاعم / سوبر ماركت / صيدليات) مرتبة بالأقرب. */
window.MG_SERVICES = [
  { id:"s1", type:"restaurant", city:"القاهرة", dist:"200 م", rating:4.7, hours:{ar:"12 م – 12 ص", en:"12 PM – 12 AM"}, name:{ar:"مطعم أبو طارق — كشري", en:"Abu Tarek — Koshary"} },
  { id:"s2", type:"restaurant", city:"القاهرة", dist:"350 م", rating:4.6, hours:{ar:"9 ص – 11 م", en:"9 AM – 11 PM"}, name:{ar:"مطعم صبحي كابر — مشويات", en:"Sobhy Kaber — Grills"} },
  { id:"s3", type:"market", city:"القاهرة", dist:"150 م", rating:4.5, hours:{ar:"24 ساعة", en:"24 hours"}, name:{ar:"كارفور — وسط البلد", en:"Carrefour — Downtown"} },
  { id:"s4", type:"pharmacy", city:"القاهرة", dist:"100 م", rating:4.8, hours:{ar:"24 ساعة", en:"24 hours"}, name:{ar:"صيدلية العزبي", en:"El Ezaby Pharmacy"} },
  { id:"s5", type:"restaurant", city:"الجيزة", dist:"400 م", rating:4.6, hours:{ar:"10 ص – 11 م", en:"10 AM – 11 PM"}, name:{ar:"مطعم 9 Pyramids Lounge", en:"9 Pyramids Lounge"} },
  { id:"s6", type:"market", city:"الجيزة", dist:"600 م", rating:4.4, hours:{ar:"9 ص – 12 ص", en:"9 AM – 12 AM"}, name:{ar:"سبينس — الهرم", en:"Spinneys — Haram"} },
  { id:"s7", type:"pharmacy", city:"الجيزة", dist:"300 م", rating:4.7, hours:{ar:"24 ساعة", en:"24 hours"}, name:{ar:"صيدلية سيف — الهرم", en:"Seif Pharmacy — Haram"} },
  { id:"s8", type:"restaurant", city:"الأقصر", dist:"250 م", rating:4.7, hours:{ar:"11 ص – 11 م", en:"11 AM – 11 PM"}, name:{ar:"مطعم الكبابجي — الأقصر", en:"Al Kababgy — Luxor"} },
  { id:"s9", type:"market", city:"الأقصر", dist:"300 م", rating:4.3, hours:{ar:"9 ص – 10 م", en:"9 AM – 10 PM"}, name:{ar:"سوبر ماركت أولاد رجب — الأقصر", en:"Awlad Ragab — Luxor"} },
  { id:"s10", type:"pharmacy", city:"الأقصر", dist:"180 م", rating:4.6, hours:{ar:"24 ساعة", en:"24 hours"}, name:{ar:"صيدلية النهدي — الأقصر", en:"Nahdi Pharmacy — Luxor"} },
  { id:"s11", type:"restaurant", city:"أسوان", dist:"300 م", rating:4.8, hours:{ar:"12 م – 11 م", en:"12 PM – 11 PM"}, name:{ar:"مطعم مكة — أسماك نيلية", en:"Makkah — Nile Fish"} },
  { id:"s12", type:"pharmacy", city:"أسوان", dist:"220 م", rating:4.5, hours:{ar:"9 ص – 12 ص", en:"9 AM – 12 AM"}, name:{ar:"صيدلية د. أحمد — أسوان", en:"Dr. Ahmed Pharmacy — Aswan"} },
  { id:"s13", type:"restaurant", city:"الإسكندرية", dist:"150 م", rating:4.8, hours:{ar:"10 ص – 12 ص", en:"10 AM – 12 AM"}, name:{ar:"مطعم قدورة — أسماك", en:"Kadoura — Seafood"} },
  { id:"s14", type:"market", city:"الإسكندرية", dist:"400 م", rating:4.5, hours:{ar:"24 ساعة", en:"24 hours"}, name:{ar:"فتح الله ماركت — سموحة", en:"Fathalla Market — Smouha"} },
  { id:"s15", type:"pharmacy", city:"الإسكندرية", dist:"120 م", rating:4.7, hours:{ar:"24 ساعة", en:"24 hours"}, name:{ar:"صيدلية العزبي — الإسكندرية", en:"El Ezaby Pharmacy — Alexandria"} },
  { id:"s16", type:"restaurant", city:"شرم الشيخ", dist:"200 م", rating:4.6, hours:{ar:"12 م – 1 ص", en:"12 PM – 1 AM"}, name:{ar:"مطعم فارس — أسماك", en:"Fares — Seafood"} },
  { id:"s17", type:"market", city:"شرم الشيخ", dist:"350 م", rating:4.4, hours:{ar:"24 ساعة", en:"24 hours"}, name:{ar:"سوبر ماركت رجب — نعمة", en:"Ragab Supermarket — Naama"} },
  { id:"s18", type:"pharmacy", city:"شرم الشيخ", dist:"250 م", rating:4.6, hours:{ar:"24 ساعة", en:"24 hours"}, name:{ar:"صيدلية سيف — شرم الشيخ", en:"Seif Pharmacy — Sharm"} },
  { id:"s19", type:"restaurant", city:"الغردقة", dist:"300 م", rating:4.7, hours:{ar:"11 ص – 12 ص", en:"11 AM – 12 AM"}, name:{ar:"مطعم الحلقة — أسماك", en:"El Halaka — Seafood"} },
  { id:"s20", type:"market", city:"الغردقة", dist:"280 م", rating:4.4, hours:{ar:"9 ص – 12 ص", en:"9 AM – 12 AM"}, name:{ar:"سوبر ماركت أبو عشرة — الغردقة", en:"Abu Ashra Supermarket — Hurghada"} },
  { id:"s21", type:"restaurant", city:"دهب", dist:"100 م", rating:4.8, hours:{ar:"9 ص – 12 ص", en:"9 AM – 12 AM"}, name:{ar:"مطعم بلو هاوس — دهب", en:"Blue House — Dahab"} },
  { id:"s22", type:"pharmacy", city:"دهب", dist:"200 م", rating:4.5, hours:{ar:"9 ص – 11 م", en:"9 AM – 11 PM"}, name:{ar:"صيدلية دهب المركزية", en:"Dahab Central Pharmacy"} },
  { id:"s23", type:"restaurant", city:"سيوة", dist:"400 م", rating:4.7, hours:{ar:"12 م – 10 م", en:"12 PM – 10 PM"}, name:{ar:"مطعم أدرير أميلال — سيوة", en:"Adrère Amellal — Siwa"} },
  { id:"s24", type:"market", city:"سيوة", dist:"500 م", rating:4.2, hours:{ar:"9 ص – 9 م", en:"9 AM – 9 PM"}, name:{ar:"سوق سيوة — تمور وزيتون", en:"Siwa Market — Dates & Olives"} },
  { id:"s25", type:"restaurant", city:"الفيوم", dist:"350 م", rating:4.5, hours:{ar:"11 ص – 10 م", en:"11 AM – 10 PM"}, name:{ar:"مطعم تونس فيليدج — الفيوم", en:"Tunis Village — Fayoum"} },
  { id:"s26", type:"pharmacy", city:"الفيوم", dist:"300 م", rating:4.4, hours:{ar:"9 ص – 11 م", en:"9 AM – 11 PM"}, name:{ar:"صيدلية الفيوم الحديثة", en:"Modern Fayoum Pharmacy"} },
  { id:"s27", type:"market", city:"6 أكتوبر", dist:"500 م", rating:4.5, hours:{ar:"9 ص – 12 ص", en:"9 AM – 12 AM"}, name:{ar:"هايبر وان — 6 أكتوبر", en:"Hyper One — 6th of October"} },
  { id:"s28", type:"pharmacy", city:"6 أكتوبر", dist:"450 م", rating:4.6, hours:{ar:"24 ساعة", en:"24 hours"}, name:{ar:"صيدلية العزبي — أكتوبر", en:"El Ezaby Pharmacy — October"} }
];

/* طرق الوصول بتكلفتها التقديرية — قالب لكل مدينة (تُعرض في صفحة التفاصيل) */
window.MG_CITY_ROUTES = {
  "القاهرة": [
    { mode:{ar:"مترو الأنفاق", en:"Metro"}, from:{ar:"أي محطة مترو", en:"Any metro station"}, time:{ar:"20 – 45 دقيقة", en:"20–45 min"}, cost:"20 ج.م" },
    { mode:{ar:"أوبر / كريم", en:"Uber / Careem"}, from:{ar:"أي مكان بالقاهرة", en:"Anywhere in Cairo"}, time:{ar:"20 – 60 دقيقة", en:"20–60 min"}, cost:"80 – 250 ج.م" },
    { mode:{ar:"تاكسي / ميكروباص", en:"Taxi / Microbus"}, from:{ar:"وسط البلد", en:"Downtown"}, time:{ar:"30 – 60 دقيقة", en:"30–60 min"}, cost:"30 – 120 ج.م" }
  ],
  "الجيزة": [
    { mode:{ar:"مترو الجيزة + تاكسي", en:"Giza metro + taxi"}, from:{ar:"وسط القاهرة", en:"Downtown Cairo"}, time:{ar:"45 – 60 دقيقة", en:"45–60 min"}, cost:"50 – 150 ج.م" },
    { mode:{ar:"أوبر / كريم", en:"Uber / Careem"}, from:{ar:"أي مكان بالقاهرة", en:"Anywhere in Cairo"}, time:{ar:"30 – 60 دقيقة", en:"30–60 min"}, cost:"150 – 350 ج.م" },
    { mode:{ar:"جولة منظمة", en:"Organised tour"}, from:{ar:"فندقك", en:"Your hotel"}, time:{ar:"نصف يوم", en:"Half a day"}, cost:"800 – 1,500 ج.م" }
  ],
  "الأقصر": [
    { mode:{ar:"طيران داخلي", en:"Domestic flight"}, from:{ar:"القاهرة", en:"Cairo"}, time:{ar:"ساعة", en:"1 hour"}, cost:"2,500 – 4,500 ج.م" },
    { mode:{ar:"قطار النوم / قطار VIP", en:"Sleeper / VIP train"}, from:{ar:"القاهرة", en:"Cairo"}, time:{ar:"9 – 10 ساعات", en:"9–10 hours"}, cost:"400 – 1,200 ج.م" },
    { mode:{ar:"تاكسي / حنطور داخل الأقصر", en:"Taxi / carriage in Luxor"}, from:{ar:"الكورنيش", en:"Corniche"}, time:{ar:"10 – 20 دقيقة", en:"10–20 min"}, cost:"50 – 150 ج.م" }
  ],
  "أسوان": [
    { mode:{ar:"طيران داخلي", en:"Domestic flight"}, from:{ar:"القاهرة", en:"Cairo"}, time:{ar:"ساعة وربع", en:"1h 15min"}, cost:"2,800 – 5,000 ج.م" },
    { mode:{ar:"قطار النوم", en:"Sleeper train"}, from:{ar:"القاهرة", en:"Cairo"}, time:{ar:"12 ساعة", en:"12 hours"}, cost:"500 – 1,300 ج.م" },
    { mode:{ar:"تاكسي / توك توك داخل أسوان", en:"Taxi / tuk-tuk in Aswan"}, from:{ar:"الكورنيش", en:"Corniche"}, time:{ar:"10 – 25 دقيقة", en:"10–25 min"}, cost:"40 – 120 ج.م" }
  ],
  "الإسكندرية": [
    { mode:{ar:"قطار", en:"Train"}, from:{ar:"القاهرة — رمسيس", en:"Cairo — Ramses"}, time:{ar:"ساعتان ونصف", en:"2.5 hours"}, cost:"120 – 350 ج.م" },
    { mode:{ar:"باص", en:"Bus"}, from:{ar:"القاهرة", en:"Cairo"}, time:{ar:"3 ساعات", en:"3 hours"}, cost:"150 – 300 ج.م" },
    { mode:{ar:"ترام / ميكروباص داخل الإسكندرية", en:"Tram / microbus in Alexandria"}, from:{ar:"محطة الرمل", en:"Raml Station"}, time:{ar:"15 – 30 دقيقة", en:"15–30 min"}, cost:"10 – 30 ج.م" }
  ],
  "شرم الشيخ": [
    { mode:{ar:"طيران داخلي", en:"Domestic flight"}, from:{ar:"القاهرة", en:"Cairo"}, time:{ar:"ساعة", en:"1 hour"}, cost:"2,000 – 4,000 ج.م" },
    { mode:{ar:"باص", en:"Bus"}, from:{ar:"القاهرة", en:"Cairo"}, time:{ar:"6 ساعات", en:"6 hours"}, cost:"400 – 700 ج.م" },
    { mode:{ar:"تاكسي / ميكروباص داخل شرم", en:"Taxi / microbus in Sharm"}, from:{ar:"خليج نعمة", en:"Naama Bay"}, time:{ar:"10 – 20 دقيقة", en:"10–20 min"}, cost:"50 – 150 ج.م" }
  ],
  "الغردقة": [
    { mode:{ar:"طيران داخلي", en:"Domestic flight"}, from:{ar:"القاهرة", en:"Cairo"}, time:{ar:"ساعة", en:"1 hour"}, cost:"2,000 – 4,000 ج.م" },
    { mode:{ar:"باص", en:"Bus"}, from:{ar:"القاهرة", en:"Cairo"}, time:{ar:"5 ساعات", en:"5 hours"}, cost:"350 – 650 ج.م" },
    { mode:{ar:"تاكسي داخل الغردقة", en:"Taxi in Hurghada"}, from:{ar:"المارينا", en:"Marina"}, time:{ar:"10 – 20 دقيقة", en:"10–20 min"}, cost:"50 – 120 ج.م" }
  ],
  "دهب": [
    { mode:{ar:"باص", en:"Bus"}, from:{ar:"القاهرة", en:"Cairo"}, time:{ar:"8 ساعات", en:"8 hours"}, cost:"400 – 700 ج.م" },
    { mode:{ar:"طيران + باص", en:"Flight + bus"}, from:{ar:"القاهرة → شرم ثم دهب", en:"Cairo → Sharm, then Dahab"}, time:{ar:"ساعة + ساعة ونصف", en:"1h + 1.5h"}, cost:"2,200 – 4,200 ج.م" },
    { mode:{ar:"تاكسي / دراجة داخل دهب", en:"Taxi / bike in Dahab"}, from:{ar:"الممشى", en:"Promenade"}, time:{ar:"5 – 15 دقيقة", en:"5–15 min"}, cost:"20 – 80 ج.م" }
  ],
  "سيوة": [
    { mode:{ar:"باص", en:"Bus"}, from:{ar:"القاهرة عبر مطروح", en:"Cairo via Matrouh"}, time:{ar:"10 – 12 ساعة", en:"10–12 hours"}, cost:"500 – 900 ج.م" },
    { mode:{ar:"سيارة خاصة", en:"Private car"}, from:{ar:"القاهرة", en:"Cairo"}, time:{ar:"8 – 9 ساعات", en:"8–9 hours"}, cost:"2,500 – 4,000 ج.م" },
    { mode:{ar:"تروسيكل / تاكسي داخل سيوة", en:"Tricycle / taxi in Siwa"}, from:{ar:"وسط الواحة", en:"Oasis centre"}, time:{ar:"10 – 20 دقيقة", en:"10–20 min"}, cost:"30 – 100 ج.م" }
  ],
  "الفيوم": [
    { mode:{ar:"باص", en:"Bus"}, from:{ar:"القاهرة", en:"Cairo"}, time:{ar:"ساعتان", en:"2 hours"}, cost:"80 – 150 ج.م" },
    { mode:{ar:"سيارة خاصة", en:"Private car"}, from:{ar:"القاهرة", en:"Cairo"}, time:{ar:"ساعة ونصف", en:"1.5 hours"}, cost:"600 – 1,000 ج.م" },
    { mode:{ar:"سيارة دفع رباعي", en:"4x4 car"}, from:{ar:"الفيوم إلى الريان", en:"Fayoum to El Rayan"}, time:{ar:"ساعة", en:"1 hour"}, cost:"800 – 1,500 ج.م" }
  ],
  "default": [
    { mode:{ar:"باص سياحي", en:"Tourist bus"}, from:{ar:"القاهرة", en:"Cairo"}, time:{ar:"حسب المسافة", en:"Depends on distance"}, cost:"300 – 700 ج.م" },
    { mode:{ar:"سيارة خاصة", en:"Private car"}, from:{ar:"القاهرة", en:"Cairo"}, time:{ar:"حسب المسافة", en:"Depends on distance"}, cost:"1,500 – 3,500 ج.م" },
    { mode:{ar:"رحلة منظمة", en:"Organised tour"}, from:{ar:"فندقك", en:"Your hotel"}, time:{ar:"يوم كامل", en:"Full day"}, cost:"1,000 – 2,500 ج.م" }
  ]
};

/* شركاء — هيئات سياحة وفنادق ووكالات سفر وشركات مواصلات */
window.MG_PARTNERS_SEED = [
  { id:"p1", type:"authority", status:"active", name:{ar:"وزارة السياحة والآثار", en:"Ministry of Tourism & Antiquities"} },
  { id:"p2", type:"authority", status:"active", name:{ar:"هيئة تنشيط السياحة المصرية", en:"Egyptian Tourism Authority"} },
  { id:"p3", type:"hotel", status:"active", name:{ar:"فندق ماريوت القاهرة", en:"Cairo Marriott Hotel"} },
  { id:"p4", type:"hotel", status:"active", name:{ar:"شتيجنبرجر الأقصر", en:"Steigenberger Luxor"} },
  { id:"p5", type:"agency", status:"active", name:{ar:"ترافكو للسياحة", en:"Travco Travel"} },
  { id:"p6", type:"agency", status:"pending", name:{ar:"بلو سكاي ترافيل", en:"Blue Sky Travel"} },
  { id:"p7", type:"transport", status:"active", name:{ar:"جو باص", en:"Go Bus"} },
  { id:"p8", type:"hotel", status:"pending", name:{ar:"هيلتون شرم الشيخ", en:"Hilton Sharm El Sheikh"} }
];
