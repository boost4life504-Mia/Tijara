// ===== إعدادات الربط (مفتاح عام، آمن للنشر) =====
const SUPABASE_URL = "https://douwhdxdoqktxdocbzua.supabase.co";
const SUPABASE_KEY = "sb_publishable_VY2Fxj8-qKfEuMex_AWgWA_Mvy7jI78";
// =================================================
const SLOT = (new URLSearchParams(location.search).get("s") || "").replace(/\D/g, "").slice(0, 2);
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: Object.assign({ lock: (name, timeout, fn) => fn(), storage: window.sessionStorage }, SLOT ? { storageKey: "sb-tijara-slot" + SLOT } : {}) });
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const money = n => Math.round(Number(n)).toLocaleString("en-US") + " ₪";
const RI = v => Math.round(Number(v) || 0);
const ICON = {"إلكترونيات":"🔌","منزل":"🏠","ملابس":"👕","عناية":"🧴"};
const mp = x => Number(x.merchant_price != null ? x.merchant_price : x.wholesale_price);
const mRatio = x => mp(x) / Number(x.wholesale_price);
const supTotal = (x, q) => x.offer_qty && q >= x.offer_qty ? Math.floor(q / x.offer_qty) * Number(x.offer_price) + (q % x.offer_qty) * Number(x.wholesale_price) : q * Number(x.wholesale_price);
const whTotal = (x, q) => supTotal(x, q) + q * (mp(x) - Number(x.wholesale_price));
const whUnit = (x, q) => whTotal(x, q) / q;
const ic = i => Number(i.merchant_price != null ? i.merchant_price : i.wholesale_price);
const offerTxt = (x, m) => x.offer_qty ? "عرض: " + x.offer_qty + " قطع بـ " + money(Math.round((Number(x.offer_price) + (m ? x.offer_qty * (mp(x) - Number(x.wholesale_price)) : 0)) * 100) / 100) + " جملة" : "";
const MAXIMG = 6, NEED5 = m => /product_images|description|offer_/.test(m || "") ? " — نفّذ ملفات SQL الأخيرة (phase5 وphase8) بـSupabase أولاً." : "";
const imgUrl = p => sb.storage.from("products").getPublicUrl(p).data.publicUrl;
const imgs = x => (x.product_images || []).slice().sort((a, b) => a.sort - b.sort || a.id - b.id);
const thumb = (x, cat) => { const m = imgs(x); return m.length ? '<img src="' + esc(imgUrl(m[0].path)) + '" alt="' + esc(x.name) + '" loading="lazy" onerror="this.style.visibility=\'hidden\'">' : (ICON[cat] || "📦"); };
function decodeImg(file){
  return new Promise((res, rej) => {
    const im = new Image(), u = URL.createObjectURL(file);
    im.onload = () => { URL.revokeObjectURL(u); res(im); };
    im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("decode")); };
    im.src = u;
  });
}
async function shrink(file){
  const orig = { blob: file, ext: ((file.name || "").split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin", type: file.type || "application/octet-stream" };
  try {
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch(_) { src = await decodeImg(file); }
    const w = src.width, h = src.height; if(!w || !h) return orig;
    const k = Math.min(1, 1200 / Math.max(w, h)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.82));
    return blob ? { blob, ext: "jpg", type: "image/jpeg" } : orig;
  } catch(_) { return orig; }
}
async function uploadImgs(pid, files, base){
  const bad = []; let n = 0;
  for(const f of files){
    try {
      const o = await shrink(f), path = ME.id + "/" + pid + "/" + Date.now() + "_" + n + "." + o.ext;
      const up = await sb.storage.from("products").upload(path, o.blob, { contentType: o.type }); if(up.error) throw up.error;
      const r = await sb.from("product_images").insert({ product_id: pid, path, sort: base + n }); if(r.error) throw r.error;
    } catch(e){ bad.push((f.name || "ملف") + ": " + (e.message || e)); }
    n++;
  }
  return bad;
}
const TIER = { new: "جديد", bronze: "برونزي", silver: "فضي", gold: "ذهبي", diamond: "ألماسي", elite: "النخبة" };
const TORD = ["new", "bronze", "silver", "gold", "diamond", "elite"];
let PROG = null;
const THD = { bronze: 50, silver: 200, gold: 1000, diamond: 3000, elite: 5000 };
const th = () => { const o = {}; Object.keys(THD).forEach(k => { o[k] = Number(PROG && PROG.th && PROG.th["tier_" + k] != null ? PROG.th["tier_" + k] : THD[k]); }); return o; };
async function loadProgress(){ const { data, error } = await sb.rpc("my_progress"); PROG = error ? null : data; if(PROG && ME) ME.tier = PROG.tier; }
let ME = null, SUB = null, TAB = "login", ROLE = "merchant", CAT = "الكل", PRODUCTS = [], CATS = [], NOTE = "";

// ===== المناطق والقرى =====
const normAr = t => String(t == null ? "" : t).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/ء/g, "").replace(/چ|گ/g, "ج").replace(/ڤ/g, "ف").replace(/پ/g, "ب").replace(/ڨ/g, "ق").replace(/[()\-]/g, " ").replace(/\s+/g, " ").trim();
const LOC = {}, LK = new Set();
("جنين،مخيم جنين،قباطية،يعبد،عرابة،سيلة الحارثية،سيلة الظهر،برقين،كفر دان،الزبابدة،اليامون،ميثلون،جلبون،عانين،رابا،عجة،الفندقومية،صانور،تعنك،الجلمة،زبوبا،كفيرت،دير غزالة،طورة،بير الباشا،عرانة،مسلية،سيريس،جلقموس،كفر قود،دير أبو ضعيف،الجديدة،الطيبة (جنين)،كفر راعي،رمانة،الشهداء،المغيّر (جنين)،عرابة البطوف الغربية،" +
"طوباس،طمون،عقابا،تياسير،مخيم الفارعة،وادي الفارعة،الزبيدات،بردلة،عين البيضا،كردلة،الفارعة،" +
"طولكرم،مخيم طولكرم،مخيم نور شمس،عنبتا،بلعا،قفين،شويكة،دير الغصون،عتيل،علار،فرعون،اكتابا،الجاروشية،كفر اللبد،بيت ليد،ذنابة،سفارين،النزلة الشرقية،النزلة الوسطى،النزلة الغربية،صيدا،رامين،باقة الشرقية،خربة جبارة،كفر جمال،شوفة،جبارة،كفر صور،دير الغصون،" +
"قلقيلية،حبلة،جيوس،عزون،كفر ثلث،كفر قدوم،النبي إلياس،جينصافوط،صير،عزبة الطبيب،فرعتا،سنيريا،وادي الرشا،راس عطية،امسكة،كفر لاقف،عزون عتمة،" +
"سلفيت،كفل حارس،قراوة بني حسان،بروقين،دير استيا،بديا،مرده،كفر الديك،الزاوية،رافات،ياسوف،اسكاكا،سرطة،حارس،دير بلوط،اللبن الغربي،خربة قيس،فرخة،مسحة،كفر عبوش،" +
"نابلس،مخيم بلاطة،مخيم عسكر،مخيم عين بيت الماء،مخيم العين،بيت فوريك،بيت دجن،بيتا،حوارة،عصيرة الشمالية،عصيرة القبلية،عقربا،قصرة،جوريش،سبسطية،بيت إيبا،دير شرف،برقة،سالم،روجيب،عورتا،تل،زواتا،كفر قليل،دير الحطب،عزموط،بورين،مادما،اوصرين،يتما،قبلان،جالود،بزاريا،اللبن الشرقي،الساوية،قريوت،بيت وزن،سرة،تلفيت،دوما،جماعين،مجدل بني فاضل،أودلا،عمورية،النقورة،الباذان،طلوزة،عصيرة،بيت امرين،كفر قاسم (نابلس)،الجنيد،عينابوس،سيلة،" +
"رام الله،البيرة،مخيم الأمعري،مخيم قدورة،مخيم الجلزون،بيتونيا،بيرزيت،سلواد،دير جرير،سنجل،ترمسعيا،المزرعة الشرقية،المزرعة القبلية،النبي صالح،دير دبوان،كفر نعمة،بلعين،نعلين،بيت ريما،عابود،دير غسانة،دورا القرع،عين عريك،كوبر،المغير،عطارة،عين يبرود،بيت لقيا،بيت سيرا،صفا،قبيا،شقبا،دير قديس،عجول،دير ابزيع،المزرعة الغربية،كفر مالك،بيتين،جفنا،أبو شخيدم،الطيبة (رام الله)،برهام،بني زيد،عبوين،دير السودان،خربثا بني حارث،بيت عور التحتا،بيت عور الفوقا،رنتيس،الجانية،أبو قش،عين قينيا،قراوة بني زيد،يبرود،الجديرة،كفر عين،جلجليا،سردا،بدرس،دير ابو مشعل،رأس كركر،كفر الديك (رام الله)،" +
"أريحا،مخيم عقبة جبر،مخيم عين السلطان،العوجا،فصايل،الجفتلك،النويعمة،الديوك،مرج نعجة،عين الحلوة،" +
"بيت لحم،بيت جالا،بيت ساحور،مخيم الدهيشة،مخيم عايدة،مخيم العزة،الخضر،الجبعة،نحالين،حوسان،وادي فوكين،تقوع،بيت فجار،زعترة،الولجة،الدوحة،العبيدية،الشواورة،ارطاس،كيسان،جناتة،بتير،حرمله،المنية،مراح رباح،بيت تعمر،الماسرا،واد رحال،" +
"الخليل،حلحول،دورا،يطا،الظاهرية،السموع،بني نعيم،سعير،صوريف،ترقوميا،إذنا،بيت أمر،بيت عوا،بيت كاحل،الشيوخ،خاراس،مخيم الفوار،مخيم العروب،العروب،تفوح،نوبا،بيت أولا،الرماضين،الكرمل،المعين،أم الخير،سوسيا،الريحية،رابود،دير سامت،دير العسل،بيت الروش،بيت عينون،الفوار،زيف،خرسا،الحرم الإبراهيمي،" +
"العيزرية،أبو ديس،السواحرة،الرام،ضاحية البريد،بير نبالا،بيت حنينا البلد،حزما،الجيب،بدو،بيت إجزا،قطنة،بيت سوريك،القبيبة،بيت دقو،بيت عنان،عناتا،الزعيم،جبع،مخماس،قلنديا،مخيم قلنديا،رافات (القدس)").split("،").forEach(n => { n = n.trim(); if(n){ LOC[n] = "west_bank"; LK.add(normAr(n)); } });
("القدس،البلدة القديمة،شعفاط،مخيم شعفاط،بيت حنينا،العيساوية،الطور،جبل المكبر،صور باهر،سلوان،رأس العمود،الشيخ جراح،وادي الجوز،بيت صفافا،شرفات،كفر عقب،رأس خميس،رأس شحادة،أم طوبا،" +
"الناصرة،كفر كنا،المشهد،الرينة،عيلوط،يافا الناصرة،دبورية،إكسال،عين ماهل،طمرة،شفاعمرو،عكا،سخنين،عرابة البطوف،دير حنا،عرب،كابول،شعب،ميعار،دالية الكرمل،عسفيا،المغار،حرفيش،يركا،جث الجليل،البقيعة،بيت جن،كفر ياسيف،أبو سنان،الجديدة المكر،ترشيحا،معليا،الجش،فسوطة،مجد الكروم،دير الأسد،البعنة،نحف،ساجور،كوكب أبو الهيجا،عيلبون،الرامة،كفر مندا،المزرعة،الزرازير،أم الغنم،طرعان،الشبلي،بسمة طبعون،عبلين،الدحي،مرجة،كفر مصر،حورفيش،الرويس،الغجر،نين،سولم،عين الأسد،بيت جن،الفريديس،جسر الزرقاء،عين حوض،" +
"أم الفحم،باقة الغربية،جت،الطيبة،الطيرة،قلنسوة،كفر قاسم،كفر برا،جلجولية،كفر قرع،عرعرة،معاوية،مصمص،ميسر،برطعة،زلفة،مصاص،أم القطف،بسمة،المشيرفة،الجديدة،" +
"رهط،تل السبع،حورة،عرعرة النقب،كسيفة،اللقية،شقيب السلام،ام بطين،كوكبة،الزرنوق،أبو تلول،" +
"حيفا،يافا،اللد،الرملة،طبريا،بيسان،صفد،كرمئيل،نهاريا،العفولة،الناصرة العليا،تل أبيب،بئر السبع،نتانيا،ريشون لتسيون،بتاح تكفا،حولون،بات يام،رمات غان،بني براك،أشدود،عسقلان،كريات جات،كفار سابا،هرتسليا،رعنانا،حديرة،موديعين،كريات شمونة،أوفاكيم،ديمونا،إيلات،عراد،روش هعاين،رحوفوت،رمات هشارون،نس تسيونا،يهود،بيت شيمش،أور عكيفا،الخضيرة،كريات أتا،كريات بيالك،كريات موتسكين،كريات ياريم،نتيفوت،سديروت،أور يهودا،غديرا،ياڤني،محطة مدينة العفولة،معالوت ترشيحا،يوكنعام،زخرون يعقوب،بنيامينا،بيت شعاريم،كفار يونا،أريئيل،معاليه أدوميم،غوش عتصيون،" + "عكا،العفولة،عراد،عرابة،أسدود،عسقلان،باقة الغربية،بات يام،بئر السبع،بيسان،بيت شيمش،بني براك،ديمونا،إيلات،إلعاد،جفعات شموئيل،جفعاتايم،الخضيرة،حيفا،هرتسليا،هود هشارون،حولون،كفر قاسم،كرمئيل،كفار سابا،كفار يونا،كريات آتا،كريات بياليك،كريات جات،كريات ملاخي،كريات موتسكين،كريات أونو،كريات شمونة،كريات يام،معالوت ترشيحا،مجدل هعيمق،موديعين مكابيم رعوت،موديعين،موديعين عيليت،نهاريا،نيشر،نس تسيونا،نتانيا،نتيفوت،نوف هجليل،أوفاكيم،أور عكيفا،أور يهودا،بتاح تكفا،رعنانا،رمات جان،رمات هشارون،رحوفوت،ريشون لتسيون،روش هعاين،سديروت،تل أبيب يافا،طيرة الكرمل،يبنه،يهود مونوسون،يوكنعام،يوكنعام عيليت،بيتار عيليت،أريئيل،معاليه أدوميم،برديس حنا كركور،مبسيرت تسيون،جديرة،جان يبنه،زخرون يعقوب،شوهم،كدمة تسوران،يافة الناصرة،كريات طبعون،جان تكفا،بئر يعقوب،بنيامينا،جفعات عدا،جسر الزرقاء،جفعات زئيف،كابول،إيفن يهودا،أزور،تل موند،كريات عكرون،مزكيرت باتيا،رخاسيم،كوخاف يائير،حتسور هجليليت،يروحام،بير المكسور،أفرات،كريات أربع،ألفي منشه،رمات يشاي،عومر،بني عيش،بيت دجن،كتسرين،ميتار،أورنيت،لهافيم،شلومي،زيمر،طوبا الزنغرية،بيت إيل،يانوح جت،كفار فراديم،متسبي رمون،بيت أرييه،ينيئيل،هار أدار،أليخين،كفار تابور،عمانوئيل،روش بينا،مطلة،يسود همعلاه،معاليه إفرايم،قيساريا،زخرون،بيت عوفر،كفار حباد،ياد بنيامين،ريحان،كريات غات،عين ماهل،عين حوض،الفريديس،عرب العرامشة،الشاغور،الراس الأحمر،كفر سميع،كسرى،كفر كما،الناعورة،إندور،الدحي،نين،سولم،الشبلي،أم الغنم،مجدل شمس،مسعدة،بقعاثا،عين قنية،الغجر،رميش،ديشوم،الصفصاف،الجولان،حرفيش،الرامة،الجش،دير حنا،عيلبون،مجد الكروم،البعنة،ساجور،الصنوبر،يانوح،بيت جن،المنصورة،الخالصة،كفر عنان،عرب الهيب،عرب السواعد،الحمام،المجيدل،الطيرة،المثلث،وادي عارة،عارة،عرعرة،أم القطف،مصمص،برطعة الغربية،مشيرفة،إبطن،عين السهلة،جت المثلث،الطيبة المثلث،كفر برا،بير هداج،البحيرة،أبو قرينات،أبو تلول،الظاهرية النقب،وادي النعم،الفرعة،الدرجات،سعوة،القصور،السر،خشم زنة،مولدة،تراباين،الهدية،كوحلة،الكسوم،ابو قويدر،بئر الحمام،عتير،المكيمن،الزرنوق،وادي الخليل،شقيب السلام،اللقية،تل أبيب،يافا،رمات غان،بتاح تكفا،بني براك،بيت شمش،صفد،طبريا،بيسان،العفولة،عكا،نهاريا،كرمئيل،الخضيرة،هرتسليا،نتانيا،القدس الغربية،ديمونا،أوفاكيم،أشكلون،أشدود،رحوفوت،اللد،الرملة،ريشون لتسيون،رمات هشارون،بات يام،حولون،غديرا،كفار سابا،روش هعاين،موديعين،ياڤني،كريات جات،سديروت،نتيفوت،بئر السبع،دمونة،عراد،ميتسبي رمون،إيلات").split("،").forEach(n => { n = n.trim(); if(n && !LOC[n] && !LK.has(normAr(n))){ LOC[n] = "israel"; LK.add(normAr(n)); } });
let LOCL = null;
function locSearch(v){
  if(!LOCL) LOCL = Object.keys(LOC).map(n => ({ n, k: normAr(n) }));
  const q = normAr(v); if(!q) return [];
  return LOCL.filter(x => x.k.includes(q)).map(x => ({ n: x.n, sc: x.k.startsWith(q) ? 0 : (" " + x.k).includes(" " + q) ? 1 : 2 })).sort((a, b) => a.sc - b.sc || a.n.length - b.n.length).slice(0, 8);
}
function initLoc(){
  [["c", "a"], ["cc", "ca"], ["ec", "ea"], ["kc", "ka"]].forEach(p => {
    const c = $(p[0]); if(!c || c.dataset.loc) return; c.dataset.loc = "1";
    c.setAttribute("autocomplete", "off"); c.placeholder = "اكتب للبحث عن المدينة أو القرية";
    const wrap = c.parentElement; wrap.style.position = "relative";
    const box = document.createElement("div"); box.className = "locbox"; box.style.display = "none"; wrap.appendChild(box);
    const setArea = () => { const a = LOC[c.value.trim()], s = $(p[1]); if(a && s && s.value !== a){ s.value = a; s.dispatchEvent(new Event("change")); } };
    const render = () => {
      const r = locSearch(c.value); if(!normAr(c.value)){ box.style.display = "none"; return; }
      box.innerHTML = r.length ? r.map(x => '<button type="button" class="locitem" data-n="' + esc(x.n) + '"><span>' + esc(x.n) + '</span><span class="sub">' + (LOC[x.n] === "west_bank" ? "الضفة" : "الداخل") + '</span></button>').join("") + '<div class="sub" style="padding:8px 12px">مش لاقي بلدك؟ كمّل كتابة الاسم وبينحفظ كما كتبته.</div>' : '<div class="sub" style="padding:10px 12px">مش بالقائمة. كمّل كتابة الاسم وبينحفظ كما كتبته.</div>';
      box.style.display = "block";
    };
    box.addEventListener("mousedown", e => e.preventDefault());
    box.addEventListener("click", e => { const b = e.target.closest(".locitem"); if(!b) return; c.value = b.dataset.n; box.style.display = "none"; c.dispatchEvent(new Event("input")); setArea(); });
    c.addEventListener("input", () => { render(); setArea(); }); c.addEventListener("focus", render);
    c.addEventListener("blur", () => setTimeout(() => { box.style.display = "none"; setArea(); }, 250));
  });
}
function show(h){ $("app").innerHTML = h; window.scrollTo(0,0); initLoc(); if(window.navTrack) navTrack(); }
async function loadCats(withId){
  let r = await sb.from("categories").select((withId ? "id, " : "") + "name, icon").order("id");
  if(r.error) r = await sb.from("categories").select((withId ? "id, " : "") + "name").order("id");
  (r.data || []).forEach(x => { if(x.icon) ICON[x.name] = x.icon; });
  return r;
}
function hdr(){
  startNotif();
  const role = ME.role === "admin" ? "👑 الإدارة" : ME.role === "merchant" ? "🛒 تاجر" : "📦 مورد";
  const nm = ME.business_name || ME.full_name || ME.email || "";
  return '<header><div class="hd"><div style="min-width:0"><div onclick="goHome()" style="cursor:pointer" role="link" aria-label="الرئيسية">' + logoSvg(26) + '</div>' + '<div style="height:6px"></div><div class="sub" style="margin:0;overflow-wrap:anywhere"><b style="color:var(--pri)">' + role + '</b>' + (nm ? " · " + esc(nm) : "") + '</div></div><div style="display:flex;gap:4px;align-items:center;flex-shrink:0">' + ((typeof PG !== "undefined" && PG) || (typeof AOPEN !== "undefined" && AOPEN) ? '<button class="btn ghost" style="padding:5px 9px" aria-label="رجوع" onclick="goBack()">‹</button>' : '') + coinChip() + '<button class="btn ghost" style="padding:5px 9px" aria-label="الرئيسية" onclick="goHome()">🏠</button>' + themeBtn() + '<span id="bellw">' + bellHTML() + '</span><button class="btn ghost" style="padding:5px 9px" onclick="logout()">خروج</button></div></div></header>';
}
function fail(msg){ show('<div class="wrap narrow"><h1>صار خطأ</h1><div class="card"><div class="out">' + esc(msg) + '</div><button class="btn full" onclick="logout()">العودة لتسجيل الدخول</button></div></div>'); }
async function logout(){ if(window.navReset) navReset(); stopNotif(); await sb.auth.signOut({ scope: "local" }); ME = null; SUB = null; TAB = "login"; authView(); }

