// ===== سلة المشتريات (للتاجر) =====
let CART = [], CARTK = "", CUST = {};
function loadCart(){
  CARTK = "tj_cart_" + ME.id;
  try{ CART = JSON.parse(localStorage.getItem(CARTK) || "[]"); }catch(e){ CART = []; }
  CART = CART.filter(l => PRODUCTS.some(p => p.id === l.pid && p.stock > 0)).map(l => { const x = PRODUCTS.find(p => p.id === l.pid); l.qty = Math.max(1, Math.min(x.stock, l.qty | 0 || 1)); return l; });
}
function saveCart(){ try{ localStorage.setItem(CARTK, JSON.stringify(CART)); }catch(e){} }
function toast(t){
  const d = document.createElement("div"); d.textContent = t;
  d.style.cssText = "position:fixed;bottom:28px;left:50%;transform:translateX(-50%);background:#0f5c4d;color:#fff;padding:10px 20px;border-radius:99px;z-index:9999;font-weight:600;max-width:90%;text-align:center";
  document.body.appendChild(d); setTimeout(() => d.remove(), 1800);
}
function cartBadge(){
  const b = document.querySelector('.bnav button[onclick*="\'cart\'"]'); if(!b) return;
  let d = b.querySelector(".bd");
  if(CART.length){ if(!d){ d = document.createElement("span"); d.className = "bd"; b.appendChild(d); } d.textContent = CART.length; } else if(d) d.remove();
}
const minPrice = (x, q) => Math.ceil(whTotal(x, q) / q);
function addCart(pid, qty, price){
  const x = PRODUCTS.find(p => p.id === pid); if(!x || x.stock < 1) return;
  const l = CART.find(c => c.pid === pid);
  if(l){ l.qty = Math.min(x.stock, l.qty + (qty || 1)); }
  else { const q = Math.min(x.stock, Math.max(1, qty || 1)); CART.push({ pid: pid, qty: q, price: Math.max(price || RI(x.suggested_price), minPrice(x, q)), sel: true }); }
  saveCart(); cartBadge(); toast("🛒 انضافت للسلة (" + CART.length + " منتج)");
}
function addFromForm(){ const v = ov(); addCart(CUR.id, v.qty, v.price); }
function cartHTML(){
  if(!CART.length) return '<div class="card" style="margin-top:12px"><p class="sub">السلة فاضية. أضف منتجات من الكتالوج بزر 🛒 أضف للسلة.</p><button class="btn full" onclick="MTAB=\'cat\';drawMerchant()">تصفّح الكتالوج</button></div>';
  return '<div class="sub" style="margin-top:12px">علّم ✔ على اللي بدك تأكده هلأ. اللي ما علّمته بيضل بالسلة لوقت ثاني.</div>' +
    CART.map((l, i) => cartLine(l, i)).join("") + cartCheckout();
}
function lineInfo(l){
  const x = PRODUCTS.find(p => p.id === l.pid), wh = whTotal(x, l.qty), tot = l.qty * l.price, pf = tot - wh;
  return '<div class="row"><span>سعر الجملة عليك</span><b>' + money(wh) + '</b></div><div class="row"><span>ربحك</span><b class="' + (pf < 0 ? "" : "mg") + '" style="' + (pf < 0 ? "color:var(--bad)" : "") + '">' + money(pf) + '</b></div>' +
    (pf < -0.005 ? '<div class="out">سعر البيع أقل من سعر الجملة. ارفع السعر (الأدنى ' + money(minPrice(x, l.qty)) + ' للقطعة).</div>' : '');
}
function cartLine(l, i){
  const x = PRODUCTS.find(p => p.id === l.pid), cat = x.categories ? x.categories.name : "";
  return '<div class="card" style="margin-top:10px"><div style="display:flex;gap:10px;align-items:center;justify-content:space-between">' +
    '<label style="display:flex;gap:10px;align-items:center;margin:0;flex:1;cursor:pointer"><input type="checkbox" id="ks' + i + '" style="width:24px;height:24px;flex:none" ' + (l.sel ? "checked" : "") + ' onchange="cartSel(' + i + ')"><span style="width:44px;height:44px;flex:none;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:8px;background:var(--bg)">' + thumb(x, cat) + '</span><b>' + esc(x.name) + '</b></label>' +
    '<button class="btn ghost" style="padding:4px 12px;flex:none" onclick="cartDel(' + i + ')" aria-label="حذف من السلة">🗑</button></div>' +
    '<div class="two" style="margin-top:8px"><div><label for="kq' + i + '">الكمية (المتوفر ' + x.stock + ')</label><input id="kq' + i + '" type="number" inputmode="numeric" min="1" max="' + x.stock + '" value="' + l.qty + '" oninput="cartEdit(' + i + ',\'q\')"></div>' +
    '<div><label for="kp' + i + '">سعر بيع القطعة (₪)</label><input id="kp' + i + '" type="number" inputmode="numeric" value="' + l.price + '" oninput="cartEdit(' + i + ',\'p\')"></div>' +
    '<div><label for="kt' + i + '">أو سعر الكمية كلها (₪)</label><input id="kt' + i + '" type="number" inputmode="numeric" value="' + (l.qty * l.price) + '" oninput="cartEdit(' + i + ',\'t\')"></div></div>' +
    '<div id="kl' + i + '" style="margin-top:6px">' + lineInfo(l) + '</div></div>';
}
function cartEdit(i, k){
  const l = CART[i], x = PRODUCTS.find(p => p.id === l.pid);
  let q = Math.max(1, Math.floor(+$("kq" + i).value) || 1);
  if(q > x.stock){ q = x.stock; $("kq" + i).value = q; }
  if(k === "t"){ const t = +$("kt" + i).value || 0; if(t > 0) l.price = Math.max(1, Math.round(t / q)); }
  else if(k === "p"){ l.price = RI($("kp" + i).value); }
  l.qty = q;
  if(k !== "p") $("kp" + i).value = l.price;
  if(k !== "t") $("kt" + i).value = l.price > 0 ? l.qty * l.price : "";
  $("kl" + i).innerHTML = lineInfo(l);
  saveCart(); cartSum();
}
function cartSel(i){ CART[i].sel = $("ks" + i).checked; saveCart(); cartSum(); }
function cartDel(i){ custSave(); CART.splice(i, 1); saveCart(); drawMerchant(); }
function custSave(){ const g = id => ($(id) ? $(id).value : ""); CUST = { n: g("kn"), p: g("kp"), a: g("ka"), c: g("kc"), d: g("kad") }; }
function cartCheckout(){
  const c = CUST;
  return '<div class="card" style="margin-top:14px"><h2 style="margin-top:0">بيانات الزبون</h2><div class="two"><div><label for="kn">اسم الزبون</label><input id="kn" value="' + esc(c.n || "") + '" oninput="custSave()"></div><div><label for="kp">جوال الزبون</label><input id="kp" type="tel" inputmode="tel" value="' + esc(c.p || "") + '" oninput="custSave()"></div>' +
    '<div><label for="ka">المنطقة</label><select id="ka" onchange="custSave();cartSum()"><option value="west_bank"' + (c.a === "west_bank" ? " selected" : "") + '>الضفة الغربية</option><option value="israel"' + (c.a === "israel" ? " selected" : "") + '>الداخل</option></select></div><div><label for="kc">المدينة</label><input id="kc" value="' + esc(c.c || "") + '" oninput="custSave()"></div></div>' +
    '<label for="kad">العنوان بالتفصيل</label><input id="kad" value="' + esc(c.d || "") + '" oninput="custSave()">' +
    '<div class="card" style="background:var(--bg);margin:12px 0 0" id="ksum"></div><div class="out" id="kerr"></div><button class="btn full" id="kgo" style="margin-top:8px" onclick="cartConfirm()">✅ تأكيد المحدد</button></div>';
}
function cartSum(){
  const el = $("ksum"); if(!el) return;
  const sel = CART.filter(l => l.sel), area = $("ka") ? $("ka").value : "west_bank", fee = sel.length ? (FEES[area] || 0) : 0;
  let items = 0, wh = 0;
  sel.forEach(l => { const x = PRODUCTS.find(p => p.id === l.pid); items += l.qty * l.price; wh += whTotal(x, l.qty); });
  el.innerHTML = '<div class="row"><span>المحدد للتأكيد</span><b>' + sel.length + ' من ' + CART.length + '</b></div><div class="row"><span>ثمن المنتجات</span><b>' + money(items) + '</b></div><div class="row"><span>رسوم التوصيل</span><b>' + money(fee) + '</b></div>' +
    '<div class="row"><span>يدفع الزبون عند الاستلام</span><b>' + money(items + fee) + '</b></div><div class="row"><span>سعر الجملة عليك</span><b>' + money(wh) + '</b></div><div class="row"><span>ربحك</span><b class="mg">' + money(items - wh) + '</b></div>';
  const b = $("kgo"); if(b) b.textContent = "✅ تأكيد المحدد (" + sel.length + ")";
}
async function cartConfirm(){
  const g = id => $(id).value.trim(), err = t => { $("kerr").textContent = t; };
  const sel = CART.filter(l => l.sel);
  if(!sel.length) return err("علّم منتج واحد على الأقل للتأكيد.");
  if(!g("kn") || !g("kc") || !g("kad")) return err("اكتب اسم الزبون والمدينة والعنوان.");
  if(g("kp").replace(/\D/g, "").length < 9) return err("جوال الزبون لازم يكون 9 أرقام على الأقل.");
  for(const l of sel){
    const x = PRODUCTS.find(p => p.id === l.pid);
    if(l.qty > x.stock) return err("«" + x.name + "»: المتوفر " + x.stock + " فقط.");
    if(l.price * l.qty < whTotal(x, l.qty) - 0.005) return err("«" + x.name + "»: سعر البيع أقل من سعر الجملة. ارفعه.");
  }
  $("kgo").disabled = true;
  const { error } = await sb.rpc("create_order", { p_customer_name: g("kn"), p_customer_phone: g("kp"), p_area: $("ka").value, p_city: g("kc"), p_address: g("kad"), p_items: sel.map(l => ({ product_id: l.pid, qty: l.qty, sale_price: l.price })) });
  if(error){ $("kgo").disabled = false; return err(error.message); }
  CART = CART.filter(l => !l.sel); saveCart(); CUST = {}; MTAB = "ord"; await merchantView();
}
function cartDlg(pid){
  const x = PRODUCTS.find(p => p.id === pid); if(!x || x.stock < 1) return;
  const o = $("qd"); if(o) o.remove();
  const d = document.createElement("div"); d.id = "qd";
  d.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:9998;display:flex;align-items:flex-end;justify-content:center";
  d.onclick = e => { if(e.target === d) d.remove(); };
  d.innerHTML = '<div style="background:#fff;width:100%;max-width:480px;border-radius:16px 16px 0 0;padding:18px 18px 26px;direction:rtl"><b style="font-size:17px">' + esc(x.name) + '</b><div class="sub">المتوفر: ' + x.stock + ' قطعة' + (x.offer_qty ? ' · 🔥 ' + esc(offerTxt(x, true)) : '') + '</div>' +
    '<label style="margin-top:12px">كم قطعة بدك تضيف؟</label><div style="display:flex;gap:8px;align-items:center"><button class="btn ghost" style="width:52px;font-size:22px;padding:6px 0" onclick="qdStep(-1,' + pid + ')">−</button><input id="qdn" type="number" inputmode="numeric" min="1" max="' + x.stock + '" value="1" style="text-align:center;font-size:20px" oninput="qdUpd(' + pid + ')"><button class="btn ghost" style="width:52px;font-size:22px;padding:6px 0" onclick="qdStep(1,' + pid + ')">+</button></div>' +
    '<div class="card" style="background:var(--bg);margin:12px 0 0" id="qdi"></div>' +
    '<button class="btn full" style="margin-top:12px" id="qdgo" onclick="qdAdd(' + pid + ')">🛒 أضف للسلة</button><button class="btn ghost full" style="margin-top:8px" onclick="$(\'qd\').remove()">إلغاء</button></div>';
  document.body.appendChild(d); qdUpd(pid);
}
function qdQty(x){ return Math.max(1, Math.min(x.stock, Math.floor(+$("qdn").value) || 1)); }
function qdStep(dl, pid){ const x = PRODUCTS.find(p => p.id === pid); $("qdn").value = Math.max(1, Math.min(x.stock, qdQty(x) + dl)); qdUpd(pid); }
function qdUpd(pid){
  const x = PRODUCTS.find(p => p.id === pid), q = qdQty(x);
  $("qdi").innerHTML = '<div class="row"><span>سعر الجملة للقطعة</span><b>' + money(whUnit(x, q)) + '</b></div><div class="row"><span>إجمالي الجملة عليك</span><b>' + money(whTotal(x, q)) + '</b></div><div class="row"><span>بيع مقترح للقطعة</span><b>' + money(x.suggested_price) + '</b></div>';
  $("qdgo").textContent = "🛒 أضف " + q + " للسلة";
}
function qdAdd(pid){ const x = PRODUCTS.find(p => p.id === pid), q = qdQty(x); $("qd").remove(); addCart(pid, q); }
// ===== منتقي التصنيفات بمجموعات وبحث =====
const CATGROUPS = [
  ["🧱","مواد بناء وورش",["مواد بناء ودهانات","بلاط وسيراميك ولواصق","عزل ومواد إنشائية","سباكة وصحيات","كهرباء وتمديدات","أبواب ونوافذ وأقفال","عدد يدوية وكهربائية","مستلزمات ورش ولحام","أدوات وعدّة","معدات صناعية وورش"]],
  ["⚙️","معدات",["أدوات وعدّة","معدات صناعية وورش","طاقة شمسية وبطاريات","أمن وكاميرات مراقبة","مستلزمات محلات وتغليف","تخييم وشواء ورحلات"]],
  ["💍","إكسسوارات",["إكسسوارات ومجوهرات","نظارات","حقائب","هواتف وإكسسوارات","ساعات ذكية وأجهزة قابلة للارتداء","إكسسوارات وقطع غيار سيارات"]],
  ["👕","ملابس وأحذية",["ملابس","ملابس رجالية","ملابس نسائية","ملابس أطفال","أحذية","ملابس رياضية","ملابس داخلية ونوم","حقائب"]],
  ["📱","إلكترونيات",["إلكترونيات","هواتف وإكسسوارات","كمبيوتر ولابتوب","كاميرات وتصوير","ألعاب فيديو","سماعات وصوتيات","ساعات ذكية وأجهزة قابلة للارتداء","أجهزة مكتبية وطابعات","طاقة شمسية وبطاريات","أمن وكاميرات مراقبة"]],
  ["🏠","بيت ومطبخ وأثاث",["منزل","أثاث","مطبخ وأدوات الطهي","أجهزة كهربائية منزلية","إضاءة","ديكور وتحف","مفروشات وسجاد وستائر","أدوات تنظيف ومنظفات"]],
  ["🧴","عناية وجمال وصحة",["عناية","عناية بالبشرة","عناية بالشعر","مكياج","عطور","عدسات ومستلزمات العيون","صحة ولياقة ومكملات","مستلزمات صحية"]],
  ["🧸","أطفال وألعاب وقرطاسية",["أطفال ورضّع","ألعاب","قرطاسية ومستلزمات مدرسية","كتب","هدايا ومناسبات","حِرف ويدويات"]],
  ["🚗","سيارات ورياضة وحيوانات",["إكسسوارات وقطع غيار سيارات","دراجات وسكوترات","رياضة ولياقة","ملابس رياضية","حيوانات أليفة"]],
  ["🍫","مواد غذائية",["مواد غذائية","قهوة وشاي وبهارات","حلويات ومكسّرات","عطارة ومنتجات طبيعية"]]
];
function catGroups(items){
  const by = {}; items.forEach(x => { by[x.name] = x; });
  const used = new Set(), out = [];
  CATGROUPS.forEach(g => { const li = g[2].map(n => by[n]).filter(Boolean); li.forEach(x => used.add(x.name)); if(li.length) out.push({ icon: g[0], name: g[1], items: li }); });
  const rest = items.filter(x => !used.has(x.name)); if(rest.length) out.push({ icon: "✨", name: "أخرى", items: rest });
  return out;
}
let CPK = { items: [], cb: null, open: -1, host: null };
function cpTree(){
  const q = normAr((($("cpq") || {}).value || "").trim()), it = CPK.items;
  const row = x => '<button type="button" class="cpr" onclick="cpPick(' + x.id + ')"><span style="font-size:22px">' + (x.icon || "📦") + '</span><b style="flex:1;text-align:right">' + esc(x.name) + '</b>' + (x.n != null ? '<span class="sub">' + x.n + '</span>' : '') + '</button>';
  if(q){ const r = it.filter(x => normAr(x.name).includes(q)); return r.length ? r.map(row).join("") : '<p class="sub">ما لقيت تصنيف بهالاسم.</p>'; }
  return catGroups(it).map((g, i) => '<div class="cpg"><button type="button" class="cph' + (CPK.open === i ? " op" : "") + '" onclick="cpTog(' + i + ')"><span style="font-size:22px">' + g.icon + '</span><b style="flex:1;text-align:right">' + esc(g.name) + '</b><span class="sub">' + g.items.length + '</span><span>' + (CPK.open === i ? "▴" : "▾") + '</span></button>' + (CPK.open === i ? '<div class="cpb">' + g.items.map(row).join("") + '</div>' : '') + '</div>').join("");
}
function cpDraw(){ const el = $("cpl"); if(el) el.innerHTML = cpTree(); }
function cpTog(i){ CPK.open = CPK.open === i ? -1 : i; cpDraw(); }
function cpPick(id){
  const x = CPK.items.find(i => i.id === id), cb = CPK.cb;
  if(CPK.host){ const h = $(CPK.host); if(h){ h.hidden = true; h.innerHTML = ""; } } else { const o = $("cp"); if(o) o.remove(); }
  if(x && cb) cb(x);
}
function cpOpen(items, cb, title){
  const o = $("cp"); if(o) o.remove();
  CPK = { items: items, cb: cb, open: -1, host: null };
  const d = document.createElement("div"); d.id = "cp";
  d.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:9998;display:flex;align-items:flex-end;justify-content:center";
  d.onclick = e => { if(e.target === d) d.remove(); };
  d.innerHTML = '<div style="background:var(--sf);color:var(--ink);width:100%;max-width:560px;height:80vh;border-radius:16px 16px 0 0;padding:14px 14px 0;direction:rtl;display:flex;flex-direction:column"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">' + esc(title || "اختر التصنيف") + '</b><button type="button" class="btn ghost" style="padding:4px 14px" onclick="$(\'cp\').remove()">✕</button></div>' +
    '<input id="cpq" placeholder="🔍 ابحث عن تصنيف..." oninput="cpDraw()" style="margin:10px 0"><div id="cpl" style="overflow-y:auto;flex:1;padding-bottom:24px"></div></div>';
  document.body.appendChild(d); cpDraw();
}
function cpInline(host, items, cb){
  const h = $(host); if(!h) return;
  if(!h.hidden && h.innerHTML){ h.hidden = true; h.innerHTML = ""; return; }
  CPK = { items: items, cb: cb, open: -1, host: host };
  h.hidden = false; h.innerHTML = '<input id="cpq" placeholder="🔍 ابحث عن تصنيف..." oninput="cpDraw()" style="margin:8px 0"><div id="cpl" class="cpbox"></div>'; cpDraw();
}
function supCatPick(){ cpInline("scp", SCATS.map(c => ({ id: c.id, name: c.name, icon: c.icon })), x => catSet(x.id)); }
function catSet(id){
  const s = $("sc"); if(!s) return; s.value = String(id);
  const c = SCATS.find(x => x.id === +id), b = $("scb");
  if(b) b.textContent = c ? ((c.icon || "") + " " + c.name + "  ▾") : "اختر التصنيف ▾";
  if($("accs2")) accSum();
}
// ===== الإشعارات (الجرس) =====
let NOTIFS = [], NLAST = 0, NTIMER = null;
function bellHTML(){
  const n = NOTIFS.filter(x => !x.read).length;
  return '<button class="btn ghost" style="padding:5px 12px;position:relative" onclick="notifOpen()">🔔' + (n ? '<span style="position:absolute;top:-7px;left:-5px;background:#d33;color:#fff;border-radius:99px;font-size:11px;padding:1px 6px;font-weight:700">' + (n > 9 ? "9+" : n) + '</span>' : '') + '</button>';
}
function bellRefresh(){
  const b = $("bellw"); if(b) b.innerHTML = bellHTML();
  const n = NOTIFS.filter(x => !x.read).length; document.title = (n ? "(" + n + ") " : "") + "Depolee";
  if($("nl")) notifDraw();
}
async function loadNotif(first){
  if(!ME) return;
  try{
    const r = await sb.from("notifications").select("*").order("id", { ascending: false }).limit(40);
    if(r.error || !r.data) return;
    const d = r.data, top = d.length ? d[0].id : 0;
    if(!first && top > NLAST && d.some(x => !x.read && x.id > NLAST)){ const nw = d.find(x => !x.read && x.id > NLAST); toast("🔔 " + nw.title); try{ navigator.vibrate && navigator.vibrate(180); }catch(e){} }
    NLAST = Math.max(NLAST, top); NOTIFS = d; bellRefresh();
  }catch(e){}
}
function startNotif(){
  if(NTIMER) return;
  NLAST = 0; loadNotif(true);
  NTIMER = setInterval(() => { if(!document.hidden) loadNotif(); }, 25000);
  document.addEventListener("visibilitychange", () => { if(!document.hidden) loadNotif(); });
}
function stopNotif(){ if(NTIMER){ clearInterval(NTIMER); NTIMER = null; } NOTIFS = []; NLAST = 0; }
function ntime(s){ const d = new Date(s), p = x => (x < 10 ? "0" : "") + x; return d.getDate() + "/" + (d.getMonth() + 1) + " " + p(d.getHours()) + ":" + p(d.getMinutes()); }
function notifOpen(){
  const o = $("np"); if(o) o.remove();
  const d = document.createElement("div"); d.id = "np";
  d.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:9998;display:flex;align-items:flex-end;justify-content:center";
  d.onclick = e => { if(e.target === d) d.remove(); };
  d.innerHTML = '<div style="background:#fff;width:100%;max-width:560px;height:80vh;border-radius:16px 16px 0 0;padding:14px 14px 0;direction:rtl;display:flex;flex-direction:column"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:18px">🔔 الإشعارات</b><span><button type="button" class="btn ghost" style="padding:4px 12px" onclick="notifAll()">تعليم الكل كمقروء</button> <button type="button" class="btn ghost" style="padding:4px 14px" onclick="$(\'np\').remove()">✕</button></span></div><div id="nl" style="overflow-y:auto;flex:1;padding:10px 0 24px"></div></div>';
  document.body.appendChild(d); notifDraw(); loadNotif();
}
function notifDraw(){
  const el = $("nl"); if(!el) return;
  el.innerHTML = NOTIFS.length ? NOTIFS.map(n => '<button type="button" class="card click" style="display:block;width:100%;margin:0 0 8px;font:inherit;color:inherit;text-align:right;' + (n.read ? '' : 'border-color:var(--pri);background:var(--okbg)') + '" onclick="notifGo(' + n.id + ')"><div style="display:flex;justify-content:space-between;gap:8px"><b>' + esc(n.title) + '</b><span class="sub" style="white-space:nowrap">' + ntime(n.created_at) + '</span></div>' + (n.body ? '<div class="sub">' + esc(n.body) + '</div>' : '') + '</button>').join("") : '<p class="sub">ما في إشعارات بعد.</p>';
}
async function notifAll(){
  NOTIFS.forEach(n => n.read = true); bellRefresh();
  await sb.from("notifications").update({ read: true }).eq("read", false);
}
async function notifGo(id){
  const n = NOTIFS.find(x => x.id === id); if(!n) return;
  if(!n.read){ n.read = true; sb.from("notifications").update({ read: true }).eq("id", id).then(() => {}); }
  const o = $("np"); if(o) o.remove(); bellRefresh();
  if(ME.role === "merchant"){ MTAB = n.kind === "pay" ? "pro" : "ord"; await merchantView(); }
  else if(ME.role === "supplier"){ STAB = n.kind === "product" ? "prd" : n.kind === "pay" ? "ear" : "ord"; await supplierView(); }
  else if(ME.role === "admin"){ AOPEN = n.ref_id && n.kind === "order" ? { t: "o", id: n.ref_id } : n.ref_id && n.kind === "product" ? { t: "p", id: n.ref_id } : null; await adminView(); }
}

