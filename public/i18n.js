/*
 * شهري ستاي: الواجهة الإنجليزية.
 * الصفحات مكتوبة بالعربية، وهذا الملف يترجم نصوص الواجهة عند اختيار الإنجليزية ويقلب الاتجاه.
 * محتوى المعلنين (العناوين والأوصاف) يُعرض كما كتبه أصحابه.
 */
(function () {
  'use strict';
  var KEY = 'ss_lang', lang = 'ar';
  try {
    var q = /[?&]lang=(ar|en)\b/.exec(location.search);
    if (q) localStorage.setItem(KEY, q[1]);
    lang = localStorage.getItem(KEY) === 'en' ? 'en' : 'ar';
  } catch (e) { /* التخزين غير متاح: تبقى العربية */ }
  var EN = lang === 'en', root = document.documentElement;
  window.ssLang = lang;

  function setLang(l) { try { localStorage.setItem(KEY, l); } catch (e) {} var u = location.href.replace(/([?&])lang=(ar|en)(&|$)/, function (m, a, b, c) { return c ? a : ''; }); if (u === location.href) location.reload(); else location.replace(u); }
  function addToggle() {
    var bar = document.querySelector('.top .wrap') || document.querySelector('.top > div'); if (!bar || document.getElementById('ssLang')) return;
    var b = document.createElement('button'); b.id = 'ssLang'; b.type = 'button'; b.setAttribute('data-noi18n', '');
    b.textContent = EN ? 'العربية' : 'English'; b.setAttribute('aria-label', EN ? 'التحويل إلى العربية' : 'Switch to English'); b.lang = EN ? 'ar' : 'en';
    b.style.cssText = 'flex:none;border:1.5px solid rgba(255,255,255,.28);background:none;color:#fff;border-radius:99px;padding:5px 12px;font:600 12.5px/1.6 inherit;font-family:inherit;cursor:pointer;white-space:nowrap';
    b.onclick = function () { setLang(EN ? 'ar' : 'en'); };
    var cta = bar.querySelector('.btn, button'); cta ? bar.insertBefore(b, cta) : bar.appendChild(b);
  }
  /* الشريط العلوي على الشاشات الضيقة: مساحات أصغر حتى لا تتداخل العناصر مع زر اللغة */
  var tight = document.createElement('style');
  tight.textContent = '@media(max-width:430px){.top a.lnk{padding:8px 5px!important;font-size:13px!important}.top .btn{padding:8px 11px!important;font-size:12px!important}#ssLang{padding:4px 9px!important;font-size:12px!important}.top img{height:26px!important}.top .wrap{gap:3px!important}.top b{font-size:14px!important}}';
  document.head.appendChild(tight);
  if (!EN) { document.addEventListener('DOMContentLoaded', addToggle); return; }

  root.lang = 'en'; root.dir = 'ltr'; root.classList.add('en');
  var css = document.createElement('style');
  css.textContent = 'html.en.i18n-wait body{opacity:0}' +
    'html.en .unit,html.en .ucard,html.en .tile{text-align:left}' +
    'html.en input[style*="text-align:right"],html.en input[style*="text-align: right"],html.en input[dir=ltr]{text-align:left!important}' +
    'html.en .top b{white-space:nowrap}@media(max-width:560px){html.en .top .name small,html.en .top .brand small{display:none}}' +
    'html.en dd{text-align:left!important}' +
    'html.en .sheet .x{left:auto;right:16px}html.en .sheet h2{padding-left:0;padding-right:44px}' +
    'html.en .how li{padding:12px 0 12px 44px}html.en .how li:before{right:auto;left:0}' +
    'html.en .track,html.en .fan{direction:rtl}' +
    'html.en .gal .nav.p{right:auto;left:12px}html.en .gal .nav.n{left:auto;right:12px}html.en .gal .cnt{left:auto;right:14px}' +
    'html.en .pain span:after,html.en .bar i{transform-origin:left center}' +
    'html.en .doc[lang=ar]{display:none}' +
    '@media(max-width:780px){html.en .lic{text-align:left}}';
  document.head.appendChild(css); root.classList.add('i18n-wait');

  var D = {
    /* عام */
    'شهري ستاي': 'Shahri Stay', 'الوحدات': 'Units', 'دخول المعلنين': 'Advertiser login', 'أضف إعلانك': 'List your unit', 'الرئيسية': 'Home',
    'بوابة المعلنين': 'Advertiser portal', 'سياسة الخصوصية': 'Privacy policy', 'الشروط والأحكام': 'Terms & conditions', 'الملكية الفكرية': 'Intellectual property', 'الشكاوى': 'Complaints',
    'شهري ستاي | SHAHRI STAY، علامة تابعة لمؤسسة لمعة الالماس التجارية': 'Shahri Stay | SHAHRI STAY, a brand of Lamaat Alalmas Trading Est.',
    'الرقم الموحد 7021499962، الرقم الضريبي 310861976100003': 'Unified No. 7021499962, VAT No. 310861976100003',
    'الرقم الموحد 7021499962، الرقم الضريبي 310861976100003، رخصة فال 1200018629': 'Unified No. 7021499962, VAT No. 310861976100003, FAL licence 1200018629',
    'وسيط عقاري مرخص، رخصة فال 1200018629': 'Licensed real estate broker, FAL licence 1200018629',
    'للتواصل:': 'Contact:', '،': ',', 'واتساب': 'WhatsApp', 'جدة، المملكة العربية السعودية © 2026': 'Jeddah, Saudi Arabia © 2026', '، جدة، المملكة العربية السعودية © 2026': ', Jeddah, Saudi Arabia © 2026',
    'استوديو': 'Studio', 'شقة': 'Apartment', 'فيلا': 'Villa', 'دور': 'Floor', 'ملحق': 'Annex', 'وحدة': 'Unit',
    'مفروشة': 'Furnished', 'غير مفروشة': 'Unfurnished', 'في الشهر': 'per month', 'ريال': 'SAR', 'جدة': 'Jeddah', 'إغلاق': 'Close',
    'السلامة': 'Al-Salamah', 'الروضة': 'Al-Rawdah', 'النعيم': 'Al-Naeem', 'الشاطئ': 'Al-Shati', 'الحمدانية': 'Al-Hamdaniyah', 'الزهراء': 'Al-Zahra', 'المحمدية': 'Al-Mohammadiyah', 'البساتين': 'Al-Basateen',
    'الماء': 'Water', 'الكهرباء': 'Electricity', 'الإنترنت': 'Internet', 'الصيانة الدورية': 'Routine maintenance', 'موقف خاص': 'Private parking', 'النظافة': 'Cleaning', 'الغاز': 'Gas', 'الصيانة': 'Maintenance',
    'شهر': '1 month', 'شهران': '2 months', 'سنة (12 شهرًا)': '1 year (12 months)', 'سنة (12 شهر)': '1 year (12 months)',
    'الاسم (اختياري)': 'Name (optional)', 'رقم الجوال': 'Mobile number', 'اسمك الكريم': 'Your name', '10 خانات تبدأ بـ05': '10 digits starting with 05', 'رقم صحيح': 'Valid number',
    'الهيئة العامة للعقار': 'Real Estate General Authority', 'شبكة إيجار': 'Ejar network',
    'استوديو مفروش أنيق، برج السلامة': 'Elegant furnished studio, Al-Salamah Tower', 'استوديو ببلكونة، برج السلامة': 'Studio with balcony, Al-Salamah Tower', 'شقة غرفتين مفروشة، برج السلامة': 'Furnished two-bedroom apartment, Al-Salamah Tower',
    '›': '‹', '‹': '›',

    /* الرئيسية */
    'شهري ستاي | سكن شهري في جدة، بدون عقد سنة': 'Shahri Stay | Monthly housing in Jeddah, no yearly contract',
    'منصة سعودية للإيجار الشهري في جدة. وحدات مفروشة وغير مفروشة بإعلانات عقارية مرخصة وأسعار شهرية واضحة.': 'A Saudi platform for monthly rentals in Jeddah. Furnished and unfurnished units with licensed real estate ads and clear monthly prices.',
    'متاح الآن في جدة': 'Now available in Jeddah', 'سكنك في جدة': 'Your home in Jeddah', 'شهري، وبس.': 'Monthly. That\'s it.',
    'وحدات مفروشة وغير مفروشة بإعلان مرخص وسعر شهري واضح. تسكن المدة اللي تناسبك، من شهر إلى سنة.': 'Furnished and unfurnished units with licensed ads and clear monthly prices. Stay as long as suits you, from one month to a year.',
    'الحي': 'District', 'كل أحياء جدة': 'All Jeddah districts', 'نوع الوحدة': 'Unit type', 'كل الأنواع': 'All types', 'ابحث': 'Search', 'تصفح كل الوحدات': 'Browse all units',
    'وحدات متاحة الآن': 'Available now', 'أسعار شهرية واضحة. اختر وحدة وأرسل طلبك، ونرد عليك خلال 24 ساعة.': 'Clear monthly prices. Pick a unit and send your request. We reply within 24 hours.',
    'حي السلامة، غرفة واحدة، 45 م²': 'Al-Salamah District, 1 bedroom, 45 m²', 'حي السلامة، غرفتان، 95 م²': 'Al-Salamah District, 2 bedrooms, 95 m²', 'حي السلامة، غرفة واحدة، 50 م²': 'Al-Salamah District, 1 bedroom, 50 m²',
    'يشمل الماء والصيانة وموقف خاص. لا يشمل الكهرباء.': 'Includes water, maintenance and private parking. Excludes electricity.', 'يشمل الماء والصيانة. لا يشمل الكهرباء.': 'Includes water and maintenance. Excludes electricity.',
    'اطلب استئجار عبر واتساب': 'Request via WhatsApp', 'كل الوحدات مع التصفية': 'All units with filters', 'التفاصيل وطلب الاستئجار': 'Details & rental request',
    'الإيجار بالطريقة التقليدية يعني': 'Renting the traditional way means', 'مع شهري ستاي': 'With Shahri Stay', 'عقد سنة كاملة': 'A full-year contract', 'دفعة مقدمة كبيرة': 'A large upfront payment', 'تأثيث من الصفر': 'Furnishing from scratch',
    'تدفع شهر بشهر، وتسكن وحدة جاهزة، بعقد موثق.': 'Pay month by month and live in a ready unit, with a documented contract.', 'كمّل نزول': 'Keep scrolling',
    'ادخل وشوف بنفسك': 'Step in and see for yourself', 'صور حقيقية من وحداتنا في جدة': 'Real photos from our units in Jeddah',
    'صالة بجلسة كاملة': 'Living room with full seating', 'غرفة نوم رئيسية': 'Master bedroom', 'جلسة وتلفزيون': 'Seating area and TV', 'مطبخ مجهز': 'Equipped kitchen', 'غرفة بسريرين': 'Twin bedroom', 'استوديو مفروش': 'Furnished studio', 'ركن طعام وكنبة': 'Dining corner and sofa',
    'وش نشيل عنك؟': 'What do we take off your plate?', 'كل اللي يتعبك في البحث عن سكن، رتبناه في مكان واحد.': 'Everything tiring about finding a home, organised in one place.',
    'وحدة جاهزة للسكن': 'A move-in ready unit', 'تختار الحي والمدة وترسل طلبك في دقيقة.': 'Choose the district and term, and send your request in a minute.',
    'إعلان مرخص': 'Licensed ads', 'ننشر الإعلان بعد التحقق من ترخيصه لدى الهيئة.': 'We publish an ad only after verifying its licence with the Authority.',
    'سعر واضح': 'Clear price', 'تعرف وش يشمل ووش ما يشمل قبل ما تطلب.': 'Know what is and isn\'t included before you request.',
    'عقد موثق': 'Documented contract', 'يوثق إلكترونيًا عبر منصة إيجار.': 'Documented electronically through Ejar.', 'بحث حسب الحي': 'Search by district', 'قريب من دوامك أو مدارس عيالك.': 'Close to your work or your children\'s schools.',
    'نشتغل بترخيص، ونوثق كل عقد': 'We operate under licence and document every contract', 'شهري ستاي تتبع وسيطًا عقاريًا مرخصًا، وعقدك يوثق عبر الشبكة الرسمية.': 'Shahri Stay belongs to a licensed real estate broker, and your contract is documented through the official network.',
    'الجهة المنظمة للقطاع والمصدرة لرخصتنا': 'The sector regulator and issuer of our licence', 'رخصة فال للوساطة والتسويق العقاري': 'FAL licence for real estate brokerage and marketing', 'عقدك يوثق إلكترونيًا عبرها': 'Your contract is documented electronically through it',
    'هل أنت؟': 'Are you?', 'أدور سكن': 'Looking for a home', 'عندي وحدة': 'I have a unit',
    'ما لقيت اللي يناسبك؟ اترك رقمك ونكلمك.': 'Didn\'t find what suits you? Leave your number and we\'ll call you.', 'أرسل طلبي': 'Send my request',
    'تختار المدة اللي تناسبك، من شهر إلى سنة': 'Choose the term that suits you, from one month to a year', 'تشوف السعر الشهري ووش يشمل قبل ما تطلب': 'See the monthly price and what it includes before you request', 'ترسل طلبك ونرد عليك خلال 24 ساعة': 'Send your request and we reply within 24 hours', 'عقدك يوثق إلكترونيًا عبر إيجار': 'Your contract is documented electronically through Ejar',
    'نتواصل معك بالوحدات المناسبة لطلبك.': 'We will contact you with units that match your request.', 'لحظات...': 'One moment...', 'ما وصل طلبك. تأكد من اتصالك واضغط الزر مرة ثانية.': 'Your request did not go through. Check your connection and press the button again.',
    'تنشئ حساب معلن كمالك أو كوسيط مرخص': 'Create an advertiser account as an owner or licensed broker', 'تضيف إعلانك برقم ترخيص الإعلان العقاري': 'Add your ad with its real estate ad licence number', 'نتحقق من الترخيص في موقع الهيئة ثم ننشره': 'We verify the licence on the Authority\'s website, then publish', 'تتابع إعلاناتك وطلباتها من بوابة المعلنين': 'Track your ads and their requests from the advertiser portal',
    'أعلن عن وحدتك بنفسك': 'List your unit yourself', 'أنشئ حساب معلن كمالك أو كوسيط مرخص، وأضف إعلانك برقم ترخيصه وصوره. نتحقق من الترخيص ثم ننشره.': 'Create an advertiser account as an owner or licensed broker, and add your ad with its licence number and photos. We verify the licence, then publish it.',
    'أنشئ حساب معلن': 'Create an advertiser account', 'عندي حساب، دخول المعلنين': 'I have an account, log in',
    'غرفة نوم مفروشة': 'Furnished bedroom', 'صالة مفروشة بجلسة كاملة': 'Furnished living room', 'شعار الهيئة العامة للعقار': 'Real Estate General Authority logo', 'شعار رخصة فال': 'FAL licence logo', 'شعار شبكة إيجار': 'Ejar network logo',

    /* صفحة الوحدات */
    'وحدات جدة المتاحة | شهري ستاي': 'Available units in Jeddah | Shahri Stay', 'وحدات جدة': 'Jeddah units', 'المتاحة الآن': 'available now',
    'إيجار سكني شهري من شهر إلى سنة. اختر وحدة، شوف بيانات ترخيص إعلانها، وأرسل طلب استئجارك في دقيقة.': 'Monthly residential rentals from one month to a year. Pick a unit, check its ad licence details, and send your rental request in a minute.',
    'الكل': 'All', 'كل الأحياء': 'All districts', 'غرف النوم': 'Bedrooms', 'كل الغرف': 'Any bedrooms', 'غرفة': '1 bedroom', 'غرفتان': '2 bedrooms', '3 غرف أو أكثر': '3+ bedrooms',
    'التأثيث': 'Furnishing', 'مفروشة وغير مفروشة': 'Furnished or unfurnished', 'أعلى سعر': 'Max price', 'أي سعر': 'Any price', 'الترتيب': 'Sort', 'الأحدث أولًا': 'Newest first', 'الأقل سعرًا': 'Lowest price', 'الأعلى سعرًا': 'Highest price',
    'وحدات متاحة': 'units available', 'وحدة متاحة': 'unit available', 'إلغاء التصفية': 'Clear filters', 'الصور قريبًا': 'Photos coming',
    'ما فيه وحدات تطابق بحثك حاليًا': 'No units match your search right now', 'غيّر خيارات التصفية أو شوف كل الوحدات.': 'Change the filters or view all units.',
    'ما فيه وحدات معروضة في هذه اللحظة': 'No units are listed at the moment', 'اترك رقمك ونكلمك أول ما تتوفر وحدة تناسبك، أو أضف إعلان وحدتك.': 'Leave your number and we\'ll call you when a suitable unit is available, or list your own unit.', 'اطلب سكن': 'Request housing',
    'طلب استئجار': 'Rental request', 'تاريخ السكن': 'Move-in date', 'المدة': 'Term', 'أرسل طلب الاستئجار': 'Send rental request',
    'نرد عليك خلال 24 ساعة، والعقد يوثق إلكترونيًا. بدون أي دفع الآن.': 'We reply within 24 hours and the contract is documented electronically. No payment now.',
    'وصلنا طلبك': 'We received your request', 'نتواصل معك خلال 24 ساعة لتنسيق المعاينة وتوثيق العقد.': 'We will contact you within 24 hours to arrange a viewing and document the contract.',
    'كلمنا واتساب الآن': 'Message us on WhatsApp', 'حمّل إيصال الطلب (PDF)': 'Download request receipt (PDF)', 'جارٍ الإرسال...': 'Sending...',
    'اضغط زر الواتساب لإرسال طلبك مباشرة، ونرد عليك خلال 24 ساعة.': 'Press the WhatsApp button to send your request directly. We reply within 24 hours.',

    /* صفحة الإعلان */
    'تفاصيل الوحدة | شهري ستاي': 'Unit details | Shahri Stay', 'كل الوحدات ›': '‹ All units', 'السعر والمدة': 'Price & term', 'وصف الوحدة': 'Description', 'فيديو الوحدة': 'Unit video', 'شاهد فيديو الوحدة ‹': 'Watch the unit video ›', 'موقع العقار': 'Property location', 'افتح الموقع في خرائط قوقل': 'Open in Google Maps', 'العقار': 'Property', 'وحدات من هذا النموذج': 'Units of this type', 'بيانات الإعلان والمعلن': 'Ad & advertiser details',
    'رقم ترخيص الإعلان العقاري': 'Real estate ad licence no.', 'انتهاء ترخيص الإعلان': 'Ad licence expiry', 'المعلن': 'Advertiser', 'شهري ستاي (مؤسسة لمعة الالماس التجارية)': 'Shahri Stay (Lamaat Alalmas Trading Est.)',
    'صفة المعلن': 'Advertiser capacity', 'مالك': 'Owner', 'وسيط عقاري مرخص': 'Licensed real estate broker', 'رقم رخصة فال': 'FAL licence no.', 'نوع العقار': 'Property type', 'الغرض': 'Purpose', 'إيجار شهري سكني': 'Monthly residential rental',
    'الموقع': 'Location', 'رقم الإعلان في المنصة': 'Platform ad no.', 'تاريخ النشر': 'Published on', 'تحقق من الترخيص في موقع الهيئة العامة للعقار ‹': 'Verify the licence on the Real Estate General Authority website ›',
    'بلّغ عن هذا الإعلان': 'Report this ad', 'اطلب استئجار': 'Request to rent', 'نرد عليك خلال 24 ساعة، والعقد يوثق إلكترونيًا عبر إيجار. بدون أي دفع الآن.': 'We reply within 24 hours and the contract is documented electronically through Ejar. No payment now.',
    'ما وصل طلبك. تأكد من اتصالك وحاول مرة ثانية.': 'Your request did not go through. Check your connection and try again.',
    'الإعلان غير محدد': 'No ad specified', 'هذا الإعلان غير متاح حاليًا': 'This ad is not available right now', 'قد يكون الإعلان موقوفًا أو تم تأجير الوحدة.': 'The ad may be paused or the unit may have been rented.', 'تعذر تحميل الإعلان': 'Could not load the ad', 'تأكد من اتصالك وحدّث الصفحة.': 'Check your connection and refresh the page.',
    'الصورة السابقة': 'Previous photo', 'الصورة التالية': 'Next photo',
    'بلاغ عن الإعلان': 'Report the ad', 'سبب البلاغ': 'Reason', 'التفاصيل': 'Details', 'جوالك (اختياري)': 'Your mobile (optional)', 'نتواصل معك عند الحاجة فقط.': 'We contact you only if needed.', 'أرسل البلاغ': 'Send report', 'اكتب ما لاحظته في الإعلان': 'Describe what you noticed in the ad',
    'الوحدة غير متاحة': 'Unit not available', 'السعر غير صحيح': 'Incorrect price', 'الصور لا تطابق الوحدة': 'Photos do not match the unit', 'الموقع غير صحيح': 'Incorrect location', 'معلومات مضللة': 'Misleading information', 'إعلان مكرر': 'Duplicate ad', 'مشكلة مع المعلن': 'Issue with the advertiser', 'سبب آخر': 'Other reason',
    'وصل بلاغك، نراجعه خلال 3 أيام عمل': 'Report received. We review it within 3 business days', 'تعذر الإرسال، حاول مرة ثانية': 'Could not send. Please try again', 'رقم الجوال غير صحيح': 'Invalid mobile number',

    /* بوابة المعلنين */
    'بوابة المعلنين | شهري ستاي': 'Advertiser portal | Shahri Stay', 'حسابي': 'My account', 'أعلن عن وحدتك': 'List your unit', 'للإيجار الشهري في جدة': 'for monthly rent in Jeddah',
    'شهري ستاي منصة للإيجار السكني الشهري من شهر إلى 12 شهرًا. كل إعلان ينشر بعد التحقق من ترخيصه.': 'Shahri Stay is a platform for monthly residential rentals from 1 to 12 months. Every ad is published after its licence is verified.',
    'كمالك للوحدة أو كوسيط عقاري مرخص برخصة فال.': 'As the unit owner or as a broker holding a FAL licence.', 'أضف إعلانك برقم ترخيصه': 'Add your ad with its licence number',
    'بيانات الوحدة والسعر والصور، مع رقم ترخيص الإعلان العقاري الصادر من الهيئة العامة للعقار.': 'Unit details, price and photos, with the real estate ad licence number issued by the Real Estate General Authority.',
    'نراجع ونتحقق': 'We review and verify', 'نتحقق من ترخيص الإعلان في موقع الهيئة قبل النشر.': 'We verify the ad licence on the Authority\'s website before publishing.', 'إعلانك ينشر وتوصلك الطلبات': 'Your ad goes live and requests come in', 'الطلبات تسجل في المنصة، والعقد يوثق عبر شبكة إيجار.': 'Requests are recorded on the platform and the contract is documented through Ejar.',
    'دخول': 'Log in', 'حساب معلن جديد': 'New advertiser account', 'كلمة المرور': 'Password', 'نسيت كلمة المرور؟': 'Forgot your password?', 'راسلنا واتساب': 'Message us on WhatsApp',
    'اكتب رقم جوال صحيح يبدأ بـ05': 'Enter a valid mobile number starting with 05', 'تعذر الدخول': 'Could not log in', 'تعذر الاتصال، حاول مرة ثانية': 'Connection failed. Please try again',
    'صفتك': 'You are', 'أعلن عن وحدتي': 'Listing my own unit', 'وسيط عقاري': 'Real estate broker', 'مرخص برخصة فال': 'FAL licensed',
    'الاسم الكامل': 'Full name', 'كما في الهوية أو السجل التجاري.': 'As on your ID or commercial registration.', 'تدخل به لحسابك، ونتواصل معك عليه.': 'You log in with it and we contact you on it.',
    'رقم رخصة فال للوساطة والتسويق العقاري': 'FAL brokerage and marketing licence no.', 'الرخصة الصادرة لك من الهيئة العامة للعقار. تظهر في إعلاناتك.': 'The licence issued to you by the Real Estate General Authority. It appears on your ads.',
    'البريد الإلكتروني': 'Email', 'نرسل عليه إشعارات حسابك وإعلاناتك.': 'We send your account and ad notifications to it.', '10 أحرف على الأقل.': 'At least 10 characters.',
    'أوافق على': 'I agree to the', 'و': 'and the\u00a0', '، وأقر بصحة بياناتي وبأن إعلاناتي مرخصة من الهيئة العامة للعقار.': ', and I confirm that my details are correct and my ads are licensed by the Real Estate General Authority.',
    'إنشاء الحساب': 'Create account', 'اكتب اسمك الكامل': 'Enter your full name', 'اكتب بريدك الإلكتروني': 'Enter your email', 'البريد الإلكتروني غير صحيح': 'Invalid email address', 'اكتب رقم رخصة فال (أرقام فقط)': 'Enter your FAL licence number (digits only)', 'كلمة المرور 10 أحرف على الأقل': 'Password must be at least 10 characters',
    'الموافقة على الشروط وسياسة الخصوصية مطلوبة': 'You must accept the terms and privacy policy', 'تعذر إنشاء الحساب': 'Could not create the account', 'تم إنشاء حسابك': 'Your account has been created', 'تعذر تحميل إعلاناتك': 'Could not load your ads',
    'مسودة': 'Draft', 'قيد المراجعة': 'In review', 'منشور': 'Published', 'موقوف': 'Paused', 'يحتاج تعديل': 'Needs changes', 'مؤجرة': 'Rented',
    '+ إعلان جديد': '+ New ad', 'حسابك قيد المراجعة. جهّز إعلاناتك وأرسلها الآن، وتنشر بعد اعتماد حسابك والتحقق من ترخيص كل إعلان.': 'Your account is under review. Prepare and submit your ads now. They go live once your account is approved and each ad licence is verified.',
    'منشورة': 'Published', 'مسودات': 'Drafts', 'طلبات استئجار': 'Rental requests', 'إعلاناتي': 'My ads', 'ما عندك إعلانات بعد': 'You have no ads yet', 'أضف أول إعلان لوحدتك، ويأخذ منك دقائق.': 'Add your first ad. It takes a few minutes.', 'أضف إعلانك الأول': 'Add your first ad',
    'بدون صور': 'No photos', 'أكمل الإعلان': 'Complete the ad', 'تعديل': 'Edit', 'حذف': 'Delete', 'أرسل للمراجعة': 'Submit for review', 'حذف الإعلان': 'Delete ad', 'يحذف الإعلان وصوره نهائيًا.': 'The ad and its photos will be permanently deleted.', 'رجوع': 'Back',
    'سحب من المراجعة': 'Withdraw from review', 'رجع الإعلان مسودة': 'The ad is a draft again', 'عرض الإعلان': 'View ad', 'إيقاف العرض': 'Pause', 'تم إيقاف عرض الإعلان': 'The ad has been paused', 'إعادة العرض': 'Resume', 'رجع الإعلان للعرض': 'The ad is live again',
    'وصلنا إعلانك، نراجعه وننشره بعد التحقق من الترخيص': 'Ad received. We review it and publish after verifying the licence', 'تم حذف الإعلان': 'Ad deleted', 'تعذر التنفيذ، حاول مرة ثانية': 'Something went wrong. Please try again',
    'الأساسيات': 'Basics', 'الترخيص': 'Licence', 'الصور والإرسال': 'Photos & submit', 'تعديل الإعلان': 'Edit ad', 'إعلان جديد': 'New ad', 'يحفظ تلقائيًا كمسودة مع كل خطوة': 'Saved automatically as a draft at each step',
    'تغيرت بيانات الترخيص: الإعلان رجع للمراجعة': 'Licence details changed: the ad is back in review', 'تعذر الحفظ': 'Could not save', 'حفظ ومتابعة': 'Save & continue', 'السابق': 'Back',
    'بيانات الوحدة الأساسية': 'Basic unit details', 'هذه البيانات تظهر في بطاقة الإعلان.': 'These details appear on the ad card.', 'مثال: شقة غرفتين مفروشة قريبة من الكورنيش': 'e.g. Furnished two-bedroom apartment near the Corniche', 'اكتب اسم الحي': 'Type the district name',
    'بدون (استوديو)': 'None (studio)', '6 أو أكثر': '6 or more', '5 أو أكثر': '5 or more', 'الحي (جدة)': 'District (Jeddah)', 'السعر الشهري (ريال)': 'Monthly price (SAR)', 'المساحة (م²)': 'Area (m²)', 'دورات المياه': 'Bathrooms',
    'عنوان الإعلان': 'Ad title', 'اكتب نوع الوحدة وأهم ميزة وموقعها.': 'Mention the unit type, its main feature and location.',
    'اكتب عنوانًا واضحًا للإعلان (8 أحرف على الأقل)': 'Write a clear ad title (at least 8 characters)', 'اكتب السعر الشهري بالريال': 'Enter the monthly price in SAR', 'اكتب مساحة الوحدة بالمتر المربع': 'Enter the unit area in square metres',
    'تفاصيل السعر والمدة': 'Price & term details', 'وضّح للمستأجر وش يشمل السعر قبل ما يطلب.': 'Tell the tenant what the price includes before they request.', 'السعر يشمل': 'Price includes', 'السعر لا يشمل': 'Price excludes',
    'اكتب وصفًا صادقًا للوحدة: التجهيزات، الدور، القرب من الخدمات، وأي شروط للسكن.': 'Write an honest description: fittings, floor, nearby services and any housing conditions.',
    'أقل مدة إيجار': 'Minimum term', 'أقصى مدة إيجار': 'Maximum term', 'متاحة من تاريخ (اختياري)': 'Available from (optional)', 'الوصف لازم يطابق واقع الوحدة وبيانات ترخيص الإعلان.': 'The description must match the actual unit and the ad licence details.',
    'أقل مدة لازم تكون أصغر من أو تساوي أقصى مدة': 'The minimum term must not exceed the maximum term',
    'ترخيص الإعلان العقاري': 'Real estate ad licence', 'نظام الوساطة العقارية يشترط ترخيصًا لكل إعلان عقاري.': 'The Real Estate Brokerage Law requires a licence for every real estate ad.', 'من وين أجيب رقم الترخيص؟': 'Where do I get the licence number?',
    'تصدره من منصة الهيئة العامة للعقار، ويظهر في شهادة ترخيص الإعلان مع رمز QR. نتحقق منه في موقع الهيئة قبل نشر إعلانك، ويظهر للزوار مع رابط التحقق.': 'You issue it on the Real Estate General Authority platform. It appears on the ad licence certificate with a QR code. We verify it on the Authority\'s website before publishing, and visitors see it with a verification link.',
    'رقم الترخيص كما في الشهادة': 'Licence number as on the certificate', 'اقرأ الرابط من رمز QR في شهادة الترخيص': 'Read the link from the QR code on the licence certificate', 'رقم ترخيص الإعلان': 'Ad licence number', 'تاريخ انتهاء الترخيص': 'Licence expiry date',
    'رابط الترخيص من الهيئة (اختياري)': 'Licence link from the Authority (optional)', 'الصورة تُقرأ داخل جهازك ولا تُرفع. الرابط يختصر على الزائر خطوة البحث.': 'The image is read on your device and is not uploaded. The link saves visitors a search step.',
    'جاري قراءة الرمز': 'Reading the code', 'الرمز لا يحتوي رابطًا من موقع الهيئة العامة للعقار': 'The code does not contain a link from the Authority\'s website', 'تمت قراءة رابط الترخيص': 'Licence link read', 'ما قدرنا نقرأ الرمز، جرّب صورة أوضح أو اترك الرابط فارغًا': 'Could not read the code. Try a clearer image or leave the link empty',
    'رقم ترخيص الإعلان غير صحيح': 'Invalid ad licence number', 'ترخيص الإعلان منتهٍ، جدده من منصة الهيئة': 'The ad licence has expired. Renew it on the Authority platform', 'رابط الترخيص لازم يكون من موقع الهيئة العامة للعقار (rega.gov.sa)': 'The licence link must be from the Authority\'s website (rega.gov.sa)',
    'صور الوحدة': 'Unit photos', 'الغلاف': 'Cover', 'اجعلها الغلاف': 'Make cover', '+ أضف صورًا': '+ Add photos', 'جاري رفع الصورة': 'Uploading photo', 'تم حفظ الصور': 'Photos saved', 'تعذر رفع الصورة': 'Could not upload the photo', 'تعذر قراءة الصورة': 'Could not read the image',
    'مساحة الوحدة': 'Unit area', 'صورة واحدة على الأقل': 'At least one photo', 'المساحة': 'Area', 'حفظ وإغلاق': 'Save & close', 'تم حفظ الإعلان': 'Ad saved',
    'بعد الإرسال نتحقق من ترخيص الإعلان في موقع الهيئة العامة للعقار، ثم ينشر إعلانك. لو فيه ملاحظة تظهر لك هنا.': 'After you submit, we verify the ad licence on the Authority\'s website, then your ad is published. Any note will appear here.',
    'حساب معتمد': 'Approved account', 'حفظ': 'Save', 'الاسم': 'Name', 'لتعديل الرخصة تواصل مع إدارة المنصة.': 'To change the licence, contact the platform team.', 'كلمة المرور الحالية': 'Current password', 'اتركها فارغة إذا لا تريد تغيير كلمة المرور.': 'Leave empty if you do not want to change your password.',
    'كلمة المرور الجديدة': 'New password', 'تم تغيير كلمة المرور': 'Password changed', 'تم الحفظ': 'Saved', 'تسجيل الخروج': 'Log out',

    'اختر التاريخ': 'Select a date',
    /* الخريطة والأحياء */
    'قائمة': 'List', 'خريطة': 'Map', 'طريقة العرض': 'View', 'موقع الحي': 'District location', 'تصفح على الخريطة': 'Browse on the map', 'تعذر تحميل الخريطة': 'Could not load the map', 'جرّب عرض القائمة.': 'Try the list view.',
    'اختر الحي من القائمة': 'Choose the district from the list', 'ابحث باسم الحي واختره': 'Search by district name and select it', 'اختر من قائمة أحياء جدة.': 'Choose from the list of Jeddah districts.',
    'وحدة في حي غير محدد على الخريطة، تجدها في عرض القائمة.': 'unit is in a district not shown on the map. Find it in the list view.', 'وحدات في أحياء غير محددة على الخريطة، تجدها في عرض القائمة.': 'units are in districts not shown on the map. Find them in the list view.',

    /* التحقق من الحقول */
    '10 أرقام تبدأ بـ05': '10 digits starting with 05', 'رقم الجوال يبدأ بـ05': 'Mobile number must start with 05', 'اكتب رقم الجوال': 'Enter your mobile number', 'اكتب رقم رخصة فال': 'Enter your FAL licence number',
    'الاسم بدون أرقام': 'The name cannot contain digits', 'اكتب الاسم الأول واسم العائلة': 'Enter your first and family name', 'البريد يكتب بأحرف إنجليزية': 'Email must use Latin letters', 'البريد بدون مسافات': 'Email cannot contain spaces',
    'البريد ينقصه @، مثال: name@example.com': 'The email is missing @, e.g. name@example.com', 'صيغة البريد غير صحيحة، مثال: name@example.com': 'Invalid email format, e.g. name@example.com',
    'اكتب كلمة المرور': 'Enter your password', 'هذا الحقل مطلوب': 'This field is required', 'هل تقصد': 'Did you mean', '؟': '?', 'إظهار': 'Show', 'إخفاء': 'Hide',
    '10 أرقام تبدأ بـ05. تدخل به لحسابك.': '10 digits starting with 05. You log in with it.', '10 أرقام كما في الرخصة. تظهر في إعلاناتك.': '10 digits as on the licence. It appears on your ads.', 'جاري إنشاء الحساب': 'Creating account',
    'اكتب كلمة المرور الحالية لتغييرها': 'Enter your current password to change it', 'رقم رخصة فال 10 أرقام': 'FAL licence number must be 10 digits', 'رقم الجوال 10 أرقام تبدأ بـ05': 'Mobile number must be 10 digits starting with 05',

    /* رسائل الخادم */
    'الخدمة غير متاحة مؤقتاً': 'Service temporarily unavailable', 'الإعلان غير متاح': 'Ad not available', 'محاولات كثيرة، حاول بعد قليل': 'Too many attempts. Try again shortly', 'محاولات كثيرة، حاول بعد ربع ساعة': 'Too many attempts. Try again in 15 minutes',
    'الوحدة غير محددة': 'No unit specified', 'المدة من شهر إلى 12 شهر': 'The term must be 1 to 12 months', 'غير موجود': 'Not found', 'طلب غير صالح': 'Invalid request', 'خطأ في الخادم': 'Server error',
    'اختر صفتك: مالك أو وسيط عقاري': 'Choose your capacity: owner or broker', 'اكتب رقم رخصة فال للوساطة والتسويق (أرقام فقط)': 'Enter your FAL licence number (digits only)', 'الموافقة على الشروط والأحكام وسياسة الخصوصية مطلوبة': 'You must accept the terms and privacy policy',
    'هذا الجوال مسجل من قبل، سجّل الدخول': 'This mobile is already registered. Please log in', 'رقم الجوال أو كلمة المرور غير صحيحة': 'Incorrect mobile number or password', 'كلمة المرور الحالية غير صحيحة': 'Current password is incorrect', 'كلمة المرور الجديدة 10 أحرف على الأقل': 'New password must be at least 10 characters',
    'اختر نوع الوحدة': 'Choose the unit type', 'اختر الحي': 'Choose the district', 'تاريخ انتهاء الترخيص غير صحيح': 'Invalid licence expiry date', 'تاريخ الإتاحة غير صحيح': 'Invalid availability date',
    'حسابك موقوف، تواصل مع إدارة المنصة': 'Your account is suspended. Contact the platform team', 'وصلت الحد الأعلى لعدد الإعلانات': 'You have reached the maximum number of ads', 'الإعلان غير موجود': 'Ad not found', 'الوحدة مؤجرة حاليًا، التعديل متاح بعد انتهاء العقد': 'The unit is currently rented. Editing is available after the contract ends',
    'الصورة غير صالحة': 'Invalid image', 'حجم الصورة كبير': 'Image is too large', 'الصورة غير موجودة': 'Photo not found', 'الإعلان مرسل من قبل': 'The ad has already been submitted',
    'أدخل رقم ترخيص الإعلان العقاري الصادر من الهيئة العامة للعقار': 'Enter the ad licence number issued by the Real Estate General Authority', 'أدخل تاريخ انتهاء ترخيص الإعلان': 'Enter the ad licence expiry date', 'ترخيص الإعلان منتهٍ، جدده قبل الإرسال': 'The ad licence has expired. Renew it before submitting',
    'أدخل مساحة الوحدة': 'Enter the unit area', 'أضف صورة واحدة على الأقل للوحدة': 'Add at least one photo of the unit', 'الإعلان غير معروض حاليًا': 'The ad is not live at the moment', 'حسابك غير معتمد بعد': 'Your account is not approved yet',
    'تعذر إعادة العرض: تأكد من سريان ترخيص الإعلان': 'Could not resume: make sure the ad licence is valid', 'الإعلان ليس قيد المراجعة': 'The ad is not in review', 'الإعلان عليه طلبات مسجلة، أوقف عرضه بدل حذفه': 'The ad has recorded requests. Pause it instead of deleting it', 'أوقف عرض الإعلان أولًا ثم احذفه': 'Pause the ad first, then delete it',
    'سجّل الدخول أولًا': 'Please log in first', 'اختر سبب البلاغ': 'Choose a reason', 'الإعلان غير محدد ': 'No ad specified',

    /* الشكاوى والصفحات النظامية */
    'الشكاوى | شهري ستاي': 'Complaints | Shahri Stay', 'نسمعك ونعالجها بمدد واضحة': 'We listen and resolve within clear timelines', 'كيف نعالج شكواك': 'How we handle your complaint',
    'ترسل الشكوى من النموذج أدناه وتحصل فورًا على رقم مرجعي.': 'Submit the complaint using the form below and get a reference number instantly.', 'نتواصل معك ونرد على الشكوى خلال 3 أيام عمل.': 'We contact you and respond within 3 business days.',
    'نسعى إلى حلها خلال 7 أيام عمل، ونبلغك بالنتيجة.': 'We aim to resolve it within 7 business days and inform you of the outcome.', 'إذا لم تقتنع بالمعالجة، يحق لك رفعها إلى الجهة المختصة.': 'If you are not satisfied, you may escalate it to the competent authority.',
    'أرسل شكوى أو بلاغًا': 'Submit a complaint or report', 'نوع الشكوى': 'Complaint type', 'اختر النوع': 'Choose a type', 'وحدة أو إعلان (سعر، صور، توفر)': 'Unit or ad (price, photos, availability)', 'الخدمة أو التعامل': 'Service or conduct', 'عقد أو دفعات': 'Contract or payments',
    'الخصوصية والبيانات': 'Privacy and data', 'حقوق ملكية فكرية': 'Intellectual property rights', 'أخرى': 'Other', 'رقم الطلب إن وجد': 'Request number, if any', 'تفاصيل الشكوى': 'Complaint details', 'إرسال الشكوى': 'Submit complaint',
    'نستخدم بياناتك لمعالجة الشكوى فقط، وفق': 'We use your data only to handle the complaint, under the', 'وصلتنا شكواك': 'We received your complaint', 'رقمها المرجعي:': 'Reference number:', 'احتفظ بالرقم لمتابعتها. نرد عليك خلال 3 أيام عمل على رقم جوالك.': 'Keep the number to follow up. We reply within 3 business days on your mobile.',
    'اختر نوع الشكوى': 'Choose the complaint type', 'رقم الجوال 10 خانات تبدأ بـ05': 'Mobile number must be 10 digits starting with 05', 'اكتب تفاصيل الشكوى': 'Write the complaint details', 'جاري الإرسال': 'Sending', 'تعذر الاتصال. تقدر تتواصل معنا على الجوال 0504627929': 'Connection failed. You can reach us on 0504627929',
    'الشروط والأحكام | شهري ستاي': 'Terms & conditions | Shahri Stay', 'سياسة الخصوصية | شهري ستاي': 'Privacy policy | Shahri Stay', 'سياسة حقوق الملكية الفكرية | شهري ستاي': 'Intellectual property policy | Shahri Stay', 'سياسة حقوق الملكية الفكرية': 'Intellectual property policy'
  };

  var MONTHS = { 'يناير': 'January', 'فبراير': 'February', 'مارس': 'March', 'أبريل': 'April', 'مايو': 'May', 'يونيو': 'June', 'يوليو': 'July', 'أغسطس': 'August', 'سبتمبر': 'September', 'أكتوبر': 'October', 'نوفمبر': 'November', 'ديسمبر': 'December' };
  var MN = Object.keys(MONTHS).join('|'), DATE = '(\\d{1,2}) (' + MN + ') (\\d{4})';
  var s1 = function (n, one, many) { return n + ' ' + (+n === 1 ? one : many); };
  var x = function (v) { return tr(v) || v; };
  var P = [
    [new RegExp('^' + DATE + '$'), function (m) { return m[1] + ' ' + MONTHS[m[2]] + ' ' + m[3]; }],
    [new RegExp('^آخر تحديث: ' + DATE + '$'), function (m) { return 'Last updated: ' + m[1] + ' ' + MONTHS[m[2]] + ' ' + m[3]; }],
    [/^(.+) \| شهري ستاي$/, function (m) { return x(m[1]) + ' | Shahri Stay'; }],
    [/^([\d,]+) ريال$/, function (m) { return 'SAR ' + m[1]; }],
    [/^حتى ([\d,]+) ريال$/, function (m) { return 'Up to SAR ' + m[1]; }],
    [/^(\d+) أشهر$/, function (m) { return m[1] + ' months'; }],
    [/^(\d+) شهرًا$/, function (m) { return m[1] + ' months'; }],
    [/^(\d+) من (\d+)$/, function (m) { return m[1] + ' of ' + m[2]; }],
    [/^(\d+) م²$/, function (m) { return m[1] + ' m²'; }],
    [/^(\d+) (?:غرفة نوم|غرف نوم)$/, function (m) { return s1(m[1], 'bedroom', 'bedrooms'); }],
    [/^(\d+) (?:دورة مياه|دورات مياه)$/, function (m) { return s1(m[1], 'bathroom', 'bathrooms'); }],
    [/^(\d+) غرفة$/, function (m) { return s1(m[1], 'bedroom', 'bedrooms'); }],
    [/^(\d+) طلب استئجار$/, function (m) { return s1(m[1], 'rental request', 'rental requests'); }],
    [/^صورة (\d+)$/, function (m) { return 'Photo ' + m[1]; }],
    [/^حي (.+)، جدة$/, function (m) { return x(m[1]) + ' District, Jeddah'; }],
    [/^حي ([^،]+)$/, function (m) { return x(m[1]) + ' District'; }],
    [/^يشمل: (.+)$/, function (m) { return 'Includes: ' + x(m[1]); }],
    [/^لا يشمل: (.+)$/, function (m) { return 'Excludes: ' + x(m[1]); }],
    [/^ترخيص الإعلان ([0-9A-Za-z\-\/]+)$/, function (m) { return 'Ad licence ' + m[1]; }],
    [/^المعلن: (.+?)، رخصة فال (\d+)$/, function (m) { return 'Advertiser: ' + x(m[1]) + ', FAL licence ' + m[2]; }],
    [/^المعلن: (.+)$/, function (m) { return 'Advertiser: ' + x(m[1]); }],
    [/^مدة الإيجار من (.+?) إلى (.+?)(?:، متاحة من (.+?))?\. العقد يوثق عبر شبكة إيجار\.$/, function (m) { return 'Rental term from ' + x(m[1]) + ' to ' + x(m[2]) + (m[3] ? ', available from ' + x(m[3]) : '') + '. The contract is documented through the Ejar network.'; }],
    [/^أهلًا (.+)$/, function (m) { return 'Hello ' + m[1]; }],
    [/^وسيط عقاري، رخصة فال ?(\d*)$/, function (m) { return 'Real estate broker, FAL licence ' + m[1]; }],
    [/^ملاحظة المراجعة: (.+)$/, function (m) { return 'Review note: ' + m[1]; }],
    [/^ناقص: (.+)$/, function (m) { return 'Missing: ' + x(m[1]); }],
    [/^(.+) ناقص$/, function (m) { return x(m[1]) + ' is missing'; }],
    [/^أرسل للمراجعة (.+)\. نتحقق من الترخيص وننشره\.$/, function (m) { return 'Submitted for review on ' + x(m[1]) + '. We verify the licence, then publish it.'; }],
    [/^ترخيص الإعلان ساري حتى (.+)$/, function (m) { return 'Ad licence valid until ' + x(m[1]); }],
    [/^(\d)\. (.+)$/, function (m) { return m[1] + '. ' + x(m[2]); }],
    [/^صور حقيقية وحديثة للوحدة نفسها، حتى (\d+) صور\. أول صورة هي الغلاف\.$/, function (m) { return 'Real, recent photos of the unit itself, up to ' + m[1] + '. The first photo is the cover.'; }],
    [/^جاري رفع (\d+) صور$/, function (m) { return 'Uploading ' + m[1] + ' photos'; }],
    [/^الحد الأعلى (\d+) صور لكل إعلان$/, function (m) { return 'Maximum ' + m[1] + ' photos per ad'; }],
    [/^رقم الجوال 10 أرقام، كتبت (\d+)$/, function (m) { return 'Mobile number must be 10 digits. You entered ' + m[1]; }],
    [/^رقم رخصة فال 10 أرقام، كتبت (\d+)$/, function (m) { return 'FAL licence number must be 10 digits. You entered ' + m[1]; }],
    [/^كلمة المرور 10 أحرف على الأقل، كتبت (\d+)$/, function (m) { return 'Password must be at least 10 characters. You entered ' + m[1]; }],
    [/^باقي (\d+) من 10 أرقام$/, function (m) { return m[1] + ' of 10 digits left'; }],
    [/^باقي (\d+) من 10 أحرف$/, function (m) { return m[1] + ' more characters needed'; }],
    [/^(\d+) (وحدة في حي غير محدد على الخريطة، تجدها في عرض القائمة\.|وحدات في أحياء غير محددة على الخريطة، تجدها في عرض القائمة\.)$/, function (m) { return m[1] + ' ' + D[m[2]]; }],
    [/^حسابك موقوف(?:: (.+))?\. تواصل معنا لمعالجة السبب\.$/, function (m) { return 'Your account is suspended' + (m[1] ? ': ' + m[1] : '') + '. Contact us to resolve it.'; }]
  ];
  var AR = /[؀-ۿ]/;
  function tr(s) {
    if (D.hasOwnProperty(s)) return D[s];
    for (var i = 0; i < P.length; i++) { var m = P[i][0].exec(s); if (m) return P[i][1](m); }
    /* قائمة مفصولة بفواصل: تترجم إذا تُرجم كل جزء عربي فيها */
    if (s.indexOf('، ') > 0) {
      var parts = s.split('، '), out = [];
      for (var j = 0; j < parts.length; j++) { var p = parts[j], t = AR.test(p) ? tr(p) : p; if (t == null) return null; out.push(t); }
      return out.join(', ');
    }
    return null;
  }
  function skip(el) { return !el || el.closest('[data-noi18n],script,style,.doc[lang=ar],textarea'); }
  var done = new WeakMap();
  function text(node) {
    var v = node.nodeValue; if (!v || !(AR.test(v) || /[‹›]/.test(v))) return;
    if (done.get(node) === v) return;
    if (skip(node.parentElement)) return;
    var k = v.replace(/ /g, ' ').replace(/\s+/g, ' ').trim(); if (!k) return;
    var t = tr(k); if (t == null || t === k) return;
    var out = v.replace(/^(\s*)[\s\S]*?(\s*)$/, function (m, a, b) { return a + t + b; });
    done.set(node, out); node.nodeValue = out;
  }
  var ATTRS = ['placeholder', 'aria-label', 'alt', 'title'];
  function attrs(el) {
    if (!el || el.closest('[data-noi18n],script,style,.doc[lang=ar]')) return;
    for (var i = 0; i < ATTRS.length; i++) { var v = el.getAttribute(ATTRS[i]); if (v && AR.test(v)) { var t = tr(v.replace(/\s+/g, ' ').trim()); if (t != null) el.setAttribute(ATTRS[i], t); } }
  }
  function walk(n) {
    if (n.nodeType === 3) return text(n);
    if (n.nodeType !== 1) return;
    attrs(n);
    var w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null), c;
    while ((c = w.nextNode())) c.nodeType === 3 ? text(c) : attrs(c);
  }
  function head() {
    var t = tr(document.title.replace(/\s+/g, ' ').trim()); if (t != null && t !== document.title) document.title = t;
    var d = document.querySelector('meta[name=description]'); if (d) { var v = tr(d.content.trim()); if (v != null) d.content = v; }
  }
  function start() {
    document.querySelectorAll('.doc[lang=en]').forEach(function (e) { e.hidden = false; });
    walk(document.body); head(); addToggle(); root.classList.remove('i18n-wait');
    /* أسماء أحياء جدة بالإنجليزية من ملف الخريطة */
    fetch('/data/jeddah-districts.json').then(function (r) { return r.json(); }).then(function (j) {
      j.districts.forEach(function (d) { if (d.k === 'res' && !D.hasOwnProperty(d.ar)) D[d.ar] = d.en; }); walk(document.body);
    }).catch(function () {});
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === 'characterData') text(m.target);
        else if (m.type === 'attributes') attrs(m.target);
        else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    var title = document.querySelector('title'); if (title) new MutationObserver(head).observe(title, { childList: true, characterData: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  setTimeout(function () { root.classList.remove('i18n-wait'); }, 2500);
})();