// ===== الدخول والتسجيل =====
function authView(){
  const login = TAB === "login";
  show('<div class="hero"><div class="tb">' + themeBtn() + '</div><div class="lg">' + logoSvg(60) + '</div><p>مخزنك الإلكتروني للتجار<br><b>الشهر الأول مجاني</b></p></div><div class="wrap narrow lift">' +
  '<div class="tabs"><button class="' + (login ? "on" : "") + '" onclick="TAB=\'login\';authView()">تسجيل الدخول</button><button class="' + (!login ? "on" : "") + '" onclick="TAB=\'signup\';authView()">حساب جديد</button></div><div class="card">' +
  (login ?
    '<label for="e">الإيميل</label><input id="e" type="email" autocomplete="email"><label for="p">كلمة المرور</label><input id="p" type="password" autocomplete="current-password"><div class="out" id="err"></div>' + (NOTE ? '<div class="msg">' + esc(NOTE) + '</div>' : '') + '<button class="btn full" onclick="doLogin()">دخول</button>' :
    '<div style="display:flex;gap:8px"><button class="role chip ' + (ROLE === "merchant" ? "on" : "") + '" style="flex:1;border-radius:8px" onclick="ROLE=\'merchant\';authView()">تاجر</button><button class="role chip ' + (ROLE === "supplier" ? "on" : "") + '" style="flex:1;border-radius:8px" onclick="ROLE=\'supplier\';authView()">مورد</button></div>' +
    '<div class="two"><div><label for="n">الاسم الكامل</label><input id="n" autocomplete="name"></div><div><label for="b">' + (ROLE === "merchant" ? "اسم المتجر أو المحل" : "اسم الشركة") + '</label><input id="b"></div>' +
    '<div><label for="ph">رقم الجوال</label><input id="ph" type="tel" autocomplete="tel"></div><div><label for="a">المنطقة</label><select id="a"><option value="west_bank">الضفة الغربية</option><option value="israel">الداخل</option></select></div>' +
    '<div><label for="c">المدينة</label><input id="c"></div><div></div>' +
    '<div><label for="e">الإيميل</label><input id="e" type="email" autocomplete="email"></div><div><label for="p">كلمة المرور (6 خانات على الأقل)</label><input id="p" type="password" autocomplete="new-password"></div></div>' +
    '<div class="out" id="err"></div><button class="btn full" onclick="doSignup()">إنشاء الحساب</button>') +
  '</div><div style="text-align:center;margin-top:12px"><button class="chip" onclick="aboutOpen()">ℹ️ من نحن · تواصل معنا</button></div><div class="sub" style="margin-top:14px;text-align:center">بدك تدخل بحساب ثاني بنفس الوقت؟ ' + (SLOT ? '<b>(نافذة حساب ' + SLOT + ')</b> · ' : '') + '<a href="?s=2" target="_blank" rel="noopener">حساب 2</a> · <a href="?s=3" target="_blank" rel="noopener">حساب 3</a> · <a href="./" target="_blank" rel="noopener">الرئيسي</a></div></div>');
}
function setErr(t){ $("err").textContent = t; }
async function doLogin(){
  const email = $("e").value.trim().toLowerCase(), password = $("p").value;
  if(!email || !password) return setErr("اكتب الإيميل وكلمة المرور.");
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if(error && error.message.includes("Email not confirmed")) return verifyView(email);
  if(error) return setErr( "الإيميل أو كلمة المرور غير صحيحة.");
  NOTE = ""; enter();
}
function verifyView(email){
  show('<div class="card" style="max-width:420px;margin:40px auto;text-align:center;padding:24px"><div style="font-size:42px">📧</div>' +
    '<h2 style="margin:10px 0">تحقق من بريدك</h2>' +
    '<p class="sub">أرسلنا رابط التأكيد إلى<br><b dir="ltr">' + esc(email) + '</b><br>افتح الرسالة واضغط الرابط، وبعدها سجّل الدخول. إذا ما وصلت شوف مجلد الرسائل غير الهامة (Spam).</p>' +
    '<button class="btn full" id="rsb" onclick="resendVerify(\'' + esc(email) + '\')">إعادة إرسال الرسالة</button>' +
    '<p class="sub" id="rsm" style="margin-top:10px"></p>' +
    '<button class="btn ghost full" style="margin-top:8px" onclick="TAB=\'login\';authView()">رجوع لتسجيل الدخول</button></div>');
}
let RSLAST = 0;
async function resendVerify(email){
  if(Date.now() - RSLAST < 60000) return ($("rsm").textContent = "استنى دقيقة قبل إعادة المحاولة.");
  RSLAST = Date.now();
  const { error } = await sb.auth.resend({ type: "signup", email, options: { emailRedirectTo: location.origin } });
  $("rsm").textContent = error ? "تعذر الإرسال، جرّب بعد قليل." : "تم إرسال الرسالة مرة ثانية ✅";
}
async function doSignup(){
  const v = id => $(id).value.trim();
  const d = { role: ROLE, full_name: v("n"), business_name: v("b"), phone: v("ph"), area: $("a").value, city: v("c") };
  const email = v("e").toLowerCase(), password = $("p").value;
  if(!d.full_name || !d.business_name || !d.city || !email) return setErr("عبّي كل الخانات.");
  if(d.phone.replace(/\D/g,"").length < 9) return setErr("رقم الجوال لازم يكون 9 أرقام على الأقل.");
  if(password.length < 6) return setErr("كلمة المرور لازم تكون 6 خانات على الأقل.");
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: d, emailRedirectTo: location.origin } });
  if(error) return setErr(/rate|limit/i.test(error.message) ? "محاولات كثيرة، جرّب بعد قليل." : error.message);
  if(!data.session) return verifyView(email);
  enter();
}