// ===== الثيمات =====
const DEFAULT_THEME = "d1";
// [id, group, name, hb, hl, depo, pill, pillTxt, bg, card, ink, pri, onp, ok, lee, ht, dot]
const THEMES = [
 ["d1","داكن","أخضر داكن","#080c0b","#f2b84b","#3fc9a5","#18272b","#3fc9a5","#0f1a1d","#18272b","#e8efec","#4cc2a5","#06201a","#6fd18f","#ffffff","#ffffff","#f2b84b"],
 ["s1","داكن","كحلي مع ذهبي","#050a17","#d4a937","#d4a937","#111b3a","#d4a937","#0a1126","#111b3a","#e9ecf5","#d4a937","#0a1126","#e6c35a","#ffffff","#ffffff","#d4a937"],
 ["l6","فاتح","زهري","#3b0f2a","#ff7eb6","#ff7eb6","#4d1838","#ff7eb6","#fdf0f5","#ffffff","#2a1420","#d6336c","#ffffff","#1b7a43","#ffffff","#ffffff","#ff7eb6"],
 ["l3","فاتح","أسود وذهبي","#0a0a0a","#c9a227","#d9b648","#1c1c1c","#d9b648","#f5f3ee","#ffffff","#1a1a1a","#111111","#d9b648","#8a6d0f","#ffffff","#ffffff","#d9b648"]
];
function hexMix(a, b, t){ const p = h => [1,3,5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return "#" + x.map((v, i) => Math.round(v * t + y[i] * (1 - t)).toString(16).padStart(2, "0")).join(""); }
function hexLum(h){ const c = [1,3,5].map(i => parseInt(h.slice(i, i + 2), 16)); return (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000; }
function applyTheme(id){
  const t = THEMES.find(x => x[0] === id) || THEMES.find(x => x[0] === DEFAULT_THEME);
  const [, , , hb, hl, depo, pill, pillT, bg, card, ink, pri, onp, ok, lee, ht, dot] = t;
  const dark = hexLum(bg) < 128;
  const v = { "--bg": bg, "--sf": card, "--ink": ink, "--mut": hexMix(ink, bg, .62), "--ln": hexMix(ink, bg, .13), "--pri": pri, "--onp": onp,
    "--acc": dark ? hl : hexMix(hl, "#000000", .8), "--accbg": hexMix(hl, bg, .2), "--ok": ok, "--okbg": hexMix(ok, bg, .16), "--bad": dark ? "#ff8b78" : "#a8321f",
    "--hb": hb, "--hl": hl, "--depo": depo, "--hp": pill, "--hpt": pillT, "--lee": lee, "--ht": ht, "--dot": dot, "--hm": hexMix(ht, hb, .6) };
  const r = document.documentElement; Object.keys(v).forEach(k => r.style.setProperty(k, v[k]));
  r.style.colorScheme = dark ? "dark" : "light";
  const m = document.querySelector('meta[name="theme-color"]'); if(m) m.setAttribute("content", hb);
  try{ localStorage.setItem("dp_theme", t[0]); }catch(e){}
  return t[0];
}
function curTheme(){ let s = null; try{ s = localStorage.getItem("dp_theme"); }catch(e){} return THEMES.some(x => x[0] === s) ? s : DEFAULT_THEME; }
function logoSvg(h){ return '<svg viewBox="0 8 545 122" style="height:' + h + 'px;width:' + Math.round(h * 545 / 122) + 'px;display:block" role="img" aria-label="Depolee"><use href="#lg"/></svg>'; }
function themeBtn(){ return '<button class="btn ghost" style="padding:5px 9px" aria-label="الثيم" onclick="themeOpen()">🎨</button>'; }
function themeOpen(){
  const cur = curTheme(); let o = document.getElementById("thm"); if(o) o.remove();
  o = document.createElement("div"); o.id = "thm"; o.style.cssText = "position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center";
  o.onclick = e => { if(e.target === o) o.remove(); };
  const grp = g => '<div style="font-weight:500;margin:14px 0 8px">' + g + '</div><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">' + THEMES.filter(x => x[1] === g).map(x => '<button aria-label="' + x[2] + '" title="' + x[2] + '" onclick="themePick(\'' + x[0] + '\')" style="border:2px solid ' + (x[0] === cur ? "var(--pri)" : "var(--ln)") + ';border-radius:12px;padding:0;overflow:hidden;background:' + x[8] + ';cursor:pointer;font:inherit"><div style="background:' + x[3] + ';height:20px;border-bottom:2px solid ' + x[4] + '"></div><div style="padding:12px 4px;display:flex;flex-direction:column;align-items:center;gap:6px"><div style="display:flex;gap:3px"><i style="width:14px;height:14px;border-radius:50%;background:' + x[11] + '"></i><i style="width:14px;height:14px;border-radius:50%;background:' + x[5] + '"></i><i style="width:14px;height:14px;border-radius:50%;background:' + x[9] + ';border:1px solid ' + x[4] + '"></i></div></div></button>').join("") + '</div>';
  o.innerHTML = '<div style="background:var(--sf);color:var(--ink);width:100%;max-width:520px;max-height:82vh;overflow:auto;border-radius:22px 22px 0 0;padding:18px 16px 26px"><div class="row"><b style="font-size:17px">🎨 اختر الثيم</b><button class="btn ghost" style="padding:4px 12px" onclick="document.getElementById(\'thm\').remove()">إغلاق</button></div><div class="sub">بيتغيّر فوراً وبيتحفظ على جهازك.</div>' + grp("فاتح") + grp("داكن") + '</div>';
  document.body.appendChild(o);
}
function themePick(id){ applyTheme(id); themeOpen(); }
applyTheme(curTheme());

// ===== من نحن + معلومات التواصل + عروض الحرق =====
let INFO = {};
const INFO_CH = [["whatsapp", "واتساب", "💬", "رقم الواتساب (مثال 0591234567)"], ["phone", "اتصال هاتفي", "📞", "رقم الهاتف"], ["facebook", "فيسبوك", "📘", "رابط الصفحة أو اسمها"], ["instagram", "إنستغرام", "📸", "اسم الحساب أو الرابط"], ["tiktok", "تيك توك", "🎵", "اسم الحساب أو الرابط"], ["youtube", "يوتيوب", "▶️", "رابط القناة أو @اسمها"], ["email", "الإيميل", "✉️", "الإيميل"], ["telegram", "تلغرام", "✈️", "اسم المستخدم أو الرابط"]];
async function loadInfo(){
  try{ const { data } = await sb.from("site_info").select("key,value"); INFO = {}; (data || []).forEach(r => { INFO[r.key] = r.value || ""; }); }catch(e){}
}
function infoLink(k, v){
  v = String(v || "").trim(); if(!v) return "";
  const web = (u, pre) => /^https?:\/\//i.test(u) ? u : /^[a-z][a-z0-9+.-]*:/i.test(u) ? "" : pre + u.replace(/^@/, "").replace(/^\/+/, "");
  const dg = v.replace(/[^\d+]/g, "");
  if(k === "whatsapp"){ const n = dg.replace(/^\+/, "").replace(/^00/, "").replace(/^0/, "972"); return /^\d{8,15}$/.test(n) ? "https://wa.me/" + n : web(v, "https://"); }
  if(k === "phone") return dg ? "tel:" + dg : "";
  if(k === "email") return /^\S+@\S+$/.test(v) ? "mailto:" + v : "";
  if(k === "facebook") return web(v, "https://facebook.com/");
  if(k === "instagram") return web(v, "https://instagram.com/");
  if(k === "tiktok") return web(v, "https://tiktok.com/@");
  if(k === "youtube") return /^@/.test(v) ? "https://youtube.com/" + v : web(v, "https://youtube.com/@");
  if(k === "telegram") return web(v, "https://t.me/");
  return "";
}
async function aboutOpen(){
  let o = document.getElementById("abt"); if(o) o.remove();
  o = document.createElement("div"); o.id = "abt"; o.style.cssText = "position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center";
  o.onclick = e => { if(e.target === o) o.remove(); };
  o.innerHTML = '<div style="background:var(--sf);color:var(--ink);width:100%;max-width:520px;max-height:86vh;overflow:auto;border-radius:22px 22px 0 0;padding:18px 16px 26px;direction:rtl"><p class="sub">...</p></div>';
  document.body.appendChild(o);
  await loadInfo();
  const ch = INFO_CH.map(c => { const u = infoLink(c[0], INFO[c[0]]); return u ? '<a class="ab" href="' + esc(u) + '" target="_blank" rel="noopener"><span style="font-size:22px">' + c[2] + '</span><b>' + c[1] + '</b></a>' : ""; }).join("");
  o.firstChild.innerHTML = '<div class="row"><b style="font-size:18px">ℹ️ من نحن</b><button class="btn ghost" style="padding:4px 12px" onclick="document.getElementById(\'abt\').remove()">✕</button></div>' +
    '<div style="text-align:center;margin:14px 0 6px;background:var(--hb,#101614);border-radius:14px;padding:16px">' + logoSvg(40) + '</div>' +
    '<p class="desc" style="margin:10px 0">' + (INFO.about ? esc(INFO.about).replace(/\n/g, "<br>") : "Depolee: مخزن إلكتروني للتجار. بتختار المنتجات وبتبيعها بمنصاتك، ونحن بنوصّلها للزبون وبنحصّل الثمن وبننزّل لك أرباحك.") + '</p>' +
    '<h2 style="margin:14px 0 8px">تواصل معنا</h2>' + (ch ? '<div class="abg">' + ch + '</div>' : '<p class="sub">وسائل التواصل بتنضاف قريباً.</p>');
}
// عرض الحرق: سعر مخفّض للتاجر يحدده الإدارة
const isClr = x => !!x.clearance && x.regular_price != null && Number(x.regular_price) > mp(x);
const clrPct = x => Math.round((1 - mp(x) / Number(x.regular_price)) * 100);
function moreOpen(){
  const n = ORDERS.filter(x => x.status === "shipping").length;
  moreSheet([["🚚", "التوصيل" + (n ? " (" + n + ")" : ""), "MTAB='shp';drawMerchant()"], ["💰", "الأرباح", "MTAB='pro';drawMerchant()"], ["❓", "كيف تشتغل", "MTAB='help';drawMerchant()"], ["🪙", "رصيد الكوينز", "walletOpen()"], ["ℹ️", "من نحن", "aboutOpen()"], ["💳", SUB.plans.is_trial ? "اختر باقة" : "تغيير الباقة", "PLANNOTE='';planView()"]]);
}


// ===== أيقونة العملة =====
let __cn = 0;
function coinSVG(s){
  s = s || 22; const P = 'c' + (++__cn) + '_';
  return '<svg class="dcoin" width="' + s + '" height="' + s + '" viewBox="0 0 64 64" aria-hidden="true">' + "<defs><linearGradient id=\"" + P + "rim\" x1=\".1\" y1=\"0\" x2=\".9\" y2=\"1\"><stop offset=\"0\" stop-color=\"#fff0a6\"/><stop offset=\".35\" stop-color=\"#e9ab1c\"/><stop offset=\".7\" stop-color=\"#9a5f06\"/><stop offset=\"1\" stop-color=\"#ffd35a\"/></linearGradient><radialGradient id=\"" + P + "fl\" cx=\"32%\" cy=\"26%\" r=\"85%\"><stop offset=\"0\" stop-color=\"#fff6bd\"/><stop offset=\".35\" stop-color=\"#fbd03e\"/><stop offset=\".75\" stop-color=\"#e29e14\"/><stop offset=\"1\" stop-color=\"#b26f08\"/></radialGradient><linearGradient id=\"" + P + "ltr\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#a86306\"/><stop offset=\".5\" stop-color=\"#7a4600\"/><stop offset=\"1\" stop-color=\"#5a3200\"/></linearGradient><linearGradient id=\"" + P + "sh\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#fff\" stop-opacity=\".85\"/><stop offset=\".5\" stop-color=\"#fff\" stop-opacity=\"0\"/></linearGradient></defs><circle cx=\"32\" cy=\"34.2\" r=\"30.8\" fill=\"#6a3e00\" opacity=\".55\"/><circle cx=\"32\" cy=\"32\" r=\"31\" fill=\"url(#" + P + "rim)\"/><path d=\"M60.40 32.00L62.70 32.00M60.29 34.48L62.58 34.68M59.97 36.93L62.23 37.33M59.43 39.35L61.65 39.95M58.69 41.71L60.85 42.50M57.74 44.00L59.82 44.97M56.60 46.20L58.59 47.35M55.26 48.29L57.15 49.61M53.76 50.26L55.52 51.73M52.08 52.08L53.71 53.71M50.26 53.76L51.73 55.52M48.29 55.26L49.61 57.15M46.20 56.60L47.35 58.59M44.00 57.74L44.97 59.82M41.71 58.69L42.50 60.85M39.35 59.43L39.95 61.65M36.93 59.97L37.33 62.23M34.48 60.29L34.68 62.58M32.00 60.40L32.00 62.70M29.52 60.29L29.32 62.58M27.07 59.97L26.67 62.23M24.65 59.43L24.05 61.65M22.29 58.69L21.50 60.85M20.00 57.74L19.03 59.82M17.80 56.60L16.65 58.59M15.71 55.26L14.39 57.15M13.74 53.76L12.27 55.52M11.92 52.08L10.29 53.71M10.24 50.26L8.48 51.73M8.74 48.29L6.85 49.61M7.40 46.20L5.41 47.35M6.26 44.00L4.18 44.97M5.31 41.71L3.15 42.50M4.57 39.35L2.35 39.95M4.03 36.93L1.77 37.33M3.71 34.48L1.42 34.68M3.60 32.00L1.30 32.00M3.71 29.52L1.42 29.32M4.03 27.07L1.77 26.67M4.57 24.65L2.35 24.05M5.31 22.29L3.15 21.50M6.26 20.00L4.18 19.03M7.40 17.80L5.41 16.65M8.74 15.71L6.85 14.39M10.24 13.74L8.48 12.27M11.92 11.92L10.29 10.29M13.74 10.24L12.27 8.48M15.71 8.74L14.39 6.85M17.80 7.40L16.65 5.41M20.00 6.26L19.03 4.18M22.29 5.31L21.50 3.15M24.65 4.57L24.05 2.35M27.07 4.03L26.67 1.77M29.52 3.71L29.32 1.42M32.00 3.60L32.00 1.30M34.48 3.71L34.68 1.42M36.93 4.03L37.33 1.77M39.35 4.57L39.95 2.35M41.71 5.31L42.50 3.15M44.00 6.26L44.97 4.18M46.20 7.40L47.35 5.41M48.29 8.74L49.61 6.85M50.26 10.24L51.73 8.48M52.08 11.92L53.71 10.29M53.76 13.74L55.52 12.27M55.26 15.71L57.15 14.39M56.60 17.80L58.59 16.65M57.74 20.00L59.82 19.03M58.69 22.29L60.85 21.50M59.43 24.65L61.65 24.05M59.97 27.07L62.23 26.67M60.29 29.52L62.58 29.32\" stroke=\"#6b4000\" stroke-opacity=\".55\" stroke-width=\".9\" stroke-linecap=\"round\" fill=\"none\"/><circle cx=\"32\" cy=\"32\" r=\"27.4\" fill=\"none\" stroke=\"#fff3b0\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"32\" cy=\"32\" r=\"26.4\" fill=\"url(#" + P + "fl)\"/><circle cx=\"32\" cy=\"32\" r=\"26.4\" fill=\"none\" stroke=\"#8a5300\" stroke-opacity=\".7\" stroke-width=\"1.2\"/><circle cx=\"32\" cy=\"32\" r=\"22.6\" fill=\"none\" stroke=\"#a96a08\" stroke-opacity=\".55\" stroke-width=\".8\" stroke-dasharray=\"1.2 1.8\"/><g transform=\"translate(0,.4)\"><path d=\"M22 20h12.5c7.4 0 11.5 4.6 11.5 12s-4.1 12-11.5 12H22V20zm6.4 5.8v12.4h5.6c3.6 0 5.5-2.2 5.5-6.2s-1.9-6.2-5.5-6.2h-5.6z\" fill-rule=\"evenodd\" transform=\"translate(1.1,1.5)\" fill=\"#7d4a00\" opacity=\".55\"/><rect x=\"12.6\" y=\"26.1\" width=\"10.0\" height=\"3.4\" rx=\"1.5\" fill=\"#7d4a00\" opacity=\".55\"/><rect x=\"12.6\" y=\"37.5\" width=\"10.0\" height=\"3.4\" rx=\"1.5\" fill=\"#7d4a00\" opacity=\".55\"/><rect x=\"47.6\" y=\"26.1\" width=\"7.5\" height=\"3.4\" rx=\"1.5\" fill=\"#7d4a00\" opacity=\".55\"/><rect x=\"47.6\" y=\"37.5\" width=\"7.5\" height=\"3.4\" rx=\"1.5\" fill=\"#7d4a00\" opacity=\".55\"/><path d=\"M22 20h12.5c7.4 0 11.5 4.6 11.5 12s-4.1 12-11.5 12H22V20zm6.4 5.8v12.4h5.6c3.6 0 5.5-2.2 5.5-6.2s-1.9-6.2-5.5-6.2h-5.6z\" fill-rule=\"evenodd\" transform=\"translate(-.9,-1)\" fill=\"#fff4b8\" opacity=\".9\"/><rect x=\"10.6\" y=\"23.6\" width=\"10.0\" height=\"3.4\" rx=\"1.5\" fill=\"#fff4b8\"/><rect x=\"10.6\" y=\"35.0\" width=\"10.0\" height=\"3.4\" rx=\"1.5\" fill=\"#fff4b8\"/><rect x=\"45.6\" y=\"23.6\" width=\"7.5\" height=\"3.4\" rx=\"1.5\" fill=\"#fff4b8\"/><rect x=\"45.6\" y=\"35.0\" width=\"7.5\" height=\"3.4\" rx=\"1.5\" fill=\"#fff4b8\"/><path d=\"M22 20h12.5c7.4 0 11.5 4.6 11.5 12s-4.1 12-11.5 12H22V20zm6.4 5.8v12.4h5.6c3.6 0 5.5-2.2 5.5-6.2s-1.9-6.2-5.5-6.2h-5.6z\" fill-rule=\"evenodd\" fill=\"url(#" + P + "ltr)\"/><rect x=\"11.5\" y=\"24.6\" width=\"10.0\" height=\"3.4\" rx=\"1.5\" fill=\"url(#" + P + "ltr)\"/><rect x=\"11.5\" y=\"36.0\" width=\"10.0\" height=\"3.4\" rx=\"1.5\" fill=\"url(#" + P + "ltr)\"/><rect x=\"46.5\" y=\"24.6\" width=\"7.5\" height=\"3.4\" rx=\"1.5\" fill=\"url(#" + P + "ltr)\"/><rect x=\"46.5\" y=\"36.0\" width=\"7.5\" height=\"3.4\" rx=\"1.5\" fill=\"url(#" + P + "ltr)\"/></g><path d=\"M12 27a21 21 0 0 1 17-14.5\" stroke=\"url(#" + P + "sh)\" stroke-width=\"3.4\" fill=\"none\" stroke-linecap=\"round\"/><circle cx=\"47\" cy=\"48\" r=\"1.3\" fill=\"#fff\" opacity=\".8\"/><path d=\"M45 48h4M47 46v4\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\".6\"/>" + '</svg>';
}
function coinChip(){
  const adm = ME && ME.role === "admin";
  if(!adm && !WAL) return '';
  const n = !adm && WAL ? Number(WAL.balance) : null;
  const t = n === null ? "" : (n >= 10000 ? Math.round(n / 1000) + "k" : n >= 1000 ? (Math.round(n / 100) / 10) + "k" : String(n));
  return '<button class="coinchip" aria-label="رصيد الكوينز" onclick="' + (adm ? "AOPEN=null;ATAB='wal';drawAdmin()" : "walletOpen()") + '">' + coinSVG(24) + (t ? '<b>' + t + '</b>' : '') + '</button>';
}

// ===== الكوينز =====
let WAL = null, COSTS = [], CPLANS = [], CLEDGER = [];
async function loadWallet(){
  try{
    const [w, c, p] = await Promise.all([sb.rpc("my_wallet"), sb.from("coin_costs").select("*").order("sort"), sb.from("coin_plans").select("*").eq("active", true).order("sort")]);
    WAL = w.error ? null : (w.data && w.data[0]) || null; COSTS = c.error ? [] : (c.data || []); CPLANS = p.error ? [] : (p.data || []);
  }catch(e){ WAL = null; }
}
const coinBtn = () => WAL ? ' · <a href="#" style="color:inherit;text-decoration:none;font-weight:700;display:inline-flex;align-items:center;gap:4px;vertical-align:middle" onclick="walletOpen();return false">' + coinSVG(16) + Number(WAL.balance).toLocaleString("en-US") + ' كوين</a>' : '';
const coinCost = a => { const x = COSTS.find(z => z.action === a); return x ? Number(x.cost) : 0; };
async function spendCoins(action, note){
  const { data, error } = await sb.rpc("spend_coins", { p_action: action, p_note: note || null });
  if(error) return { ok: false, error: error.message };
  if(WAL) WAL.balance = data;
  return { ok: true, balance: data };
}
async function walletOpen(){
  let o = document.getElementById("wlt"); if(o) o.remove();
  o = document.createElement("div"); o.id = "wlt"; o.style.cssText = "position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center";
  o.onclick = e => { if(e.target === o) o.remove(); };
  o.innerHTML = '<div style="background:var(--sf);color:var(--ink);width:100%;max-width:520px;max-height:88vh;overflow:auto;border-radius:22px 22px 0 0;padding:18px 16px 30px;direction:rtl"><p class="sub">...</p></div>';
  document.body.appendChild(o);
  await loadWallet();
  let led = []; try{ const r = await sb.from("coin_ledger").select("delta,balance_after,kind,action,note,created_at").eq("user_id", ME.id).order("id", { ascending: false }).limit(10); led = r.data || []; }catch(e){}
  const w = WAL, K = { reward: "مكافأة بيع", trial: "تجربة مجانية", plan: "باقة", gift: "هدية", spend: "استعمال", refund: "إرجاع", admin: "تعديل الإدارة" };
  const lab = a => { const x = COSTS.find(z => z.action === a); return x ? x.label : ""; };
  const until = w && w.plan_until ? new Date(w.plan_until) : null;
  o.firstChild.innerHTML = '<div class="row"><b style="font-size:18px;display:flex;align-items:center;gap:8px">' + coinSVG(30) + ' رصيد الكوينز</b><button class="btn ghost" style="padding:4px 12px" onclick="document.getElementById(\'wlt\').remove()">✕</button></div>' +
    (w ? '<div class="card" style="margin-top:12px;text-align:center"><div style="font-size:38px;font-weight:700">' + Number(w.balance).toLocaleString("en-US") + '</div><div class="sub">' + (w.plan_code && until && until > new Date() ? "باقتك: " + esc((CPLANS.find(p => p.code === w.plan_code) || {}).name || "") + " · لحد " + until.getDate() + "/" + (until.getMonth() + 1) + "/" + until.getFullYear() : "ما عندك باقة فعّالة. الكوينز المتبقية بتضل معك وبتتراكم.") + '</div></div>' : '<div class="card"><p class="sub">نظام الكوينز لسا ما انفعّل. (نفّذ phase25.sql بـSupabase)</p></div>') +
    '<h2 style="margin:16px 0 8px">كم بتكلّف كل عملية</h2>' + (COSTS.filter(x => x.action !== "trial_grant" && !/^reward_/.test(x.action) && Number(x.cost) > 0).map(x => '<div class="row"><span>' + esc(x.label) + '</span><b>' + x.cost + ' كوين</b></div>').join("") || '<p class="sub">ما في عمليات مسعّرة بعد.</p>') +
    (() => { const k = COSTS.find(z => z.action === "reward_" + ME.role); return k && Number(k.cost) > 0 ? '<div class="card" style="margin:16px 0 0;border-color:#f7c531"><b>🎁 اربح كوينز مجاناً</b><div class="sub">كل قطعة بتنباع وتنسلّم للزبون بتجيبلك ' + k.cost + ' كوين.</div></div>' : ''; })() + '<h2 style="margin:16px 0 8px">الباقات</h2>' + CPLANS.map(p => '<div class="card" style="margin:0 0 8px"><div class="row"><b>' + esc(p.name) + '</b><b>' + money(p.price) + '</b></div><div class="sub">' + Number(p.coins).toLocaleString("en-US") + ' كوين' + (p.gift ? ' + ' + p.gift + ' هدية عند أول اشتراك' : '') + (p.bonus_products ? ' + ' + p.bonus_products + ' منتج مجاني' : '') + ' · سعر الكوين ' + (Math.round(p.price / p.coins * 100) / 100) + ' ₪</div></div>').join("") +
    '<button class="btn full" style="margin-top:8px" onclick="document.getElementById(\'wlt\').remove();aboutOpen()">للاشتراك أو شحن الرصيد: تواصل معنا</button>' +
    (led.length ? '<h2 style="margin:16px 0 8px">آخر الحركات</h2>' + led.map(l => '<div class="row" style="border-top:1px solid var(--ln);padding:6px 0"><span>' + (K[l.kind] || l.kind) + (l.action ? ' · ' + esc(lab(l.action) || l.action) : (l.note && l.kind !== "refund" ? ' · ' + esc(l.note) : '')) + '<div class="sub">' + new Date(l.created_at).toLocaleDateString("en-GB") + '</div></span><b style="color:var(--' + (l.delta > 0 ? "ok" : "bad") + ')" dir="ltr">' + (l.delta > 0 ? "+" : "") + l.delta + '</b></div>').join("") : '');
}

// ===== الذكاء الاصطناعي: محتوى ترويجي (تاجر) + تحسين المحتوى (إدارة) =====
let PROMO = null;
function promoCard(id){
  const cost = coinCost("text_promo");
  return '<div class="card" style="margin-top:12px;border-color:#f7c531"><div class="row"><b>✨ محتوى ترويجي بالذكاء الاصطناعي</b>' + (cost ? '<span class="st" style="display:inline-flex;align-items:center;gap:4px">' + coinSVG(14) + cost + '</span>' : '') + '</div>' +
    '<p class="sub">بضغطة وحدة بنكتبلك نص جاهز لإنستغرام وفيسبوك وتيك توك وواتساب، مع هاشتاغات وفكرة فيديو.</p>' +
    '<label for="pm_lg">اللغة</label><select id="pm_lg"><option value="ar">العربية</option><option value="he">עברית</option><option value="en">English</option></select>' +
    '<button class="btn full" id="pm_b" style="margin-top:10px" onclick="promoGen(' + id + ')">✨ اكتب لي المحتوى</button><div class="out" id="pm_e"></div><div id="pm_r"></div></div>';
}
async function promoGen(id){
  const b = $("pm_b"), e = $("pm_e"); e.textContent = ""; $("pm_r").innerHTML = "";
  if(WAL && Number(WAL.balance) < coinCost("text_promo")){ e.textContent = "رصيدك ما بكفّي (المطلوب " + coinCost("text_promo") + " كوين). اشحن من 🪙 رصيدي."; return; }
  b.disabled = true; b.textContent = "جاري الكتابة...";
  try{
    const { data, error } = await sb.functions.invoke("ai-promo", { body: { mode: "promo", product_id: id, lang: $("pm_lg").value } });
    if(error){ let m = error.message || String(error); try{ const j = await error.context.json(); if(j && j.error) m = j.error; }catch(_){} throw new Error(m); }
    if(data && data.error) throw new Error(data.error);
    if(WAL && data.balance != null){ WAL.balance = data.balance; coinRefresh(); }
    PROMO = data;
    const blk = (t, k, v) => '<div class="card" style="background:var(--bg);margin:10px 0 0"><div class="row"><b>' + t + '</b><button class="btn ghost" style="padding:3px 12px" onclick="promoCopy(\'' + k + '\')">نسخ</button></div><div style="white-space:pre-wrap;margin-top:6px">' + esc(v) + '</div></div>';
    const tags = (data.hashtags || []).map(h => "#" + String(h).replace(/^#/, "").replace(/\s+/g, "_")).join(" ");
    PROMO.tags = tags;
    $("pm_r").innerHTML = (data.headline ? blk("العنوان", "headline", data.headline) : "") + blk("📸 إنستغرام", "instagram", data.instagram) + blk("👍 فيسبوك", "facebook", data.facebook) + blk("🎵 تيك توك", "tiktok", data.tiktok) + blk("💬 رسالة واتساب", "whatsapp", data.whatsapp) +
      (tags ? blk("الهاشتاغات", "tags", tags) : "") + (data.video_idea ? blk("🎬 فكرة فيديو", "video_idea", data.video_idea) : "") +
      '<p class="sub" style="margin-top:8px">راجع النص قبل النشر وعدّل عليه إذا بدك.</p>';
  }catch(err){
    const m = /not found|404/i.test(err.message) ? "ميزة المحتوى الترويجي لسا ما انفعّلت بالنظام (دالة ai-promo)." : err.message;
    e.textContent = m;
  }
  b.disabled = false; b.textContent = "✨ اكتب لي المحتوى";
}
async function promoCopy(k){
  if(!PROMO) return;
  const t = k === "tags" ? PROMO.tags : PROMO[k];
  try{ await navigator.clipboard.writeText(t); toast("✅ اننسخ"); }catch(e){ const a = document.createElement("textarea"); a.value = t; document.body.appendChild(a); a.select(); try{ document.execCommand("copy"); toast("✅ اننسخ"); }catch(_){ toast("ما قدرت أنسخ"); } a.remove(); }
}

let IMGSEL = null;
function imgCardAI(x){
  const list = imgs(x); if(!list.length) return '';
  const cost = coinCost("image_improve"), sc = coinCost("image_scene"); IMGSEL = list[0].id;
  return '<div class="card" style="margin-top:12px;border-color:#f7c531"><div class="row"><b>🖼️ صور المنتج بالذكاء الاصطناعي</b></div>' +
    '<p class="sub">اختر الصورة الأصلية للمنتج، وبعدين اختر الخدمة.</p>' +
    '<div style="display:flex;gap:8px;overflow-x:auto;padding:4px 0">' + list.map((i, n) => '<img src="' + imgUrl(i.path) + '" data-i="' + i.id + '" onclick="imgPick(' + i.id + ')" style="width:72px;height:72px;object-fit:cover;border-radius:12px;border:3px solid ' + (n === 0 ? "var(--pri)" : "transparent") + ';flex:none;cursor:pointer" alt="">').join("") + '</div>' +
    '<button class="btn full ig_s" style="margin-top:8px" onclick="imgGen(' + x.id + ',\'scenes\')">🎬 3 صور تسويقية' + (sc ? ' · ' + sc + ' كوين' : '') + '</button>' +
    '<p class="sub">3 صور مختلفة بسعر وحد: شخص ماسك المنتج، المنتج بالاستعمال، وصورة استوديو احترافية. الذكاء ممكن يغيّر شكل المنتج شوي، راجع الصور قبل النشر.</p>' +
    '<div class="two" style="margin-top:4px"><button class="btn ghost" id="ig_e" onclick="imgGen(' + x.id + ',\'enhance\')">✨ تحسين الجودة' + (cost ? ' · ' + cost : '') + '</button><button class="btn ghost" id="ig_r" onclick="imgGen(' + x.id + ',\'removebg\')">✂️ إزالة الخلفية' + (cost ? ' · ' + cost : '') + '</button></div><div class="out" id="ig_m"></div><div id="ig_o"></div></div>';
}
function imgPick(id){ IMGSEL = id; document.querySelectorAll("img[data-i]").forEach(e => e.style.borderColor = +e.dataset.i === id ? "var(--pri)" : "transparent"); }
async function imgGen(pid, mode){
  const m = $("ig_m"); m.textContent = ""; $("ig_o").innerHTML = "";
  const need = coinCost(mode === "scenes" ? "image_scene" : "image_improve"); if(WAL && Number(WAL.balance) < need){ m.textContent = "رصيدك ما بكفّي (المطلوب " + need + " كوين). اشحن من 🪙 رصيدي."; return; }
  const bs = [$("ig_e"), $("ig_r"), ...document.querySelectorAll(".ig_s")]; bs.forEach(b => b.disabled = true); m.textContent = "جاري المعالجة... ممكن تاخد ثواني.";
  try{
    const { data, error } = await sb.functions.invoke("ai-image", { body: { product_id: pid, image_id: IMGSEL, mode } });
    if(error){ let t = error.message || String(error); try{ const j = await error.context.json(); if(j && j.error) t = j.error; }catch(_){} throw new Error(t); }
    if(data && data.error) throw new Error(data.error);
    if(WAL && data.balance != null){ WAL.balance = data.balance; coinRefresh(); }
    m.textContent = data.note ? "⚠️ " + data.note : "";
    const LB = { hand: "🤲 ماسك المنتج", use: "🏠 بالاستعمال", studio: "📷 استوديو" };
    const list = data.images || [{ kind: "", image: data.image, mime: data.mime }];
    $("ig_o").innerHTML = list.map(o => { const src = "data:" + o.mime + ";base64," + o.image, ext = /png/.test(o.mime) ? "png" : "jpg";
      return '<div style="margin-top:10px">' + (o.kind ? '<b>' + (o.label || LB[o.kind] || "") + '</b>' : '') + '<div style="text-align:center;background:repeating-conic-gradient(#8883 0 25%,#0000 0 50%) 0 0/16px 16px;border-radius:12px;padding:6px;margin-top:4px"><img src="' + src + '" style="max-width:100%;border-radius:10px" alt=""></div><a class="btn full" style="display:block;text-align:center;text-decoration:none;margin-top:6px" download="depolee-' + pid + (o.kind ? '-' + o.kind : '') + '.' + ext + '" href="' + src + '">⬇️ تنزيل</a></div>'; }).join("");
  }catch(err){ m.textContent = /not found|404/i.test(err.message) ? "ميزة الصور لسا ما انفعّلت بالنظام (دالة ai-image)." : err.message; }
  bs.forEach(b => b.disabled = false);
}
function coinRefresh(){ const c = document.querySelector(".coinchip"); if(c) c.outerHTML = coinChip(); }

// ===== شريط التنقل السفلي (للجميع) + الرئيسية =====
function bnavHTML(items, act){
  return '<nav class="bnav"><div>' + items.map(t => '<button class="' + (act === t[0] ? "on" : "") + '" onclick="' + t[4] + '"><span class="i">' + t[1] + '</span>' + t[2] + (t[3] ? '<span class="bd">' + t[3] + '</span>' : '') + '</button>').join("") + '</div></nav>';
}
function moreSheet(its){
  let o = document.getElementById("mor"); if(o) o.remove();
  o = document.createElement("div"); o.id = "mor"; o.style.cssText = "position:fixed;inset:0;z-index:8000;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center";
  o.onclick = e => { if(e.target === o) o.remove(); };
  const b = its.map(t => '<button class="ab" onclick="document.getElementById(\'mor\').remove();' + t[2] + '"><span style="font-size:22px">' + t[0] + '</span><b>' + t[1] + '</b></button>').join("");
  o.innerHTML = '<div style="background:var(--sf);color:var(--ink);width:100%;max-width:520px;border-radius:22px 22px 0 0;padding:16px 16px 84px;direction:rtl"><div class="row"><b style="font-size:17px">المزيد</b><button class="btn ghost" style="padding:4px 12px" onclick="document.getElementById(\'mor\').remove()">✕</button></div><div class="abg" style="margin-top:12px">' + b + '</div></div>';
  document.body.appendChild(o);
}
function goHome(){
  if(!ME) return;
  const o = document.getElementById("mor"); if(o) o.remove();
  if(ME.role === "merchant"){ MTAB = "cat"; CAT = "الكل"; MQ = ""; if(typeof PRODUCTS !== "undefined" && PRODUCTS.length) drawMerchant(); else merchantView(); }
  else if(ME.role === "supplier"){ STAB = "prd"; if(typeof SP !== "undefined") drawSupplier(); else supplierView(); }
  else { AOPEN = null; ATAB = "ov"; if(AD && AD.orders) drawAdmin(); else adminView(); }
}

// ===== زر الرجوع بالهاتف: يرجع للصفحة السابقة، وللخروج لازم ضغطتين =====
let PG = null, HIST = [], HI = -1, IGN = 0, EXARM = 0, RESTORING = 0;
function navSnap(){
  const pk = PG ? PG.k : "";
  return { sig: [ME.role, MTAB, STAB, ATAB, JSON.stringify(AOPEN), pk].join("|"), role: ME.role, MTAB: MTAB, CAT: CAT, STAB: STAB, ATAB: ATAB, AOPEN: AOPEN, pk: pk, pg: PG ? PG.f : null };
}
function navTrack(){
  if(!ME || RESTORING) return;
  const s = navSnap();
  if(HI < 0){ try{ history.replaceState({ g: 1 }, ""); history.pushState({ i: 0 }, ""); }catch(e){} HIST = [s]; HI = 0; return; }
  if(HIST[HI] && HIST[HI].sig === s.sig){ HIST[HI] = s; return; }
  HIST.length = HI + 1; HIST.push(s); HI++;
  try{ history.pushState({ i: HI }, ""); }catch(e){}
}
function navReset(){ HIST = []; HI = -1; }
function navRestore(s){
  RESTORING = 1;
  try{
    MTAB = s.MTAB; CAT = s.CAT; STAB = s.STAB; ATAB = s.ATAB; AOPEN = s.AOPEN; PG = s.pg ? { k: s.pk, f: s.pg } : null;
    if(s.pg) s.pg(); else if(s.role === "merchant") drawMerchant(); else if(s.role === "supplier") drawSupplier(); else drawAdmin();
  } finally { RESTORING = 0; }
}
function goBack(){ if(HI > 0) history.back(); else goHome(); }
window.addEventListener("popstate", e => {
  if(IGN){ IGN--; return; }
  if(!ME) return;
  const ov = ["cp", "mor", "abt", "thm", "qd"].map(id => document.getElementById(id)).filter(Boolean);
  if(ov.length){ ov.forEach(o => o.remove()); IGN = 1; history.go(1); return; }
  const st = e.state || {};
  if(st.g){
    if(Date.now() - EXARM < 2500){ history.back(); return; }
    EXARM = Date.now(); toast("اضغط رجوع مرة ثانية للخروج"); IGN = 1; history.go(1); return;
  }
  if(typeof st.i === "number" && HIST[st.i]){ HI = st.i; navRestore(HIST[st.i]); }
});

window.__pc = 1;