// ===== التوجيه حسب نوع الحساب =====
async function enter(){
  show('<p class="sub" style="padding:24px">جاري التحميل...</p>');
  const { data: { user } } = await tmo(sb.auth.getUser(), 10000);
  if(!user) return authView();
  const { data: p, error } = await sb.from("profiles").select("*").eq("id", user.id).single();
  if(error || !p) return fail("تعذر تحميل حسابك. " + (error ? error.message : ""));
  ME = p; ME.email = user.email;
  if(p.role === "admin") return adminView();
  const { data: s } = await sb.from("subscriptions").select("*, plans(*)").eq("user_id", p.id).eq("status", "active").order("created_at", { ascending: false }).limit(1);
  SUB = s && s[0];
  if(!SUB){
    const tr = await sb.rpc("start_trial");
    if(!tr.error){
      const s2 = await sb.from("subscriptions").select("*, plans(*)").eq("user_id", p.id).eq("status", "active").order("created_at", { ascending: false }).limit(1);
      SUB = s2.data && s2.data[0];
    }
  }
  if(!SUB) return planView();
  if(SUB.plans.is_trial && new Date(SUB.free_until) < new Date()){ PLANNOTE = "انتهى الشهر المجاني. اختر باقة عشان تكمل."; return planView(); }
  return p.role === "merchant" ? merchantView() : supplierView();
}

// ===== اختيار الباقة =====
let PLANNOTE = "";
const planBtn = () => ' <button class="chip" onclick="PLANNOTE=\'\';planView()">' + (SUB.plans.is_trial ? "اختر باقة" : "تغيير الباقة") + '</button>';
async function planView(){
  PG = { k: "plan", f: planView };
  const { data: plans, error } = await sb.from("plans").select("*").eq("role", ME.role).eq("active", true).order("price");
  if(error) return fail(error.message + (/active/.test(error.message) ? " — نفّذ ملف phase18.sql بـSupabase أولاً." : ""));
  show(hdr() + '<div class="wrap"><div style="margin-top:14px">' + (SUB ? '<button class="btn ghost" onclick="enter()">رجوع</button>' : '') + '</div><h1>اختر باقتك</h1><div class="sub">' + esc(PLANNOTE || (ME.role === "supplier" ? "الباقات حسب عدد المنتجات اللي بدك تعرضها." : "اشتراك شهري واحد للتاجر.")) + '</div><div class="plans" style="margin-top:14px">' +
    plans.map(p => '<div class="plan"><b>' + esc(p.name) + '</b><div class="p">' + money(p.price) + ' / ' + (p.period === "year" ? "سنة" : "شهر") + '</div><div class="sub">' + (p.product_limit ? "حتى " + p.product_limit + " منتج" : (ME.role === "supplier" ? "منتجات بلا حد" : "كل مزايا المنصة")) + '</div><button class="btn full" onclick="choosePlan(' + p.id + ')">اختيار</button></div>').join("") +
    '</div><div class="out" id="err"></div></div>');
}
async function choosePlan(id){
  const { error } = await sb.rpc("choose_plan", { p_plan: id });
  if(error) return setErr(error.message + (/choose_plan/.test(error.message) ? " — نفّذ ملف phase18.sql بـSupabase أولاً." : ""));
  PLANNOTE = ""; enter();
}

// ===== التاجر =====
let MTAB = "cat", ORDERS = [], FEES = { west_bank: 40, israel: 60 }, CUR = null;
const OST = { new: "جديدة", confirmed: "مؤكدة", shipping: "قيد التوصيل", delivered: "تم التسليم", cancelled: "ملغية" };
const OSTEP = { new: 0, confirmed: 1, shipping: 2, delivered: 3, cancelled: -1 };
async function merchantView(){
  const [c, p, s] = await Promise.all([
    loadCats(false),
    sb.from("products").select("*, categories(name), product_images(id, path, sort)").eq("status", "approved").order("id", { ascending: false }),
    sb.from("settings").select("key,value").like("key", "delivery_fee_%")
  ]);
  if(p.error) return fail(p.error.message + NEED5(p.error.message));
  CATS = ["الكل"].concat((c.data || []).map(x => x.name)); PRODUCTS = p.data || [];
  (s.data || []).forEach(r => { FEES[r.key.replace("delivery_fee_", "")] = Number(r.value); });
  loadInfo(); await loadWallet();
  if(!(await loadOrders())) return;
  loadCart();
  drawMerchant();
}
let RET = {}, MBAL = null, MPAY = [];
async function loadOrders(){
  await loadProgress();
  const [o, r, b, p] = await Promise.all([
    sb.from("orders").select("*, order_items(qty, sale_price, wholesale_price, merchant_price, prep, products(name, wholesale_price, merchant_price, offer_qty, offer_price))").order("id", { ascending: false }),
    sb.from("returns").select("*").order("id", { ascending: false }),
    sb.rpc("my_balance"),
    sb.from("payouts").select("amount, method, note, paid_at").order("paid_at", { ascending: false }).limit(20)
  ]);
  if(o.error){ fail(o.error.message); return false; }
  RET = {}; (r.data || []).forEach(x => { if(x.status !== "rejected" || !RET[x.order_id]) RET[x.order_id] = x; });
  MBAL = b.error ? null : (b.data && b.data[0]) || null; MPAY = p.error ? [] : (p.data || []);
  ORDERS = o.data || []; return true;
}
const RSN = { product: "عيب أو خطأ بالمنتج", delivery: "خطأ بالتوصيل", change_of_mind: "تغيير رأي الزبون" };
const RESP = { supplier: "المورد", courier: "شركة التوصيل", customer: "الزبون", guarantee_fund: "صندوق الضمان (المنصة)" };
function retLine(o){
  const r = RET[o.id]; if(!r) return "";
  const t = r.status === "review" ? "طلب " + RSN[r.reason] + " قيد المراجعة" : r.status === "decided" ? "تم قبول طلب الإرجاع/التبديل. التكلفة على: " + RESP[r.responsible] : "رُفض طلب الإرجاع" + (r.resolution_note ? ": " + esc(r.resolution_note) : "");
  return '<div class="sub" style="margin-top:6px">↩️ ' + t + '</div>';
}
async function cancelOrder(id){
  const why = prompt("سبب الإلغاء (اختياري):", ""); if(why === null) return;
  const { error } = await sb.rpc("cancel_order", { o_id: id, p_reason: why });
  if(error) return alert(error.code === "PGRST202" ? "نفّذ ملف phase7.sql بـSupabase أولاً." : error.message);
  if(await loadOrders()) drawMerchant();
}
function returnForm(id){
  PG = { k: "ret:" + id, f: () => returnForm(id) };
  const o = ORDERS.find(x => x.id === id); if(!o) return;
  show(hdr() + '<div class="wrap narrow"><div style="margin-top:14px"><button class="btn ghost" onclick="goBack()">‹ رجوع</button></div><h1>طلب إرجاع / تبديل #' + id + '</h1><div class="card">' +
  '<label for="rr">سبب الطلب</label><select id="rr"><option value="product">عيب أو خطأ بالمنتج</option><option value="delivery">خطأ بالتوصيل</option><option value="change_of_mind">تغيير رأي الزبون</option></select>' +
  '<label for="rn">تفاصيل (اختياري)</label><textarea id="rn" rows="4"></textarea>' +
  '<p class="sub">الطرف المخطئ بيتحمّل التكلفة (المورد للأخطاء بالمنتج، وشركة التوصيل لأخطاء التوصيل). تغيير رأي الزبون يعني تبديل فقط، وتكلفة التوصيل على الزبون.</p>' +
  '<div class="out" id="err"></div><button class="btn full" id="go" onclick="submitReturn(' + id + ')">إرسال الطلب</button></div></div>');
}
async function submitReturn(id){
  $("go").disabled = true;
  const { error } = await sb.rpc("request_return", { o_id: id, p_reason: $("rr").value, p_note: $("rn").value });
  if(error){ $("go").disabled = false; return setErr(error.code === "PGRST202" ? "نفّذ ملف phase7.sql بـSupabase أولاً." : error.message); }
  if(await loadOrders()) { MTAB = "ord"; drawMerchant(); }
}
const itemsTotal = o => o.order_items.reduce((a, i) => a + i.sale_price * i.qty, 0);
const orderProfit = o => o.order_items.reduce((a, i) => a + (i.sale_price - ic(i)) * i.qty, 0);
function drawMerchant(){
  PG = null;
  const d = new Date(SUB.free_until), free = d > new Date() ? " · مجاني حتى " + d.getDate() + "/" + (d.getMonth() + 1) : "";
  const nOff = PRODUCTS.filter(x => isClr(x) && x.stock > 0).length, nShip = ORDERS.filter(o => o.status === "shipping").length;
  const NAV = [["cat", "🏠", "الكتالوج", 0], ["off", "🔥", "عروض", nOff], ["cart", "🛒", "السلة", CART.length], ["ord", "📦", "طلباتي", nShip], ["more", "☰", "المزيد", 0]];
  const act = ["shp", "pro", "help"].includes(MTAB) ? "more" : MTAB;
  show(hdr() + '<div class="wrap" style="padding-bottom:96px"><div class="sub" style="margin:12px 0 0">' + (SUB.plans.is_trial ? "تجربة مجانية" : "باقة " + esc(SUB.plans.name)) + free + ' · مستواك: ' + (TIER[ME.tier] || ME.tier) + coinBtn() + '</div>' +
  (MTAB === "cat" ? catalogHTML() : MTAB === "off" ? offersHTML() : MTAB === "cart" ? cartHTML() : MTAB === "ord" ? ordersHTML() : MTAB === "shp" ? merchantShip() : MTAB === "help" ? helpM() : profitHTML()) + '</div>' +
  '<nav class="bnav"><div>' + NAV.map(t => '<button class="' + (act === t[0] ? "on" : "") + '" onclick="' + (t[0] === "more" ? "moreOpen()" : "MTAB=\'" + t[0] + "\';drawMerchant()") + '"><span class="i">' + t[1] + '</span>' + t[2] + (t[3] ? '<span class="bd">' + t[3] + '</span>' : '') + '</button>').join("") + '</div></nav>');
}
function selCat(i){ CAT = CATS[i]; MTAB = "cat"; drawMerchant(); }
function filterCats(){
  const q = $("cq").value.trim();
  document.querySelectorAll(".ctile").forEach(t => { t.style.display = !q || t.dataset.n.includes(q) ? "" : "none"; });
}
function catPage(){
  const cnt = {}; PRODUCTS.forEach(x => { const n = x.categories ? x.categories.name : ""; cnt[n] = (cnt[n] || 0) + 1; });
  cpOpen(CATS.slice(1).map((n, i) => ({ id: i + 1, name: n, icon: ICON[n] || "📦", n: cnt[n] || 0 })).filter(x => x.n > 0), x => selCat(x.id), "اختر التصنيف");
}
let MQ = "";
function pcard(x){
  const cat = x.categories ? x.categories.name : "", c = isClr(x), pf = Number(x.suggested_price) - mp(x);
  return '<div class="card pc click" onclick="productPage(' + x.id + ')"><div class="im"><div class="sq">' + thumb(x, cat) + '</div>' + (c ? '<span class="fb">🔥 خصم ' + clrPct(x) + '%</span>' : '') + (pf > 0 ? '<span class="pf">ربحك ' + money(pf) + '</span>' : '') + '</div><h3>' + esc(x.name) + '</h3><div class="sub">' + esc(cat) + '</div>' +
  '<div style="margin-top:4px">' + (c ? '<span class="old">' + money(x.regular_price) + '</span> ' : '') + '<span class="nw' + (c ? ' fire' : '') + '">' + money(mp(x)) + '</span> <span class="sub">جملة</span></div><div class="sub">بيع مقترح ' + money(x.suggested_price) + '</div>' +
  (x.offer_qty ? '<div class="of">🔥 ' + offerTxt(x, true) + '</div>' : '') +
  (x.stock > 0 ? '<div style="display:flex;gap:6px;margin-top:8px"><button class="btn" style="flex:2;padding:9px 4px" onclick="event.stopPropagation();cartDlg(' + x.id + ')">🛒 للسلة</button><button class="btn ghost" style="flex:1;padding:9px 2px;font-size:13px" onclick="event.stopPropagation();orderForm(' + x.id + ')">اطلب</button></div>' : '<div class="out" style="margin-top:auto">نفد من المخزون</div>') + '</div>';
}
function catList(){
  const q = normAr(MQ.trim());
  return PRODUCTS.filter(x => (CAT === "الكل" || (x.categories && x.categories.name === CAT)) && (!q || normAr(x.name + " " + (x.categories ? x.categories.name : "") + " " + (x.description || "")).includes(q)));
}
function gridHTML(list){ return list.length ? '<div class="grid">' + list.map(pcard).join("") + '</div>' : '<div class="card"><p class="sub">' + (MQ.trim() ? "ما لقيت منتج بهالاسم." : "ما في منتجات معروضة بعد.") + '</p></div>'; }
function mSearch(v){ MQ = v; const g = $("cg"); if(g) g.innerHTML = gridHTML(catList()); }
function catalogHTML(){
  const cnt = {}; PRODUCTS.forEach(x => { const n = x.categories ? x.categories.name : ""; cnt[n] = (cnt[n] || 0) + 1; });
  const nOff = PRODUCTS.filter(x => isClr(x) && x.stock > 0).length;
  return '<div class="msb"><span>🔍</span><input id="mq" type="search" placeholder="ابحث عن منتج..." value="' + esc(MQ) + '" oninput="mSearch(this.value)"></div>' +
  (nOff ? '<button class="card click" style="display:block;width:100%;margin:12px 0 0;font:inherit;text-align:right;color:inherit;border:1px solid #d6361f" onclick="MTAB=\'off\';drawMerchant()"><b style="color:#d6361f">🔥 عروض وخصومات</b> <span class="sub">· ' + nOff + ' منتج بسعر حرق ←</span></button>' : '') +
  '<div class="chips"><button class="chip" onclick="catPage()">☰ كل التصنيفات (' + (CATS.length - 1) + ')</button>' +
  (CAT !== "الكل" ? '<button class="chip on" onclick="selCat(0)">' + (ICON[CAT] || "") + ' ' + esc(CAT) + ' ✕</button>' : '<button class="chip on">الكل</button>') +
  CATS.map((x, i) => i && x !== CAT && cnt[x] ? '<button class="chip" onclick="selCat(' + i + ')">' + (ICON[x] || "") + ' ' + esc(x) + '</button>' : "").join("") + '</div>' +
  '<div id="cg">' + gridHTML(catList()) + '</div>';
}
function offersHTML(){
  const list = PRODUCTS.filter(x => isClr(x) && x.stock > 0);
  return '<div class="card" style="margin-top:12px;background:linear-gradient(135deg,#d6361f,#f2742f);color:#fff;border:0"><b style="font-size:18px">🔥 عروض وخصومات</b><div style="font-size:13px;opacity:.95;margin-top:2px">منتجات بسعر حرق للتجار. العرض ينتهي لما تخلص الكمية أو لما تسحبه الإدارة.</div></div>' +
  (list.length ? '<div class="grid" style="margin-top:12px">' + list.map(pcard).join("") + '</div>' : '<div class="card"><p class="sub">ما في عروض حالياً. رجّع شوف بعد شوي.</p></div>');
}
let GU = [];
function setImg(i){
  $("gm").innerHTML = '<img src="' + esc(GU[i]) + '" alt="">';
  document.querySelectorAll(".tb").forEach((b, k) => b.classList.toggle("on", k === i));
}
function detailCard(x, foot, sup){
  const cat = x.categories ? x.categories.name : "", m = imgs(x); GU = m.map(i => imgUrl(i.path));
  return '<div class="card" style="margin-top:12px"><div class="sq" id="gm" style="font-size:90px">' + (GU.length ? '<img src="' + esc(GU[0]) + '" alt="' + esc(x.name) + '">' : (ICON[cat] || "📦")) + '</div>' +
  (GU.length > 1 ? '<div class="thumbs">' + GU.map((u, i) => '<button class="tb ' + (i ? "" : "on") + '" onclick="setImg(' + i + ')" aria-label="صورة ' + (i + 1) + '"><img src="' + esc(u) + '" alt=""></button>').join("") + '</div>' : '') +
  '<h1 style="margin:10px 0 2px">' + esc(x.name) + '</h1><div class="sub">' + esc(cat) + '</div>' +
  (sup && x.clearance ? '<div class="st" style="background:#d6361f;color:#fff;border:0;margin-top:10px">🔥 منتجك ضمن عروض الحرق عند التجار. سعرك للقطعة ما تغيّر.</div>' : '') + (!sup && isClr(x) ? '<div class="st" style="background:#d6361f;color:#fff;border:0;margin-top:10px">🔥 عرض حرق: خصم ' + clrPct(x) + '%</div>' : '') + '<div class="pr" style="font-size:15px;margin-top:10px"><span>' + (sup ? "سعر القطعة" : "سعر الجملة") + ' ' + (!sup && isClr(x) ? '<span class="old">' + money(x.regular_price) + '</span> ' : '') + '<b>' + money(sup ? x.wholesale_price : mp(x)) + '</b></span>' + (sup ? '' : '<span>بيع مقترح <b>' + money(x.suggested_price) + '</b></span>') + '</div>' +
  (x.offer_qty ? '<div class="card" style="background:var(--bg);margin:8px 0"><b>🔥 ' + offerTxt(x, !sup) + '</b><div class="sub">يعني ' + money(Math.round((sup ? supTotal(x, x.offer_qty) / x.offer_qty : whUnit(x, x.offer_qty)) * 100) / 100) + ' للقطعة بدل ' + money(sup ? x.wholesale_price : mp(x)) + '</div></div>' : '') +
  (sup ? '' : '<div class="mg" style="margin:6px 0">ربح التاجر ' + money(x.suggested_price - mp(x)) + ' للقطعة</div>') + '<div class="sub">المتوفر: ' + x.stock + ' قطعة</div>' +
  '<h2 style="margin:16px 0 0">وصف المنتج</h2><p class="desc">' + (x.description ? esc(x.description) : "ما في وصف لهذا المنتج.") + '</p>' + foot + '</div>';
}
function productPage(id){
  PG = { k: "prod:" + id, f: () => productPage(id) };
  const x = PRODUCTS.find(p => p.id === id); if(!x) return;
  const pf = Number(x.suggested_price) - mp(x);
  show(hdr() + '<div class="wrap narrow" style="padding-bottom:100px"><div style="margin-top:14px"><button class="btn ghost" onclick="goBack()">‹ رجوع للكتالوج</button></div>' +
  (pf > 0 ? '<div class="card" style="margin-top:12px;background:var(--okbg);border:0"><div class="row"><span>ربحك من كل قطعة إذا بعت بالسعر المقترح</span><b class="mg" style="font-size:20px">' + money(pf) + '</b></div></div>' : '') +
  detailCard(x, x.stock > 0 ? '' : '<div class="out">نفد من المخزون</div>') + (WAL ? imgCardAI(x) + promoCard(x.id) : '') + '</div>' +
  (x.stock > 0 ? '<div class="stk"><div><button class="btn" style="flex:2" onclick="cartDlg(' + x.id + ')">🛒 أضف للسلة</button><button class="btn ghost" style="flex:1" onclick="orderForm(' + x.id + ')">اطلب الآن</button></div></div>' : ''));
}
function orderForm(id){
  PG = { k: "ordf:" + id, f: () => orderForm(id) };
  CUR = PRODUCTS.find(x => x.id === id); if(!CUR) return;
  show(hdr() + '<div class="wrap narrow"><div style="margin-top:14px"><button class="btn ghost" onclick="goBack()">‹ رجوع للمنتج</button></div><h1>طلبية: ' + esc(CUR.name) + '</h1>' +
  '<div class="card"><div class="two"><div><label for="cn">اسم الزبون</label><input id="cn"></div><div><label for="cp">جوال الزبون</label><input id="cp" type="tel" inputmode="tel"></div>' +
  '<div><label for="ca">المنطقة</label><select id="ca" onchange="upd()"><option value="west_bank">الضفة الغربية</option><option value="israel">الداخل</option></select></div><div><label for="cc">المدينة</label><input id="cc"></div></div>' +
  '<label for="cad">العنوان بالتفصيل</label><input id="cad">' +
  '<div class="two"><div><label for="cq">الكمية (المتوفر ' + CUR.stock + ')</label><input id="cq" type="number" min="1" max="' + CUR.stock + '" value="1" oninput="upd()"></div><div><label for="cs">سعر بيع القطعة الواحدة (₪)</label><input id="cs" type="number" min="' + CUR.wholesale_price + '" value="' + CUR.suggested_price + '" oninput="upd()"></div></div>' +
  '<div class="card" style="background:var(--bg);margin:12px 0 0"><label for="ct" style="margin-top:0">أو: سعر البيع للكمية كلها (₪)</label><input id="ct" type="number" inputmode="numeric" step="1" placeholder="مثلاً 3 قطع بـ 700" oninput="fromTot(\'cq\',\'cs\',\'ct\',upd)" onblur="upd()"><div class="sub">اكتب سعر الكمية كلها وبنحسب سعر القطعة بأرقام صحيحة (بيتقرّب لأقرب شيكل لكل قطعة).</div></div>' +
  '<div class="card" style="margin:12px 0 0;background:var(--bg)" id="sum"></div><div class="out" id="err"></div><button class="btn full" id="go" onclick="submitOrder()">إضافة الطلبية</button><button class="btn ghost full" style="margin-top:8px" onclick="addFromForm()">🛒 أضف للسلة بدل التأكيد</button></div></div>');
  upd();
}
function fromTot(qi, pi, ti, cb){
  const q = Math.max(1, Math.floor(+$(qi).value) || 1), t = +$(ti).value || 0;
  if(t > 0) $(pi).value = Math.max(1, Math.round(t / q));
  cb();
}
function syncTot(qi, pi, ti){
  const t = $(ti); if(!t || document.activeElement === t) return;
  const q = Math.max(1, Math.floor(+$(qi).value) || 1), p = +$(pi).value || 0;
  t.value = p > 0 ? q * p : "";
}
function ov(){ return { qty: Math.max(1, Math.floor(+$("cq").value) || 1), price: RI($("cs").value), area: $("ca").value }; }
function upd(){
  syncTot("cq", "cs", "ct");
  const v = ov(), fee = FEES[v.area] || 0, tot = v.qty * v.price, wh = whTotal(CUR, v.qty), base = v.qty * mp(CUR);
  $("sum").innerHTML = '<div class="row"><span>ثمن المنتجات</span><b>' + money(tot) + '</b></div><div class="row"><span>رسوم التوصيل</span><b>' + money(fee) + '</b></div><div class="row"><span>يدفع الزبون عند الاستلام</span><b>' + money(tot + fee) + '</b></div>' +
    '<div class="row"><span>سعر الجملة عليك</span><b>' + money(Math.round(wh * 100) / 100) + '</b></div>' + (wh < base - 0.005 ? '<div class="row"><span class="mg">وفّرت بعرض الكمية</span><b class="mg">' + money(Math.round((base - wh) * 100) / 100) + '</b></div>' : '') +
    '<div class="row"><span>ربحك</span><b class="mg">' + money(Math.round((tot - wh) * 100) / 100) + '</b></div>';
}
async function submitOrder(){
  const v = ov(), g = id => $(id).value.trim();
  if(!g("cn") || !g("cc") || !g("cad")) return setErr("اكتب اسم الزبون والمدينة والعنوان.");
  if(g("cp").replace(/\D/g, "").length < 9) return setErr("جوال الزبون لازم يكون 9 أرقام على الأقل.");
  if(v.price * v.qty < whTotal(CUR, v.qty) - 0.005) return setErr("سعر البيع أقل من سعر الجملة لكميتك (" + money(Math.ceil(whUnit(CUR, v.qty) * 100) / 100) + " للقطعة). ارفع السعر.");
  if(v.qty > CUR.stock) return setErr("الكمية المتوفرة عند المورد: " + CUR.stock + " فقط.");
  $("go").disabled = true;
  const { error } = await sb.rpc("create_order", { p_customer_name: g("cn"), p_customer_phone: g("cp"), p_area: v.area, p_city: g("cc"), p_address: g("cad"), p_items: [{ product_id: CUR.id, qty: v.qty, sale_price: v.price }] });
  if(error){ $("go").disabled = false; return setErr(error.code === "PGRST202" ? "لازم تنفّذ ملف SQL الخاص بالمرحلة الثانية أولاً بـSupabase." : error.message); }
  MTAB = "ord"; await merchantView();
}
function ordersHTML(){
  if(!ORDERS.length) return '<div class="card" style="margin-top:12px"><p class="sub">ما في طلبيات بعد. اختر منتجاً من الكتالوج وأنشئ أول طلبية.</p></div>';
  return ORDERS.map(o => {
    const st = OSTEP[o.status], tot = itemsTotal(o) + Number(o.delivery_fee);
    return '<div class="card" style="margin-top:12px"><div class="row"><b>#' + o.id + ' · ' + esc(o.customer_name) + '</b><span class="st ' + (o.status === "delivered" ? "g" : "") + '">' + OST[o.status] + '</span></div>' +
    '<div class="sub">' + o.order_items.map(i => esc(i.products ? i.products.name : "منتج") + ' × ' + i.qty).join("، ") + ' · ' + esc(o.city) + '</div>' +
    (st >= 0 ? '<div class="steps">' + [0, 1, 2, 3].map(i => '<i class="' + (i <= st ? "on" : "") + '"></i>').join("") + '</div>' : '') +
    (o.status === "confirmed" ? '<div class="sub">' + (o.order_items.every(i => i.prep === "ready") ? "✅ المورد جهّز البضاعة، بانتظار شركة التوصيل" : "⏳ بانتظار المورد يأكّد جهوزية البضاعة") + '</div>' : '') +
    (o.status === "cancelled" && o.cancel_note ? '' : '') +
    '<div class="row"><span>يدفع الزبون عند الاستلام</span><b>' + money(tot) + '</b></div>' +
    '<div class="row"><span class="mg">ربحك ' + money(orderProfit(o)) + '</span><span style="display:flex;gap:8px">' + ((o.status === "new" || o.status === "confirmed") ? '<button class="btn ghost" onclick="editOrder(' + o.id + ',\'m\')">تعديل</button>' : '') + (o.status === "new" ? '<button class="btn" onclick="confirmOrder(' + o.id + ')">تأكيد الطلبية</button>' : '') + '</span></div>' +
    ((o.status === "new" || o.status === "confirmed") ? '<button class="btn ghost full" style="margin-top:8px" onclick="cancelOrder(' + o.id + ')">إلغاء الطلبية</button>' : '') +
    (o.status === "delivered" && !(RET[o.id] && RET[o.id].status !== "rejected") ? '<button class="btn ghost full" style="margin-top:8px" onclick="returnForm(' + o.id + ')">طلب إرجاع / تبديل</button>' : '') +
    (o.status === "cancelled" && o.cancel_note ? '<div class="sub">سبب الإلغاء: ' + esc(o.cancel_note) + '</div>' : '') + retLine(o) + '</div>';
  }).join("") + '<p class="sub" style="margin-top:12px">بعد التأكيد، المورد بيجهّز البضاعة وبعدها الإدارة بتسلّمها لشركة التوصيل.</p>';
}
async function confirmOrder(id){
  const { error } = await sb.rpc("confirm_order", { o_id: id });
  if(error) return alert(error.message);
  if(await loadOrders()) drawMerchant();
}
function tierCard(who){
  if(!PROG) return '';
  const T = th(), n = PROG.pieces, cur = PROG.tier, i = TORD.indexOf(cur), nx = TORD[i + 1];
  const lab = who === "m" ? "قطعة بعتها (مسلّمة)" : "قطعة أضفتها (متوفرة + مباعة)";
  const bar = nx ? Math.min(100, Math.round((n - (i ? T[cur] : 0)) / (T[nx] - (i ? T[cur] : 0)) * 100)) : 100;
  return '<div class="card" style="margin-top:12px"><div class="row"><b>مستواك: ' + TIER[cur] + '</b><span class="st g">' + n + ' ' + (who === "m" ? "قطعة" : "قطعة") + '</span></div><div class="sub">' + lab + '. المستوى تراكمي وبدون مدة زمنية.</div>' +
    '<div style="background:var(--ln);border-radius:8px;height:10px;margin:10px 0"><div style="background:var(--pri);height:10px;border-radius:8px;width:' + bar + '%"></div></div>' +
    (nx ? '<div class="sub">باقي ' + (T[nx] - n) + ' قطعة للوصول لمستوى ' + TIER[nx] + '</div>' : '<div class="sub">وصلت لأعلى مستوى 🎉</div>') +
    TORD.slice(1).map(k => '<div class="row"><span ' + (k === cur ? 'style="font-weight:700;color:var(--pri)"' : 'class="sub"') + '>' + TIER[k] + (k === "elite" ? " (" + T[k] + "+)" : " (من " + T[k] + ")") + '</span><span>' + (n >= T[k] ? "✅" : "") + '</span></div>').join("") + '</div>';
}
function archiveM(){
  const L = ORDERS.filter(o => o.status === "delivered").sort((a, b) => b.id - a.id);
  return '<div class="card" style="margin-top:12px"><b>أرشيف المبيعات (' + L.length + ')</b>' + (L.length ? L.map(o => '<div class="row" style="border-top:1px solid var(--ln);padding-top:8px;margin-top:8px"><span>#' + o.id + ' · ' + o.order_items.map(i => esc(i.products ? i.products.name : "") + ' × ' + i.qty).join("، ") + '<div class="sub">' + (o.delivered_at ? new Date(o.delivered_at).toLocaleDateString("en-GB") : new Date(o.created_at).toLocaleDateString("en-GB")) + (o.cod_received ? " · تمت التسوية" : " · بانتظار التسوية") + '</div></span><b class="mg">' + money(orderProfit(o)) + '</b></div>').join("") : '<p class="sub">ما في مبيعات مسلّمة بعد.</p>') + '</div>';
}
function archiveS(){
  const g = {}; SO.filter(r => r.status === "delivered").forEach(r => { (g[r.order_id] = g[r.order_id] || []).push(r); });
  const ids = Object.keys(g).sort((a, b) => b - a);
  return '<div class="card" style="margin-top:12px"><b>أرشيف المبيعات (' + ids.length + ')</b>' + (ids.length ? ids.map(id => { const L = g[id], v = L.reduce((a, r) => a + r.wholesale_price * r.qty, 0) * (1 - EXITP / 100); return '<div class="row" style="border-top:1px solid var(--ln);padding-top:8px;margin-top:8px"><span>#' + id + ' · ' + L.map(r => esc(r.product_name) + ' × ' + r.qty).join("، ") + '<div class="sub">' + (L[0].cod_received ? "تمت التسوية" : "بانتظار التسوية") + '</div></span><b class="mg">' + money(v) + '</b></div>'; }).join("") : '<p class="sub">ما في مبيعات مسلّمة بعد.</p>') + '</div>';
}
const HB = (t, b) => '<div class="card" style="margin-top:12px"><b>' + t + '</b><div class="desc" style="margin-top:6px">' + b + '</div></div>';
function helpM(){
  const T = th();
  return HB("🔄 كيف تشتغل المنصة؟", "المنصة مخزن إلكتروني: البضاعة بتضل عند المورد، وإنت بتختار منتجات من الكتالوج وبتبيعها على صفحاتك أو لزبائنك، وإحنا بنتولى التجهيز والتوصيل وتحصيل المبلغ ودفع أرباحك.") +
    HB("🛒 خطوات الطلبية", "1) اختار المنتج وسجّل طلبية بياناتها: اسم الزبون وجواله ومدينته وعنوانه.<br>2) أكّد الطلبية لما تتأكد من الزبون.<br>3) المورد بيجهّز البضاعة وبيأكد جهوزيتها.<br>4) الإدارة بتسلّمها لشركة التوصيل، وبتشوف السائق والموعد من تبويب 🚚 التوصيل.<br>5) الزبون بيدفع كاش عند الاستلام، وبعد التسوية بينضاف ربحك لرصيدك.") +
    HB("💰 الأسعار وربحك", "كل منتج إله «سعر الجملة» (سعرك إنت) و«سعر بيع مقترح». إنت بتحدد سعر البيع للزبون بنفسك، بشرط ما يكون أقل من سعر الجملة. ربحك = سعر البيع − سعر الجملة. بعض المنتجات عليها عرض كمية (مثلاً 3 بسعر أقل)، وبينحسب تلقائياً لما تطلب الكمية.") +
    HB("🚚 رسوم التوصيل", "الداخل " + money(FEES.israel) + " والضفة " + money(FEES.west_bank) + ". بتنضاف على الزبون وبتنحسب ضمن المبلغ اللي بيدفعه عند الاستلام.") +
    HB("↩️ الإلغاء والإرجاع", "بتقدر تعدّل أو تلغي الطلبية قبل ما تتسلّم لشركة التوصيل. بعد التسليم، الإرجاع بيكون تبديل بس خلال المدة المسموحة. الطرف المخطئ هو اللي بيتحمل التكلفة، ولو الزبون غيّر رأيه بيدفع هو التوصيل.") +
    HB("🏅 المستويات", "مستواك بيتحدد بعدد القطع اللي بعتها (المسلّمة)، بشكل تراكمي وبدون مدة زمنية: برونزي من " + T.bronze + "، فضي " + T.silver + "، ذهبي " + T.gold + "، ألماسي " + T.diamond + "، والنخبة " + T.elite + "+. بتشوف تقدّمك ورصيدك وأرشيف مبيعاتك دايماً من تبويب «الأرباح».");
}
function helpS(){
  const T = th();
  return HB("🔄 كيف تشتغل المنصة؟", "بضاعتك بتضل عندك، وإنت بتضيفها للمنصة بسعر الجملة. التجار بيبيعوها، وإحنا بنتولى التوصيل وتحصيل المبلغ ودفع مستحقاتك.") +
    HB("📦 كيف تقسّم منتجاتك وكمياتها", "• الحد الأقصى <b>100 قطعة لكل منتج</b>.<br>• كل لون أو مقاس أو نوع بيكون منتج لحاله، مثلاً «عدسات بني» و«عدسات رمادي» منتجين منفصلين، وكل واحد حتى 100 قطعة.<br>• إذا عندك كمية أكبر، أضف المنتج أكثر من مرة وقسّم الكمية.<br>• لما المخزون يخلص حدّثه من «منتجاتي».<br>• حط صور واضحة ووصف كامل، تقدر تستخدم زر ✨ التعبئة التلقائية بالتصوير.") +
    HB("💰 التسعير", "إنت بتحط فقط <b>سعر القطعة الواحدة</b> وإذا بدك <b>سعر كمية</b> (مثلاً 3 قطع بسعر أقل). الإدارة بتضيف ربح المنصة وبتحدد سعر التاجر وسعر البيع للزبون. ما في عمولة بتنخصم من سعرك، بتستلم سعرك كامل.") +
    HB("🛒 خطوات الطلب", "1) التاجر بيأكد الطلب وبيوصلك إشعار بتبويب «الطلبات الواردة».<br>2) جهّز البضاعة واضغط <b>✅ جاهز للتسليم</b>. إذا مش متوفرة اضغط «غير متوفر» وبتنلغي الطلبية.<br>3) شركة التوصيل بتستلم منك، وبتشوف السائق والموعد بتبويب 🚚 التوصيل.<br>4) بعد التسليم والتسوية بيتسجل مستحقك برصيدك والإدارة بتدفعه لك.") +
    HB("🏅 المستويات", "مستواك بيتحدد بعدد القطع اللي أضفتها (المتوفرة + اللي انباعت)، بشكل تراكمي وبدون مدة زمنية: برونزي من " + T.bronze + "، فضي " + T.silver + "، ذهبي " + T.gold + "، ألماسي " + T.diamond + "، والنخبة " + T.elite + "+. بتشوف تقدّمك ورصيدك وأرشيف مبيعاتك دايماً من تبويب «المستحقات».");
}
function profitHTML(){
  let done = 0, wait = 0, n = 0;
  ORDERS.forEach(o => { if(o.status === "cancelled") return; n++; (o.status === "delivered" ? done += orderProfit(o) : wait += orderProfit(o)); });
  return '<div class="card" style="margin-top:12px"><div class="sub">أرباح محقّقة (طلبيات مسلّمة)</div><div style="font-size:30px;font-weight:700" class="mg">' + money(done) + '</div><div class="row" style="margin-top:8px"><span class="sub">أرباح معلّقة حتى التسليم</span><b>' + money(wait) + '</b></div><div class="row"><span class="sub">عدد الطلبيات</span><b>' + n + '</b></div></div>' +
  balHTML(MBAL) + payListHTML(MPAY) +
  tierCard("m") + archiveM();
}

// ===== تعديل الطلبية =====
let EO = null, EMODE = "m";
function editOrder(id, mode){
  PG = { k: "edo:" + mode + id, f: () => editOrder(id, mode) };
  EMODE = mode; EO = (mode === "a" ? AD.orders : ORDERS).find(o => o.id === id); if(!EO) return;
  const full = mode === "m" && EO.status === "new", one = EO.order_items.length === 1, it = EO.order_items[0];
  show(hdr() + '<div class="wrap narrow"><div style="margin-top:14px"><button class="btn ghost" onclick="goBack()" data-x="' + (mode === "a" ? "a" : "m") + '">رجوع</button></div><h1>تعديل الطلبية #' + id + '</h1><div class="card">' +
  '<div class="two"><div><label for="en">اسم الزبون</label><input id="en" value="' + esc(EO.customer_name) + '"></div><div><label for="ep">جوال الزبون</label><input id="ep" type="tel" inputmode="tel" value="' + esc(EO.customer_phone) + '"></div>' +
  '<div><label for="ec">المدينة</label><input id="ec" value="' + esc(EO.city) + '"></div>' +
  (full ? '<div><label for="ea">المنطقة</label><select id="ea" onchange="updE()"><option value="west_bank"' + (EO.area === "west_bank" ? " selected" : "") + '>الضفة الغربية</option><option value="israel"' + (EO.area === "israel" ? " selected" : "") + '>الداخل</option></select></div>' : '<div></div>') + '</div>' +
  '<label for="ead">العنوان بالتفصيل</label><input id="ead" value="' + esc(EO.address) + '">' +
  (full && one ? '<div class="two"><div><label for="eq">الكمية</label><input id="eq" type="number" min="1" value="' + it.qty + '" oninput="updE()"></div><div><label for="es">سعر بيع القطعة (₪)</label><input id="es" type="number" min="0" value="' + it.sale_price + '" oninput="updE()"></div></div><div class="card" style="background:var(--bg);margin:12px 0 0"><label for="et" style="margin-top:0">أو: سعر البيع للكمية كلها (₪)</label><input id="et" type="number" inputmode="numeric" step="1" oninput="fromTot(\'eq\',\'es\',\'et\',updE)" onblur="updE()"></div>' : '') +
  (full ? '<div class="card" style="margin:12px 0 0;background:var(--bg)" id="sum"></div>' : '<p class="sub">بعد التأكيد بتقدر تعدّل بيانات الزبون والعنوان فقط. الكمية والسعر والمنطقة بتتعدّل قبل التأكيد.</p>') +
  '<div class="out" id="err"></div><button class="btn full" id="go" onclick="saveEdit()">حفظ التعديل</button></div></div>');
  if(full) updE();
}
function updE(){
  if($("et")) syncTot("eq", "es", "et");
  const it = EO.order_items[0], one = EO.order_items.length === 1, fee = FEES[$("ea").value] || 0;
  const q = one ? Math.max(1, Math.floor(+$("eq").value) || 1) : 0, p = one ? RI($("es").value) : 0;
  const tot = one ? q * p : itemsTotal(EO), prof = one ? Math.round((p * q - (it.products && it.products.wholesale_price != null ? whTotal(it.products, q) : ic(it) * q)) * 100) / 100 : orderProfit(EO);
  $("sum").innerHTML = '<div class="row"><span>ثمن المنتجات</span><b>' + money(tot) + '</b></div><div class="row"><span>رسوم التوصيل</span><b>' + money(fee) + '</b></div><div class="row"><span>يدفع الزبون عند الاستلام</span><b>' + money(tot + fee) + '</b></div><div class="row"><span>ربحك</span><b class="mg">' + money(prof) + '</b></div>';
}
async function saveEdit(){
  const g = id => $(id).value.trim();
  if(!g("en") || !g("ec") || !g("ead")) return setErr("اكتب اسم الزبون والمدينة والعنوان.");
  if(g("ep").replace(/\D/g, "").length < 9) return setErr("جوال الزبون لازم يكون 9 أرقام على الأقل.");
  const a = { o_id: EO.id, p_name: g("en"), p_phone: g("ep"), p_city: g("ec"), p_address: g("ead") };
  if($("ea")) a.p_area = $("ea").value;
  if($("eq")){
    a.p_qty = Math.floor(+$("eq").value); a.p_price = RI($("es").value);
    if(!(a.p_qty >= 1)) return setErr("الكمية غير صحيحة.");
    const i0 = EO.order_items[0], need = i0.products && i0.products.wholesale_price != null ? whTotal(i0.products, a.p_qty) : ic(i0) * a.p_qty;
    if(a.p_price * a.p_qty < need - 0.005) return setErr("سعر البيع أقل من سعر الجملة لكميتك (" + money(Math.ceil(need / a.p_qty * 100) / 100) + " للقطعة). ارفع السعر.");
  }
  $("go").disabled = true;
  const { error } = await sb.rpc("update_order", a);
  if(error){ $("go").disabled = false; return setErr(error.code === "PGRST202" ? "نفّذ ملف SQL الخاص بتعديل الطلبية أولاً بـSupabase." : error.message); }
  if(EMODE === "a") adminView(); else { MTAB = "ord"; await merchantView(); }
}

// ===== المورد =====
window.__p1=1;
