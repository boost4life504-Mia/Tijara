let SBAL = null, SPAY = [], STAB = "prd", SP = [], SO = [], SL = [], SCATS = [], EXITP = 0, NOFN = false;
const SSTAT = { new: "بانتظار تأكيد التاجر", confirmed: "جهّز البضاعة", shipping: "مع شركة التوصيل", delivered: "تم التسليم", cancelled: "ملغية" };
const r2 = n => Math.round(n * 100) / 100;
async function supplierView(){
  await loadProgress();
  const [c, p, o, l, s, bl, pa] = await Promise.all([
    loadCats(true),
    sb.from("products").select("*, categories(name), product_images(id, path, sort)").eq("supplier_id", ME.id).order("id", { ascending: false }),
    sb.rpc("supplier_orders"),
    sb.from("ledger").select("amount").eq("user_id", ME.id).eq("kind", "supplier_payout"),
    sb.from("settings").select("value").eq("key", "exit_pct").maybeSingle(),
    sb.rpc("my_balance"),
    sb.from("payouts").select("amount, method, note, paid_at").order("paid_at", { ascending: false }).limit(20)
  ]);
  SBAL = bl.error ? null : (bl.data && bl.data[0]) || null; SPAY = pa.error ? [] : (pa.data || []);
  if(p.error) return fail(p.error.message + NEED5(p.error.message));
  NOFN = !!(o.error && o.error.code === "PGRST202");
  if(o.error && !NOFN) return fail(o.error.message);
  await loadWallet();
  SCATS = c.data || []; SP = p.data || []; SO = o.data || []; SL = l.data || []; EXITP = Number((s.data && s.data.value) || 0);
  drawSupplier();
}
function drawSupplier(){
  PG = null;
  PF.forEach(p => URL.revokeObjectURL(p.u)); PF = []; PFBASE = 0;
  const lim = SUB.plans.product_limit, used = SP.filter(x => x.status !== "rejected").length;
  const T = [["prd", "منتجاتي (" + SP.length + ")"], ["ord", "الطلبات الواردة"], ["shp", "🚚 التوصيل"], ["ear", "المستحقات"], ["help", "❓ كيف تشتغل"]];
  show(hdr() + '<div class="wrap" style="padding-bottom:100px"><div class="sub" style="margin:12px 0 0">' + (SUB.plans.is_trial ? "تجربة مجانية" : "باقة " + esc(SUB.plans.name)) + ' · منتجاتك ' + used + ' من ' + (lim || "غير محدود") + ' · مستواك: ' + (TIER[ME.tier] || ME.tier) + coinBtn() + planBtn() + '</div>' +
    (STAB === "prd" ? supProducts() : STAB === "ord" ? supOrders() : STAB === "shp" ? supShip() : STAB === "help" ? helpS() : supEarn()) + '</div>' +
    bnavHTML([["prd", "🏠", "منتجاتي", 0, "STAB='prd';drawSupplier()"], ["ord", "📦", "الطلبات", SO.filter(o => o.status === "new").length, "STAB='ord';drawSupplier()"], ["shp", "🚚", "التوصيل", 0, "STAB='shp';drawSupplier()"], ["ear", "💰", "المستحقات", 0, "STAB='ear';drawSupplier()"], ["more", "☰", "المزيد", 0, "supMore()"]], ["help"].includes(STAB) ? "more" : STAB));
}
let ADEDIT = false;
function addrCard(){
  const ok = !!(ME.address && ME.address.trim());
  if(ok && !ADEDIT) return '<div class="card" style="margin-top:12px"><div class="row"><span class="sub">📍 ' + esc(ME.address) + '</span><button class="btn ghost" style="padding:6px 12px" onclick="ADEDIT=true;$(\'addrw\').innerHTML=addrCard()">تعديل</button></div></div>';
  return '<div class="card" style="margin-top:12px' + (ok ? '' : ';border-color:var(--bad)') + '"><b>📍 عنوان استلام البضاعة</b><p class="sub">السائق بيستلم البضاعة منك من هالعنوان، وبينبعتله عبر واتساب. ' + (ok ? '' : '<b style="color:var(--bad)">لازم تعبّيه قبل إضافة أي منتج.</b>') + '</p>' +
    '<label for="ad" style="margin-top:0">العنوان بالتفصيل (البلد، الشارع، علامة مميزة)</label><input id="ad" value="' + esc(ME.address || "") + '" placeholder="مثلاً: أبو سنان، شارع الصداقة، بجانب ..."><div class="out" id="err2"></div><button class="btn full" style="margin-top:8px" onclick="saveAddr()">حفظ العنوان</button></div>';
}
async function saveAddr(){
  const v = $("ad").value.trim(); if(v.length < 6) return $("err2").textContent = "اكتب العنوان بالتفصيل.";
  const { error } = await sb.from("profiles").update({ address: v }).eq("id", ME.id);
  if(error) return $("err2").textContent = error.message + (/address/.test(error.message) ? " — نفّذ ملف phase16.sql بـSupabase أولاً." : "");
  ME.address = v; ADEDIT = false; $("addrw").innerHTML = addrCard(); toast("✅ انحفظ العنوان");
}
function supMore(){ moreSheet([["❓", "كيف تشتغل", "STAB='help';drawSupplier()"], ["🪙", "رصيد الكوينز", "walletOpen()"], ["ℹ️", "من نحن", "aboutOpen()"], ["💳", SUB.plans.is_trial ? "اختر باقة" : "تغيير الباقة", "PLANNOTE='';planView()"]]); }
function supCard(x){
  const cn = x.categories ? x.categories.name : "";
  const bd = x.status === "pending" ? '<span class="fb" style="background:var(--acc)">بانتظار الموافقة</span>' : x.status === "rejected" ? '<span class="fb" style="background:var(--bad)">مرفوض</span>' : (x.stock > 0 ? '<span class="fb" style="background:var(--ok)">معروض</span>' : '<span class="fb" style="background:var(--bad)">نفد</span>');
  return '<div class="card pc click" onclick="supProduct(' + x.id + ')"><div class="im"><div class="sq">' + thumb(x, cn) + '</div>' + bd + '</div><h3>' + esc(x.name) + '</h3><div class="sub">' + esc(cn) + '</div>' +
    '<div style="margin-top:4px"><span class="nw">' + money(x.wholesale_price) + '</span> <span class="sub">للقطعة</span></div><div class="sub">المخزون: ' + x.stock + '</div>' +
    (x.offer_qty ? '<div class="of">🔥 ' + offerTxt(x) + '</div>' : '') +
    (x.clearance && x.status === "approved" ? '<div class="of" style="color:#d6361f">🔥 ضمن عروض الحرق عند التجار<br><span class="sub">سعرك ما تغيّر</span></div>' : '') + '</div>';
}
function supProducts(){
  return '<div id="addrw">' + addrCard() + '</div>' +
    (SP.length ? '<div class="grid" style="margin-top:12px">' + SP.map(supCard).join("") + '</div>' : '<div class="card" style="margin-top:12px;text-align:center"><p class="sub">ما أضفت منتجات بعد.</p><button class="btn" onclick="supAdd()">＋ أضف أول منتج</button></div>') +
    '<button class="fab" onclick="supAdd()" aria-label="إضافة منتج">＋</button>';
}
function accGo(i, force){
  for(let k = 1; k <= 5; k++){
    const b = $("accb" + k), c = $("accc" + k); if(!b) continue;
    const open = k === i && (force || b.hidden);
    b.hidden = !open; if(c) c.textContent = open ? "▴" : "▾";
  }
  const t = $("accb" + i); if(t && !t.hidden && t.parentNode.scrollIntoView) setTimeout(() => t.parentNode.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
}
function accSum(){
  const v = id => ($(id) ? $(id).value.trim() : ""), set = (i, t) => { const e = $("accs" + i); if(e) e.textContent = t; };
  const cs = v("sc") ? SCATS.find(c => c.id === +v("sc")) : null;
  set(1, PF.length ? PF.length + " صور ✓" : "");
  set(2, [v("sn"), cs ? cs.name : ""].filter(Boolean).join(" · "));
  set(3, [v("sw") ? v("sw") + " ₪" : "", v("sq") ? "الكمية " + v("sq") : ""].filter(Boolean).join(" · "));
  set(4, v("so_q") && v("so_p") ? v("so_q") + " بـ " + v("so_p") + " ₪" : "");
  set(5, v("sd") ? "✓" : "");
}
function supAdd(){
  PG = { k: "sadd", f: supAdd };
  if(!(ME.address && ME.address.trim())){ alert("لازم تحفظ عنوان استلام البضاعة أولاً (بأول الصفحة)."); return; }
  const lim = SUB.plans.product_limit, used = SP.filter(x => x.status !== "rejected").length;
  if(lim && used >= lim){ PLANNOTE = "وصلت للحد الأقصى لمنتجات باقتك (" + lim + ")."; return planView(); }
  PF.forEach(p => URL.revokeObjectURL(p.u)); PF = []; PFBASE = 0;
  const sec = (i, t, body, last) => '<div class="card" style="margin-top:10px;padding:0"><button type="button" class="acch" onclick="accGo(' + i + ')"><span class="accn">' + i + '</span><b>' + t + '</b><span class="sub accs" id="accs' + i + '"></span><span class="sub" id="accc' + i + '">▾</span></button><div class="accb" id="accb' + i + '" hidden>' + body + (last ? '' : '<button type="button" class="btn ghost full" style="margin-top:12px" onclick="accGo(' + (i + 1) + ',true)">التالي ←</button>') + '</div></div>';
  show(hdr() + '<div class="wrap narrow" id="sadd" style="padding-bottom:110px"><div style="margin-top:14px"><button class="btn ghost" onclick="goBack()">‹ رجوع لمنتجاتي</button></div><h1 style="margin:10px 0 0">منتج جديد</h1>' +
    sec(1, "📷 الصور", '<div class="card" style="margin:0 0 12px;background:var(--bg)"><b>✨ تعبئة تلقائية بالذكاء الاصطناعي</b><p class="sub">صوّر المنتج أو اختر صورة، وبنعبّي الاسم والتصنيف والوصف. بتراجعهم وبتعدّل قبل الإرسال.</p>' +
      '<div class="row" style="justify-content:flex-start;gap:8px"><button type="button" class="btn" id="aib" onclick="$(\'aic\').click()">📷 تصوير</button><button type="button" class="btn ghost" onclick="$(\'aig\').click()">🖼️ من المعرض</button></div>' +
      '<input id="aic" type="file" accept="image/*" capture="environment" hidden onchange="aiFill(this)"><input id="aig" type="file" accept="image/*" hidden onchange="aiFill(this)"><div class="sub" id="aist"></div></div>' +
      '<label>صور المنتج (حتى ' + MAXIMG + ')</label><div id="pv"></div><button type="button" class="btn ghost" id="addb" onclick="$(\'ef\').click()">+ اختيار صور</button><input id="ef" type="file" accept="image/*" multiple hidden onchange="pickFiles(this)">') +
    sec(2, "📝 الاسم والتصنيف", '<label for="sn" style="margin-top:0">اسم المنتج</label><input id="sn"><label>التصنيف</label><button type="button" class="btn ghost full" id="scb" style="text-align:right;margin-top:0" onclick="supCatPick()">اختر التصنيف ▾</button><div id="scp" class="cpin" hidden></div><select id="sc" hidden><option value=""></option>' + SCATS.map(c => '<option value="' + c.id + '">' + esc(c.name) + '</option>').join("") + '</select>') +
    sec(3, "💰 السعر والكمية", '<label for="sw" style="margin-top:0">سعر الجملة للقطعة الواحدة (₪)</label><input id="sw" type="number" min="1" inputmode="numeric" step="1"><p class="sub">سعر البيع للتاجر والزبون بتحدده الإدارة.</p><label for="sq">الكمية المتوفرة</label><input id="sq" type="number" min="0" max="100" inputmode="numeric"><div class="sub">الحد الأقصى 100 قطعة لكل منتج. قسّم الكميات الأكبر على منتجات حسب اللون أو المقاس.</div>') +
    sec(4, "🔥 سعر الكمية (اختياري)", '<p class="sub" style="margin-top:0">مثال: الكمية 3 وسعر الجملة 350 ₪ (بدل 3 × سعر القطعة).</p><div class="two"><div><label for="so_q">الكمية</label><input id="so_q" type="number" min="2" inputmode="numeric"></div><div><label for="so_p">سعر الجملة للكمية كلها (₪)</label><input id="so_p" type="number" min="1" inputmode="numeric" step="1"></div></div>') +
    sec(5, "📄 الوصف (اختياري)", '<label for="sd" style="margin-top:0">المواصفات، المقاسات، طريقة الاستخدام...</label><textarea id="sd" rows="5"></textarea>', true) +
    '<div class="out" id="err"></div><p class="sub">أي منتج جديد بينتظر موافقة الإدارة قبل ما يظهر للتجار.</p></div><div class="stk"><div><button class="btn" id="go" style="flex:1" onclick="addProduct()">إرسال للمراجعة</button></div></div>');
  $("sadd").addEventListener("input", accSum);
  accGo(1, true); accSum(); renderPV();
}
let PF = [], PFBASE = 0;
function blobB64(b){ return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = () => rej(new Error("read")); r.readAsDataURL(b); }); }
async function aiFill(inp){
  const f = inp.files[0]; inp.value = ""; if(!f) return;
  const st = $("aist"), btn = $("aib"); st.textContent = "جارٍ التعرّف على المنتج..."; btn.disabled = true;
  try {
    const o = await shrink(f);
    if(o.ext !== "jpg"){ st.textContent = "تعذر قراءة هذه الصورة. جرّب صورة ثانية."; return; }
    if(PFBASE + PF.length < MAXIMG){ PF.push({ f, u: URL.createObjectURL(f) }); renderPV(); }
    const { data, error } = await sb.functions.invoke("hyper-service", { body: { image: await blobB64(o.blob), media_type: "image/jpeg", categories: SCATS.map(c => c.name) } });
    if(error){
      let m = error.message || "";
      try { const j = await error.context.json(); if(j && j.error) m = j.error; } catch(_) {}
      st.textContent = /not found|404/i.test(m) ? "ميزة الذكاء الاصطناعي لسا ما انفعّلت بالنظام (دالة hyper-service)." : "تعذر التعرّف: " + m; return;
    }
    if(data.error){ st.textContent = data.error; return; }
    if(!data.name){ st.textContent = "ما قدرت أعرف المنتج من الصورة. جرّب صورة أوضح أو اكتب الاسم يدوياً."; return; }
    $("sn").value = data.name;
    if(data.description) $("sd").value = data.description;
    const c = SCATS.find(x => x.name === data.category) || SCATS.find(x => data.category && (x.name.includes(data.category) || data.category.includes(x.name)));
    if(c) catSet(c.id);
    st.textContent = data.confidence === "low" ? "مو متأكد من المنتج، راجع التفاصيل بدقة." : "تمت التعبئة. راجع التفاصيل وأضف الأسعار والكمية.";
    accSum(); accGo(2, true);
  } catch(e){ st.textContent = "صار خطأ: " + (e.message || e); }
  finally { btn.disabled = false; }
}
function renderPV(){
  const el = $("pv"); if(el) el.innerHTML = PF.length ? '<div class="sub">جاهزة للرفع (' + PF.length + ')</div><div class="thumbs">' + PF.map((p, i) => '<div class="th"><img src="' + p.u + '" alt="" onerror="this.style.visibility=\'hidden\'"><div class="sub" style="font-size:11px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;width:96px">' + esc(p.f.name || "ملف") + '</div><button type="button" class="btn ghost" onclick="rmPF(' + i + ')">إزالة</button></div>').join("") + '</div>' : '';
  const b = $("addb"); if(b) b.textContent = PF.length ? "+ إضافة صور أخرى" : "+ اختيار صور";
  if($("accs1")) accSum();
}
function pickFiles(inp){
  let over = false;
  Array.from(inp.files).forEach(f => { if(PFBASE + PF.length >= MAXIMG) over = true; else PF.push({ f, u: URL.createObjectURL(f) }); });
  inp.value = ""; renderPV();
  if(over) setErr("أقصى عدد للصور " + MAXIMG + "، تجاهلت الزيادة."); else if($("err")) $("err").textContent = "";
}
function rmPF(i){ URL.revokeObjectURL(PF[i].u); PF.splice(i, 1); renderPV(); }
async function addProduct(){
  if(!(ME.address && ME.address.trim())) return setErr("لازم تحفظ عنوان استلام البضاعة أولاً (بأول الصفحة).");
  const g = id => $(id).value.trim(), w = RI(g("sw")), q = Math.floor(+g("sq")), files = PF.map(p => p.f);
  const bad = (i, m) => { accGo(i, true); setErr(m); };
  if(!g("sn")) return bad(2, "اكتب اسم المنتج.");
  if(!g("sc")) return bad(2, "اختر تصنيف المنتج.");
  if(!(w > 0)) return bad(3, "اكتب سعر القطعة الواحدة.");
  if(g("sq") === "" || !(q >= 0)) return bad(3, "اكتب الكمية المتوفرة.");
  if(q > 100) return bad(3, "الحد الأقصى 100 قطعة لكل منتج. قسّم الكمية على أكثر من منتج (حسب اللون أو المقاس).");
  const oq = Math.floor(+$("so_q").value) || 0, op = RI($("so_p").value);
  if(oq || op){
    if(oq < 2 || !(op > 0)) return bad(4, "للعرض اكتب عدد القطع (2 أو أكثر) وسعر الجملة لهذا العدد.");
    if(op >= oq * w) return bad(4, "سعر العرض لازم يكون أقل من " + oq + " × سعر الجملة العادي (" + money(oq * w) + ").");
  }
  $("go").disabled = true; $("go").textContent = "جارٍ الحفظ...";
  const { data, error } = await sb.from("products").insert({ supplier_id: ME.id, category_id: +g("sc"), name: g("sn"), wholesale_price: w, suggested_price: w, stock: q, description: g("sd") || null, ...(oq ? { offer_qty: oq, offer_price: op } : {}), status: "pending" }).select("id").single();
  if(error){
    if(/حد منتجات|انتهى الشهر/.test(error.message)){ PLANNOTE = error.message; return planView(); }
    $("go").disabled = false; $("go").textContent = "إرسال للمراجعة"; return setErr(error.message + NEED5(error.message));
  }
  let badf = []; if(files.length) badf = await uploadImgs(data.id, files, 0);
  await supplierView();
  if(badf.length) alert("انحفظ المنتج لكن تعذر رفع بعض الصور:\n" + badf.join("\n") + "\nأضفها من زر الوصف والصور.");
}
let EP = null;
function supProduct(id){
  PG = { k: "sprod:" + id, f: () => supProduct(id) };
  const x = SP.find(p => p.id === id); if(!x) return;
  const b = x.status === "pending" ? '<span class="st">بانتظار موافقة الإدارة</span>' : x.status === "rejected" ? '<span class="st" style="background:transparent;color:var(--bad);border:1px solid var(--bad)">مرفوض</span>' : '<span class="st g">معروض للتجار</span>';
  show(hdr() + '<div class="wrap narrow"><div style="margin-top:14px"><button class="btn ghost" onclick="goBack()">‹ رجوع لمنتجاتي</button></div>' +
  detailCard(x, '<div class="row" style="margin-top:14px">' + b + '<button class="btn" onclick="supEdit(' + x.id + ')">تعديل المنتج</button></div>', true) + '</div>');
}
function supEdit(id){
  PG = { k: "sedit:" + id, f: () => supEdit(id) };
  const x = SP.find(p => p.id === id); if(!x) return; EP = x; const m = imgs(x);
  PF.forEach(p => URL.revokeObjectURL(p.u)); PF = []; PFBASE = m.length;
  show(hdr() + '<div class="wrap narrow"><div style="margin-top:14px"><button class="btn ghost" onclick="goBack()">‹ رجوع للمنتج</button></div><h1>' + esc(x.name) + '</h1><div class="card">' +
  '<label for="en">اسم المنتج</label><input id="en" value="' + esc(x.name) + '">' +
  '<label for="ew">سعر القطعة الواحدة (₪)</label><input id="ew" type="number" min="1" inputmode="numeric" step="1" value="' + x.wholesale_price + '">' +
  '<label for="eqs">الكمية المتوفرة</label><input id="eqs" type="number" min="0" max="100" value="' + x.stock + '">' +
  '<label for="ed">وصف المنتج</label><textarea id="ed" rows="7">' + esc(x.description || "") + '</textarea>' +
  '<div class="card" style="background:var(--bg);margin:12px 0"><b>🔥 سعر الكمية (اختياري)</b><p class="sub">اتركه فاضي لإلغاء العرض. سعر جملة القطعة الواحدة: ' + money(x.wholesale_price) + '</p><div class="two"><div><label for="so_q">الكمية</label><input id="so_q" type="number" min="2" inputmode="numeric" value="' + (x.offer_qty || "") + '"></div><div><label for="so_p">سعر الجملة للكمية كلها (₪)</label><input id="so_p" type="number" min="1" inputmode="numeric" step="1" value="' + (x.offer_price || "") + '"></div></div></div>' +
  '<label>الصور الحالية (' + m.length + ' من ' + MAXIMG + ')</label>' + (m.length ? '<div class="thumbs">' + m.map(i => '<div class="th"><img src="' + esc(imgUrl(i.path)) + '" alt=""><button class="btn ghost" onclick="delImg(' + i.id + ')">حذف</button></div>').join("") + '</div>' : '<p class="sub">ما في صور بعد.</p>') +
  '<div id="pv"></div><button type="button" class="btn ghost" id="addb" onclick="$(\'ef\').click()">+ اختيار صور</button><input id="ef" type="file" accept="image/*" multiple hidden onchange="pickFiles(this)">' +
  '<div class="out" id="err"></div><button class="btn full" id="go" onclick="saveProd()">حفظ</button></div></div>');
  renderPV();
}
async function saveProd(){
  const files = PF.map(p => p.f), oq = Math.floor(+$("so_q").value) || 0, op = RI($("so_p").value);
  const nm = $("en").value.trim(), w = RI($("ew").value), stk = Math.floor(+$("eqs").value);
  if(!nm) return setErr("اكتب اسم المنتج.");
  if(!(w > 0)) return setErr("اكتب سعر القطعة الواحدة.");
  if(!(stk >= 0)) return setErr("الكمية غير صحيحة.");
  if(stk > 100) return setErr("الحد الأقصى 100 قطعة لكل منتج.");
  if(oq || op){
    if(oq < 2 || !(op > 0)) return setErr("للعرض اكتب عدد القطع (2 أو أكثر) وسعر الجملة لهذا العدد.");
    if(op >= oq * w) return setErr("سعر العرض لازم يكون أقل من " + oq + " × سعر الجملة العادي (" + money(oq * w) + ").");
  }
  $("go").disabled = true; $("go").textContent = "جارٍ الحفظ...";
  const { error } = await sb.from("products").update({ name: nm, wholesale_price: w, suggested_price: Math.max(Number(EP.suggested_price), w), stock: stk, description: $("ed").value.trim() || null, offer_qty: oq || null, offer_price: oq ? op : null }).eq("id", EP.id);
  if(error){ $("go").disabled = false; $("go").textContent = "حفظ"; return setErr(error.message + NEED5(error.message)); }
  const m = imgs(EP), bad = files.length ? await uploadImgs(EP.id, files, m.length ? m[m.length - 1].sort + 1 : 0) : [];
  const id = EP.id; PF.forEach(p => URL.revokeObjectURL(p.u)); PF = [];
  await supplierView(); supProduct(id);
  if(bad.length) alert("انحفظ التعديل لكن تعذر رفع بعض الصور:\n" + bad.join("\n"));
}
async function delImg(iid){
  if(!confirm("حذف هذه الصورة؟")) return;
  const i = EP.product_images.find(z => z.id === iid); if(!i) return;
  await sb.storage.from("products").remove([i.path]);
  const { error } = await sb.from("product_images").delete().eq("id", iid); if(error) return alert(error.message);
  const id = EP.id; await supplierView(); supEdit(id);
}
async function saveStock(id){
  const q = Math.floor(+$("st" + id).value);
  if(!(q >= 0)) return alert("الكمية غير صحيحة.");
  if(q > 100) return alert("الحد الأقصى 100 قطعة لكل منتج.");
  const { error } = await sb.from("products").update({ stock: q }).eq("id", id);
  if(error) return alert(error.message);
  supplierView();
}
function supOrders(){
  if(NOFN) return '<div class="card" style="margin-top:12px"><div class="out">لازم تنفّذ ملف SQL الخاص بالمرحلة الرابعة بـSupabase عشان تظهر الطلبات الواردة.</div></div>';
  const rows = SO.filter(r => r.status !== "cancelled");
  if(!rows.length) return '<div class="card" style="margin-top:12px"><p class="sub">ما في طلبات واردة بعد. أول ما يطلب تاجر من منتجاتك، بتظهر هون.</p></div>';
  const g = {}; rows.forEach(r => { (g[r.order_id] = g[r.order_id] || []).push(r); });
  return Object.keys(g).sort((a, b) => b - a).map(id => {
    const L = g[id], r0 = L[0], gross = L.reduce((a, r) => a + r.wholesale_price * r.qty, 0);
    return '<div class="card" style="margin-top:12px"><div class="row"><b>#' + id + '</b><span class="st ' + (r0.status === "delivered" ? "g" : "") + '">' + SSTAT[r0.status] + '</span></div>' +
      '<div class="sub">' + L.map(r => esc(r.product_name) + ' × ' + r.qty).join("، ") + '</div>' +
      '<div class="row"><span>سعر الجملة</span><b>' + money(r2(gross)) + '</b></div><div class="row"><span class="mg">صافيك بعد رسوم المنصة</span><b class="mg">' + money(r2(gross * (1 - EXITP / 100))) + '</b></div>' +
      (r0.status === "new" ? '<p class="sub">بانتظار تأكيد التاجر للطلب.</p>' : '') +
      (r0.status === "confirmed" ? (L.every(r => r.prep === "ready") ? '<div class="out" style="background:var(--okbg);color:var(--ok)">✅ أكدت جهوزية البضاعة. بانتظار استلام شركة التوصيل منك.</div>' : '<p class="sub">الطلب مؤكد. جهّز البضاعة، وأكّد جهوزيتها حتى تتسلّمها شركة التوصيل.</p><div class="row"><button class="btn" onclick="supPrep(' + id + ',true)">✅ جاهز للتسليم</button><button class="btn ghost" onclick="supPrep(' + id + ',false)">غير متوفر</button></div>') : '') + '</div>';
  }).join("");
}
const fdt = v => { if(!v) return ""; const d = new Date(v), p = n => String(n).padStart(2, "0"); return "\u2066" + p(d.getDate()) + "/" + p(d.getMonth() + 1) + "/" + d.getFullYear() + " · " + p(d.getHours()) + ":" + p(d.getMinutes()) + "\u2069"; };
const toLocalInput = v => { if(!v) return ""; const d = new Date(v), p = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes()); };
function shipStatus(o, ready){
  if(o.status === "new") return ["بانتظار تأكيد التاجر", ""];
  if(o.status === "confirmed") return ready ? ["جاهزة، بانتظار استلام شركة التوصيل", ""] : ["بانتظار جهوزية المورد", ""];
  if(o.status === "shipping") return ["🚚 مع شركة التوصيل", "g"];
  if(o.status === "delivered") return ["✅ تم التسليم", "g"];
  return ["ملغية", ""];
}
function shipBox(o){
  const rows = [["شركة التوصيل", o.courier_name], ["رقم التتبع", o.tracking_no], ["السائق", o.driver_name], ["جوال السائق", o.driver_phone ? '<span dir="ltr" style="unicode-bidi:isolate;display:inline-block">' + esc(o.driver_phone) + '</span><div style="margin-top:6px"><a target="_blank" rel="noopener" href="https://wa.me/' + waPhone(o.driver_phone) + '?text=' + encodeURIComponent("مرحبا، بخصوص الطلبية رقم " + o.id) + '" style="color:#fff;background:#25D366;border-radius:8px;padding:6px 12px;text-decoration:none;font-weight:700;margin-left:6px">💬 واتساب</a> <a href="tel:' + esc(o.driver_phone) + '" style="color:var(--pri);padding:6px 10px">📞 اتصال</a></div>' : ""], ["الموعد المحدد", fdt(o.eta)], ["تاريخ التسليم للشركة", fdt(o.shipped_at)]].filter(r => r[1]);
  return rows.length ? rows.map(r => '<div class="row"><span class="sub">' + r[0] + '</span><b>' + (r[0] === "جوال السائق" ? r[1] : esc(r[1])) + '</b></div>').join("") : '<div class="sub">ما انحدّدت تفاصيل التوصيل بعد.</div>';
}
function shipList(orders, ready){
  const L = orders.filter(o => o.status !== "cancelled").sort((a, b) => (b.status === "shipping") - (a.status === "shipping") || b.id - a.id);
  if(!L.length) return '<div class="card" style="margin-top:12px"><p class="sub">ما في شحنات بعد.</p></div>';
  return L.map(o => { const st = shipStatus(o, ready(o)); return '<div class="card" style="margin-top:12px"><div class="row"><b>#' + o.id + (o.city ? ' · ' + esc(o.city) : '') + '</b><span class="st ' + st[1] + '">' + st[0] + '</span></div>' + (o.items ? '<div class="sub">' + o.items + '</div>' : '') + shipBox(o) + '</div>'; }).join("");
}
function merchantShip(){ return shipList(ORDERS.map(o => Object.assign({}, o, { items: o.order_items.map(i => esc(i.products ? i.products.name : "") + ' × ' + i.qty).join("، ") })), o => o.order_items.every(i => i.prep === "ready")); }
function supShip(){
  const g = {}; SO.forEach(r => { (g[r.order_id] = g[r.order_id] || []).push(r); });
  return shipList(Object.keys(g).map(id => { const L = g[id], r = L[0]; return { id: +id, status: r.status, city: r.city, courier_name: r.courier_name, tracking_no: r.tracking_no, driver_name: r.driver_name, driver_phone: r.driver_phone, eta: r.eta, shipped_at: r.shipped_at, _ready: L.every(x => x.prep === "ready"), items: L.map(x => esc(x.product_name) + ' × ' + x.qty).join("، ") }; }), o => o._ready);
}
async function supPrep(id, ok){
  let note = null;
  if(!ok){ note = prompt("سبب عدم التوفر (اختياري). رح تنلغي الطلبية والمخزون يرجع:", ""); if(note === null) return; }
  const { error } = await sb.rpc("supplier_prepare", { o_id: id, p_ok: ok, p_note: note });
  if(error) return alert(error.message + (/supplier_prepare/.test(error.message) ? " — نفّذ ملف phase13.sql بـSupabase أولاً." : ""));
  await supplierView(); STAB = "ord"; drawSupplier();
}
function payListHTML(list){
  return list.length ? '<div class="card" style="margin-top:12px"><b>الدفعات المستلمة</b>' + list.map(x => '<div class="row"><span>' + new Date(x.paid_at).toLocaleDateString("en-GB") + (x.method ? ' · ' + esc(x.method) : '') + '</span><b>' + money(Number(x.amount)) + '</b></div>').join("") + '</div>' : '';
}
function balHTML(b){
  return b ? '<div class="card" style="margin-top:12px"><div class="row"><span class="sub">إجمالي المحقّق</span><b>' + money(Number(b.r_earned)) + '</b></div><div class="row"><span class="sub">المدفوع لك</span><b>' + money(Number(b.r_paid)) + '</b></div><div class="row"><span><b>المستحق لك الآن</b></span><b class="mg" style="font-size:22px">' + money(Number(b.r_due)) + '</b></div></div>' : '';
}
function supEarn(){
  const pend = SO.filter(r => r.status !== "cancelled" && !r.cod_received).reduce((a, r) => a + r.wholesale_price * r.qty * (1 - EXITP / 100), 0);
  const done = SL.reduce((a, x) => a + Number(x.amount), 0);
  return (SBAL ? balHTML(SBAL) : '<div class="card" style="margin-top:12px"><div class="sub">مستحقات محقّقة (بعد استلام المبلغ من شركة التوصيل)</div><div style="font-size:30px;font-weight:700" class="mg">' + money(r2(done)) + '</div></div>') +
    '<div class="card" style="margin-top:12px"><div class="row"><span class="sub">مستحقات قيد التنفيذ</span><b>' + money(r2(pend)) + '</b></div></div>' + payListHTML(SPAY) + tierCard("s") + archiveS();
}

// ===== الإدارة =====
let ATAB = "ov", AD = {}, AOPEN = null;
async function adminView(){
  const [o, p, c, l, pf, rt, st, bl, py] = await Promise.all([
    sb.from("orders").select("*, merchant:profiles!merchant_id(business_name, full_name, phone), order_items(qty, sale_price, wholesale_price, merchant_price, prep, products(name), supplier:profiles!supplier_id(business_name, phone, city, address))").order("id", { ascending: false }),
    sb.from("products").select("*, categories(name), supplier:profiles!supplier_id(business_name), product_images(id, path, sort)").order("id", { ascending: false }),
    sb.from("couriers").select("*").order("id"),
    sb.from("ledger").select("*"),
    sb.from("profiles").select("id, business_name, full_name, role, tier"),
    sb.from("returns").select("*, orders(id, customer_name, delivery_fee, city)").order("id", { ascending: false }),
    sb.from("settings").select("key, value"),
    sb.rpc("balances"),
    sb.from("payouts").select("*").order("paid_at", { ascending: false }).limit(15)
  ]);
  const bad = [o, p, c, l, pf].find(x => x.error); if(bad) return fail(bad.error.message);
  const SET = {}; (st.data || []).forEach(x => { SET[x.key] = Number(x.value); });
  AD = { orders: o.data || [], allp: p.data || [], pending: (p.data || []).filter(x => x.status === "pending"), couriers: c.data || [], ledger: l.data || [], profiles: pf.data || [], rets: rt.error ? [] : (rt.data || []), set: SET, bal: bl.error ? null : (bl.data || []), pays: py.error ? [] : (py.data || []), v7: !rt.error && !bl.error };
  const cr = await loadCats(true); AD.cats = cr.data || [];
  await loadInfo(); await loadCoinAdmin();
  drawAdmin();
}
function drawAdmin(){
  PG = null;
  if(AOPEN){ const h = AOPEN.t === "o" ? aOrderPage(AOPEN.id) : aProductPage(AOPEN.id); if(h){ show(hdr() + '<div class="wrap narrow" style="padding-bottom:96px"><div style="margin-top:14px"><button class="btn ghost" onclick="goBack()">‹ رجوع</button></div>' + h + '</div>' + aNav()); return; } AOPEN = null; }
  show(hdr() + '<div class="wrap" style="padding-bottom:96px">' +
    (ATAB === "ov" ? aOverview() : ATAB === "ord" ? aOrders() : ATAB === "prd" ? aProducts() : ATAB === "ret" ? aReturns() : ATAB === "shp" ? aShipTab() : ATAB === "set" ? aSettings() : ATAB === "wal" ? aWallets() : aAccounts()) + '</div>' + aNav());
}
function aNav(){
  const nPend = AD.pending.length, nShip = AD.orders.filter(o => o.status === "shipping").length, nRet = AD.rets.filter(r => r.status === "review").length, nOrd = AD.orders.filter(o => o.status !== "delivered" && o.status !== "cancelled").length;
  const g = k => "AOPEN=null;ATAB='" + k + "';drawAdmin()";
  return bnavHTML([["ov", "🏠", "نظرة عامة", 0, g("ov")], ["ord", "📦", "الطلبات", nOrd, g("ord")], ["prd", "🛍️", "المنتجات", nPend, g("prd")], ["shp", "🚚", "التوصيل", nShip, g("shp")], ["more", "☰", "المزيد", nRet, "aMore()"]], ["ret", "acc", "set", "wal"].includes(ATAB) ? "more" : ATAB);
}
function aMore(){ moreSheet([["↩️", "المرتجعات" + (AD.rets.filter(r => r.status === "review").length ? " (" + AD.rets.filter(r => r.status === "review").length + ")" : ""), "AOPEN=null;ATAB='ret';drawAdmin()"], ["🪙", "المحافظ", "AOPEN=null;ATAB='wal';drawAdmin()"], ["👥", "الحسابات", "AOPEN=null;ATAB='acc';drawAdmin()"], ["⚙️", "الإعدادات", "AOPEN=null;ATAB='set';drawAdmin()"], ["ℹ️", "من نحن", "aboutOpen()"]]); }const lsum = k => AD.ledger.filter(x => x.kind === k).reduce((a, x) => a + Number(x.amount), 0);
function kp(l, v, c){ return '<div class="card kp"><div class="sub">' + l + '</div><div class="v ' + (c || "") + '">' + v + '</div></div>'; }
function aOverview(){
  const O = AD.orders, n = s => O.filter(o => o.status === s).length, del = O.filter(o => o.status === "delivered");
  const sales = del.reduce((a, o) => a + itemsTotal(o), 0), wait = del.filter(o => !o.cod_received).reduce((a, o) => a + itemsTotal(o) + Number(o.delivery_fee), 0);
  return '<div class="two" style="margin-top:14px;gap:10px;grid-template-columns:1fr 1fr">' + kp("طلبات بانتظار الشحن", n("confirmed"), n("confirmed") ? "mg" : "") + kp("طلبات قيد التوصيل", n("shipping")) + kp("مبيعات مسلّمة", money(sales)) + kp("بانتظار التحصيل من التوصيل", money(wait)) +
    kp("منتجات بانتظار الموافقة", AD.pending.length) + kp("ربح المنصة (بعد التسوية)", money(lsum("platform_exit") + lsum("platform_delivery") + lsum("platform_markup")), "mg") +
    kp("مرتجعات بانتظار البتّ", AD.rets.filter(r => r.status === "review").length, AD.rets.some(r => r.status === "review") ? "mg" : "") + kp("رصيد صندوق الضمان", money(fundBal())) + '</div>' +
    '<h2 style="margin:18px 0 0">آخر المستجدات</h2>' + (AD.pending.length ? AD.pending.slice().sort((a, b) => b.id - a.id).slice(0, 5).map(p => '<div class="card" style="margin-top:8px;cursor:pointer" onclick="AOPEN={t:\'p\',id:' + p.id + '};drawAdmin()"><div class="row"><b>منتج جديد: ' + esc(p.name) + '</b><span class="st">بانتظار الموافقة</span></div><div class="sub">' + esc(p.supplier ? p.supplier.business_name : "") + '</div></div>').join("") : '') +
    (O.length ? O.slice(0, 6).map(o => '<div class="card" style="margin-top:8px;cursor:pointer" onclick="AOPEN={t:\'o\',id:' + o.id + '};drawAdmin()"><div class="row"><b>طلبية #' + o.id + ' · ' + esc(o.customer_name) + '</b><span class="st ' + (o.status === "delivered" ? "g" : "") + '">' + OST[o.status] + '</span></div><div class="sub">' + o.order_items.map(i => esc(i.products ? i.products.name : "") + ' × ' + i.qty).join("، ") + ' · ' + money(itemsTotal(o) + Number(o.delivery_fee)) + '</div></div>').join("") : '<p class="sub">ما في طلبيات بعد.</p>') +
    '<p class="sub" style="margin-top:14px">إجمالي الطلبيات: ' + O.length + ' · عدد الحسابات: ' + AD.profiles.length + '</p>';
}
function aOrders(){
  const list = AD.orders.filter(o => o.status !== "cancelled");
  if(!list.length) return '<div class="card" style="margin-top:12px"><p class="sub">ما في طلبيات بعد.</p></div>';
  return list.map(o => aOrderCard(o)).join("");
}
function aOrderCard(o, full){
  { const tot = itemsTotal(o) + Number(o.delivery_fee), m = o.merchant ? (o.merchant.business_name || o.merchant.full_name) : "—";
    let act = "";
    if(o.status === "new") act = '<span class="sub">بانتظار تأكيد التاجر</span>';
    else if(o.status === "confirmed" && o.order_items.some(i => i.prep !== "ready")) act = '<div class="st">بانتظار المورد يأكّد جهوزية البضاعة</div>';
    else if(o.status === "confirmed") act = '<div class="st g" style="margin-bottom:8px">المورد جهّز البضاعة ✅</div><div class="two"><div><label for="co' + o.id + '">شركة التوصيل</label><select id="co' + o.id + '"><option value="">اختر</option>' + AD.couriers.map(c => '<option value="' + c.id + '">' + esc(c.name) + '</option>').join("") + '</select></div><div><label for="tr' + o.id + '">رقم التتبع (اختياري)</label><input id="tr' + o.id + '"></div></div>' + shipFields(o) + '<button class="btn full" onclick="aShip(' + o.id + ')">تسليم لشركة التوصيل</button>';
    else if(o.status === "shipping") act = (full ? '<div class="card" style="background:var(--bg);margin:10px 0"><b>تعديل تفاصيل التوصيل (السائق والموعد)</b>' + shipFields(o) + '<div class="out" id="err' + o.id + '"></div><button class="btn full" style="margin-top:8px" onclick="aSaveShip(' + o.id + ')">حفظ التفاصيل</button></div>' : '') + '<button class="btn full" onclick="aDeliver(' + o.id + ')">تم التسليم للزبون</button>';
    else if(o.status === "delivered") act = o.cod_received ? '<span class="st g">تمت التسوية</span>' : '<button class="btn full" onclick="aSettle(' + o.id + ')">تأكيد استلام ' + money(tot) + ' من شركة التوصيل</button>';
    const co = AD.couriers.find(c => c.id === o.courier_id);
    return '<div class="card" style="margin-top:12px">' + (full ? '' : '<div style="cursor:pointer" onclick="AOPEN={t:\'o\',id:' + o.id + '};drawAdmin()">') + '<div class="row"><b>#' + o.id + ' · ' + esc(m) + '</b><span class="st ' + (o.status === "delivered" ? "g" : "") + '">' + OST[o.status] + '</span></div>' +
      '<div class="sub">' + o.order_items.map(i => esc(i.products ? i.products.name : "منتج") + ' × ' + i.qty + ' (' + esc(i.supplier ? i.supplier.business_name : "") + ')').join("، ") + '</div>' +
      '<div class="sub">الزبون: ' + esc(o.customer_name) + ' · ' + esc(o.customer_phone) + ' · ' + esc(o.city) + '، ' + esc(o.address) + '</div>' +
      (co ? '<div class="sub">' + esc(co.name) + (o.tracking_no ? ' · تتبع ' + esc(o.tracking_no) : '') + '</div>' : '') +
      '<div class="row"><span>المبلغ المطلوب تحصيله</span><b>' + money(tot) + '</b></div>' + (full ? '' : '<div class="sub" style="color:var(--pri)">اضغط لفتح الصفحة الكاملة ←</div></div>') + act + (["new", "confirmed", "shipping"].includes(o.status) ? '<button class="btn ghost full" onclick="editOrder(' + o.id + ',\'a\')">تعديل بيانات الزبون</button><button class="btn ghost full" style="margin-top:8px" onclick="aCancel(' + o.id + ')">إلغاء الطلبية</button>' : '') + '</div>';
  }
}
let APF = "all";
function aProducts(){
  if(!AD.allp.length) return '<div class="card" style="margin-top:12px"><p class="sub">ما في منتجات بعد.</p></div>';
  const bad = 'background:transparent;color:var(--bad);border:1px solid var(--bad)';
  const ord = { pending: 0, approved: 1, rejected: 2 };
  const nClr = AD.allp.filter(isClr).length, nPen = AD.pending.length;
  let list = AD.allp.slice().sort((a, b) => ord[a.status] - ord[b.status] || b.id - a.id);
  if(APF === "clr") list = list.filter(isClr); else if(APF === "pen") list = list.filter(p => p.status === "pending");
  const chip = (k, t) => '<button class="chip' + (APF === k ? " on" : "") + '" onclick="APF=\'' + k + '\';drawAdmin()">' + t + '</button>';
  return '<div class="chips">' + chip("all", "الكل (" + AD.allp.length + ")") + chip("clr", "🔥 عروض الحرق (" + nClr + ")") + chip("pen", "بانتظار الموافقة (" + nPen + ")") + '</div>' +
  (list.length ? list.map(p => {
    const b = p.status === "pending" ? '<span class="st">بانتظار الموافقة</span>' : p.status === "approved" ? '<span class="st g">موافق عليه</span>' : '<span class="st" style="' + bad + '">مرفوض</span>';
    return '<div class="card" style="margin-top:12px' + (isClr(p) ? ';border-color:#d6361f' : '') + '"><div style="cursor:pointer" onclick="AOPEN={t:\'p\',id:' + p.id + '};drawAdmin()"><div class="row"><b>' + esc(p.name) + '</b>' + b + '</div><div class="sub">' + esc(p.supplier ? p.supplier.business_name : "") + ' · ' + esc(p.categories ? p.categories.name : "") + '</div>' +
      (isClr(p) ? '<div style="color:#d6361f;font-weight:700;margin-top:4px">🔥 عرض حرق: <span class="old">' + money(p.regular_price) + '</span> ← ' + money(mp(p)) + ' (خصم ' + clrPct(p) + '%)</div>' : '') +
      '<div class="row"><span>مورد <b>' + money(p.wholesale_price) + '</b> · تاجر <b>' + money(mp(p)) + '</b> · ' + (Number(p.suggested_price) > mp(p) ? 'بيع للزبون <b>' + money(p.suggested_price) + '</b>' : '<b class="mg">لسا ما انحدد سعر البيع للزبون</b>') + ' · مخزون ' + p.stock + '</span></div>' +
      (p.offer_qty ? '<div class="mg">🔥 مورد: ' + offerTxt(p) + ' · تاجر: ' + offerTxt(p, true) + '</div>' : '') +
      (p.description ? '<p class="desc sub">' + esc(p.description).slice(0, 140) + (p.description.length > 140 ? '...' : '') + '</p>' : '') + '<div class="sub" style="color:var(--pri)">اضغط لفتح الصفحة الكاملة ←</div></div>' +
      '</div>';
  }).join("") : '<div class="card" style="margin-top:12px"><p class="sub">ما في منتجات بهالفلتر.</p></div>');
}

let AIX = null, AIMG = null, AIRES = null;
const aiErr = async error => { let m = error.message || String(error); try{ const j = await error.context.json(); if(j && j.error) m = j.error; }catch(_){} return m; };
function aAiCard(id){
  const p = AD.allp.find(x => x.id === id), list = p ? imgs(p) : []; AIMG = list[0] ? list[0].id : null;
  return '<div class="card" style="background:var(--bg);margin:12px 0 0;border-color:#f7c531"><b>✨ أدوات الذكاء الاصطناعي</b><p class="sub">مجانية للإدارة. كل نتيجة بتراجعها وبتعدّلها قبل التطبيق.</p>' +
    '<button class="btn full" id="ai_b" onclick="aAiRun(' + id + ')">✨ تحسين الاسم والوصف</button>' +
    '<button class="btn ghost full" id="ai_s" style="margin-top:8px" onclick="aAiResearch(' + id + ')">🔎 بحث ومعلومات وصور من الإنترنت</button>' +
    (list.length ? '<div style="margin-top:12px"><b>🖼️ تحسين جودة صور المورد</b><div style="display:flex;gap:8px;overflow-x:auto;padding:6px 0">' + list.map((i, n) => '<img src="' + imgUrl(i.path) + '" data-a="' + i.id + '" onclick="aImgPick(' + i.id + ')" style="width:64px;height:64px;object-fit:cover;border-radius:10px;border:3px solid ' + (n === 0 ? "var(--pri)" : "transparent") + ';flex:none;cursor:pointer" alt="">').join("") + '</div>' +
      '<div class="two"><button class="btn ghost" onclick="aImgRun(' + id + ',\'enhance\')">✨ تحسين الجودة</button><button class="btn ghost" onclick="aImgRun(' + id + ',\'removebg\')">✂️ إزالة الخلفية</button></div><button class="btn full" style="margin-top:8px" onclick="aImgRun(' + id + ',\'scenes\')">🎬 3 صور تسويقية (ماسك المنتج، استعمال، استوديو)</button></div>' : '') +
    '<div class="out" id="ai_e"></div><div id="ai_r"></div></div>';
}
function aImgPick(i){ AIMG = i; document.querySelectorAll("img[data-a]").forEach(e => e.style.borderColor = +e.dataset.a === i ? "var(--pri)" : "transparent"); }
async function aAiRun(id){
  const b = $("ai_b"), e = $("ai_e"); e.textContent = ""; $("ai_r").innerHTML = ""; b.disabled = true; b.textContent = "جاري التحسين...";
  try{
    const { data, error } = await sb.functions.invoke("ai-promo", { body: { mode: "improve", product_id: id } });
    if(error) throw new Error(await aiErr(error));
    if(data && data.error) throw new Error(data.error);
    $("ai_r").innerHTML = aAiForm(id, data.name, data.description);
  }catch(err){ e.textContent = /not found|404/i.test(err.message) ? "ميزة الذكاء الاصطناعي لسا ما انفعّلت بالنظام (دالة ai-promo)." : err.message; }
  b.disabled = false; b.textContent = "✨ تحسين الاسم والوصف";
}
const aAiForm = (id, name, desc) => '<label for="ai_n">الاسم المقترح</label><input id="ai_n" value="' + esc(name) + '"><label for="ai_d">الوصف المقترح</label><textarea id="ai_d" rows="8">' + esc(desc) + '</textarea><button class="btn full" style="margin-top:8px" onclick="aAiApply(' + id + ')">تطبيق على المنتج</button>';
async function aAiResearch(id){
  const b = $("ai_s"), e = $("ai_e"); e.textContent = ""; $("ai_r").innerHTML = ""; b.disabled = true; b.textContent = "جاري البحث... ممكن ياخد نصف دقيقة";
  try{
    const { data, error } = await sb.functions.invoke("ai-promo", { body: { mode: "research", product_id: id } });
    if(error) throw new Error(await aiErr(error));
    if(data && data.error) throw new Error(data.error);
    const desc = [data.description, data.brand ? "الماركة: " + data.brand : "", (data.specs || []).length ? "المواصفات:\n" + data.specs.map(s => "• " + s).join("\n") : ""].filter(Boolean).join("\n\n");
    AIX = data;
    $("ai_r").innerHTML = '<div class="sub" style="margin-top:8px">درجة الثقة: <b>' + ({ high: "عالية", medium: "متوسطة", low: "منخفضة — راجع كل شي" }[data.confidence] || data.confidence) + '</b></div>' + aAiForm(id, data.name, desc) +
      (data.images && data.images.length ? '<h2 style="margin:14px 0 6px">صور من الإنترنت</h2><p class="sub">الصور تابعة لأصحابها. تأكد إنك مخوّل تستعملها قبل الإضافة.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' + data.images.map((im, n) => '<div class="card" style="margin:0;padding:8px;text-align:center"><img src="' + esc(im.url) + '" referrerpolicy="no-referrer" style="width:100%;height:110px;object-fit:contain;border-radius:8px" alt="" onerror="this.parentNode.style.display=\'none\'"><button class="btn ghost full" style="margin-top:6px;padding:4px" onclick="aImgAdd(' + id + ',' + n + ')">➕ أضف للمنتج</button></div>').join("") + '</div>' : '<p class="sub" style="margin-top:10px">ما لقيت صور مناسبة من المصادر.</p>') +
      (data.pages && data.pages.length ? '<h2 style="margin:14px 0 6px">المصادر</h2>' + data.pages.map(u => '<a href="' + esc(u) + '" target="_blank" rel="noopener" style="display:block;overflow-wrap:anywhere;margin-bottom:4px">' + esc(u) + '</a>').join("") : '');
  }catch(err){ e.textContent = /not found|404/i.test(err.message) ? "ميزة الذكاء الاصطناعي لسا ما انفعّلت بالنظام (دالة ai-promo)." : err.message; }
  b.disabled = false; b.textContent = "🔎 بحث ومعلومات وصور من الإنترنت";
}
async function aImgAdd(id, n){
  const im = AIX && AIX.images && AIX.images[n]; if(!im) return; const e = $("ai_e"); e.textContent = "جاري إضافة الصورة...";
  const { data, error } = await sb.functions.invoke("ai-image", { body: { mode: "add_url", product_id: id, url: im.url } });
  if(error) return e.textContent = await aiErr(error);
  if(data && data.error) return e.textContent = data.error;
  toast("✅ انضافت الصورة"); await adminView();
}
async function aImgRun(id, mode){
  const e = $("ai_e"); e.textContent = "جاري المعالجة... ممكن ياخد ثواني."; $("ai_r").innerHTML = "";
  try{
    const { data, error } = await sb.functions.invoke("ai-image", { body: { product_id: id, image_id: AIMG, mode } });
    if(error) throw new Error(await aiErr(error));
    if(data && data.error) throw new Error(data.error);
    AIRES = data.images || [{ kind: "", image: data.image, mime: data.mime }]; e.textContent = data.note ? "⚠️ " + data.note : "";
    const LB = { hand: "🤲 ماسك المنتج", use: "🏠 بالاستعمال", studio: "📷 استوديو" };
    $("ai_r").innerHTML = AIRES.map((o, n) => '<div style="margin-top:10px">' + (o.kind ? '<b>' + (o.label || LB[o.kind] || '') + '</b>' : '') + '<div style="text-align:center;background:repeating-conic-gradient(#8883 0 25%,#0000 0 50%) 0 0/16px 16px;border-radius:12px;padding:6px;margin-top:4px"><img src="data:' + o.mime + ';base64,' + o.image + '" style="max-width:100%;border-radius:10px" alt=""></div><div class="two" style="margin-top:6px"><button class="btn" onclick="aImgApply(' + id + ',' + n + ',false)">استبدال المختارة</button><button class="btn ghost" onclick="aImgApply(' + id + ',' + n + ',true)">إضافة كجديدة</button></div></div>').join("") + '<p class="sub">الاستبدال بيطبّق على الصورة المختارة فقط، والأصلية بتضل محفوظة بالتخزين.</p>';
  }catch(err){ e.textContent = /not found|404/i.test(err.message) ? "ميزة الصور لسا ما انفعّلت بالنظام (دالة ai-image)." : err.message; }
}
async function aImgApply(id, n, asNew){
  if(!AIRES || !AIRES[n]) return; const e = $("ai_e"); e.textContent = "جاري الحفظ...";
  const { data, error } = await sb.functions.invoke("ai-image", { body: { mode: asNew ? "add_b64" : "apply", product_id: id, image_id: AIMG, image: AIRES[n].image, mime: AIRES[n].mime } });
  if(error) return e.textContent = await aiErr(error);
  if(data && data.error) return e.textContent = data.error;
  toast("✅ انحدّثت الصورة"); await adminView();
}
async function aAiApply(id){
  const { error } = await sb.rpc("admin_set_content", { p_id: id, p_name: $("ai_n").value, p_desc: $("ai_d").value });
  if(error) return $("ai_e").textContent = error.message + (/admin_set_content/.test(error.message) ? " — نفّذ phase28.sql بـSupabase." : "");
  toast("✅ انحدّث المنتج"); await adminView();
}
function aProductPage(id){
  const p = AD.allp.find(x => x.id === id); if(!p) return "";
  const b = p.status === "pending" ? '<span class="st">بانتظار الموافقة</span>' : p.status === "approved" ? '<span class="st g">موافق عليه</span>' : '<span class="st" style="color:var(--bad);border:1px solid var(--bad)">مرفوض</span>';
  return detailCard(p, '<div class="row" style="margin-top:12px"><span>المورد: <b>' + esc(p.supplier ? p.supplier.business_name : "—") + '</b></span>' + b + '</div>' +
    aAiCard(p.id) + '<div class="card" style="background:var(--bg);margin:12px 0 0"><b>تسعير الإدارة</b>' +
    '<div class="row"><span>سعر المورد للقطعة</span><b>' + money(p.wholesale_price) + '</b></div>' + (p.offer_qty ? '<div class="row"><span>عرض المورد</span><b>' + offerTxt(p) + '</b></div>' : '') +
    '<div class="row"><span>+ ' + (AD.set.merchant_markup_pct == null ? 10 : AD.set.merchant_markup_pct) + '% ربح المنصة تلقائياً</span><b>' + money(Math.round(Number(p.wholesale_price) * (1 + (AD.set.merchant_markup_pct == null ? 10 : AD.set.merchant_markup_pct) / 100) * 100) / 100) + '</b></div>' +
    '<p class="sub">زيد عليه ربح المنصة والشحن والتوصيل إذا بدك، وهذا هو السعر النهائي للتاجر.</p>' +
    '<label for="am" style="margin-top:0">السعر النهائي للتاجر (₪)</label><input id="am" type="number" min="' + p.wholesale_price + '" inputmode="numeric" step="1" value="' + mp(p) + '">' +
    '<label for="ap">سعر البيع المقترح للزبون (₪)</label><input id="ap" type="number" min="' + p.wholesale_price + '" inputmode="numeric" step="1" value="' + (Number(p.suggested_price) > mp(p) ? p.suggested_price : "") + '"><div class="out" id="err"></div><div class="row" style="margin-top:10px">' +
    (p.status === "pending" ? '<button class="btn" onclick="aApprove(' + p.id + ')">حفظ الأسعار وموافقة</button><button class="btn ghost" onclick="aReview(' + p.id + ',false)">رفض</button>' : '<button class="btn" onclick="aSetPrice(' + p.id + ')">حفظ الأسعار</button>') + '</div></div>' + aClearCard(p));
}
function aOrderPage(id){
  const o = AD.orders.find(x => x.id === id); if(!o) return "";
  const m = o.merchant ? (o.merchant.business_name || o.merchant.full_name) : "—", it = itemsTotal(o), tot = it + Number(o.delivery_fee);
  const lines = o.order_items.map(i => '<div class="card" style="background:var(--bg);margin:8px 0"><b>' + esc(i.products ? i.products.name : "منتج") + '</b> × ' + i.qty + '<div class="sub">المورد: ' + esc(i.supplier ? i.supplier.business_name : "") + '</div><div class="row"><span>بيع للزبون (للقطعة)</span><b>' + money(i.sale_price) + '</b></div><div class="row"><span>سعر المورد (للقطعة)</span><b>' + money(Math.round(i.wholesale_price * 100) / 100) + '</b></div><div class="row"><span>سعر التاجر (للقطعة)</span><b>' + money(Math.round(ic(i) * 100) / 100) + '</b></div><div class="row"><span>مجموع المورد</span><b>' + money(Math.round(i.wholesale_price * i.qty * 100) / 100) + '</b></div><div class="row"><span>ربح المنصة من الفرق</span><b>' + money(Math.round((ic(i) - i.wholesale_price) * i.qty * 100) / 100) + '</b></div></div>').join("");
  const prof = Math.round(o.order_items.reduce((a, i) => a + (i.sale_price - ic(i)) * i.qty, 0) * 100) / 100;
  return '<div class="card" style="margin-top:12px"><div class="row"><h1 style="margin:0">طلبية #' + o.id + '</h1><span class="st ' + (o.status === "delivered" ? "g" : "") + '">' + OST[o.status] + '</span></div>' +
    '<div class="sub">' + (o.created_at ? new Date(o.created_at).toLocaleString("ar", { dateStyle: "medium", timeStyle: "short" }) : "") + '</div>' +
    '<h2 style="margin:14px 0 0">التاجر</h2><p>' + esc(m) + '</p><h2 style="margin:10px 0 0">الزبون</h2><p>' + esc(o.customer_name) + ' · ' + esc(o.customer_phone) + '<br>' + esc(o.city) + '، ' + esc(o.address) + ' (' + (o.area === "israel" ? "الداخل" : "الضفة") + ')</p>' +
    '<h2 style="margin:10px 0 0">المنتجات</h2>' + lines + (o.courier_name || o.driver_name || o.eta ? '<h2 style="margin:10px 0 0">التوصيل</h2>' + shipBox(o) : '') +
    '<div class="row"><span>ثمن المنتجات</span><b>' + money(it) + '</b></div><div class="row"><span>رسوم التوصيل</span><b>' + money(o.delivery_fee) + '</b></div><div class="row"><span>المطلوب تحصيله</span><b>' + money(tot) + '</b></div><div class="row"><span>ربح التاجر</span><b class="mg">' + money(prof) + '</b></div></div>' + aOrderCard(o, true);
}
const fundBal = () => Math.round(((AD.set.guarantee_pct || 0) / 100 * (lsum("platform_exit") + lsum("platform_delivery") + lsum("platform_markup")) + lsum("guarantee_claim")) * 100) / 100;
async function aUpd(id, patch){ const { error } = await sb.from("orders").update(patch).eq("id", id); if(error) return alert(error.message); adminView(); }
function shipFields(o){
  return '<div class="two"><div><label for="dn' + o.id + '">اسم السائق</label><input id="dn' + o.id + '" value="' + esc(o.driver_name || "") + '"></div><div><label for="dp' + o.id + '">جوال السائق</label><input id="dp' + o.id + '" type="tel" inputmode="tel" value="' + esc(o.driver_phone || "") + '"></div></div><label for="de' + o.id + '">موعد التوصيل المحدد</label><input id="de' + o.id + '" type="datetime-local" value="' + toLocalInput(o.eta) + '">';
}
const shipPatch = id => ({ driver_name: $("dn" + id).value.trim() || null, driver_phone: $("dp" + id).value.trim() || null, eta: $("de" + id).value ? new Date($("de" + id).value).toISOString() : null });
const waPhone = p => { let d = String(p || "").replace(/\D/g, ""); if(d.startsWith("00")) d = d.slice(2); else if(d.startsWith("0")) d = "972" + d.slice(1); return d; };
const waBtn = (phone, text, label) => phone ? '<a class="btn ghost" style="display:block;text-align:center;text-decoration:none;margin-top:8px" target="_blank" rel="noopener" href="https://wa.me/' + waPhone(phone) + '?text=' + encodeURIComponent(text) + '">' + label + '</a>' : '<div class="sub" style="margin-top:8px">' + label + ': ما في رقم جوال.</div>';
function driverMsg(o){
  const tot = itemsTotal(o) + Number(o.delivery_fee), g = {};
  o.order_items.forEach(i => { const k = i.supplier ? i.supplier.business_name : "—"; (g[k] = g[k] || { s: i.supplier || {}, it: [] }).it.push((i.products ? i.products.name : "") + " × " + i.qty); });
  return "مرحباً" + (o.driver_name ? " " + o.driver_name : "") + "،\nطلبية رقم #" + o.id + (o.tracking_no ? " (تتبع " + o.tracking_no + ")" : "") + "\n\n📍 الاستلام من:\n" +
    Object.keys(g).map(k => "• " + k + (g[k].s.phone ? " — " + g[k].s.phone : "") + "\n  " + [g[k].s.city, g[k].s.address].filter(Boolean).join("، ") + "\n  البضاعة: " + g[k].it.join("، ")).join("\n") +
    "\n\n📦 التسليم إلى:\n• الزبون: " + o.customer_name + " — " + o.customer_phone + "\n  " + o.city + "، " + o.address + "\n\n💰 المبلغ المطلوب تحصيله: " + tot + " ₪ (كاش عند الاستلام)" +
    (o.eta ? "\n🕒 الموعد المحدد: " + fdt(o.eta).replace(/[\u2066\u2069]/g, "") : "") + "\nشكراً لك.";
}
function waButtons(o){
  const m = o.merchant || {}, sup = {}; o.order_items.forEach(i => { if(i.supplier) sup[i.supplier.business_name] = i.supplier; });
  const st = o.status === "shipping" ? "طلبيتك مع شركة التوصيل" + (o.eta ? "، الموعد المتوقع " + fdt(o.eta).replace(/[\u2066\u2069]/g, "") : "") + (o.driver_name ? "، السائق " + o.driver_name + (o.driver_phone ? " " + o.driver_phone : "") : "") : o.status === "delivered" ? "تم تسليم طلبيتك للزبون ✅" : "تحديث على طلبيتك";
  return waBtn(o.driver_phone, driverMsg(o), "📲 إرسال بيانات الطلب للسائق بواتساب") +
    waBtn(m.phone, "مرحباً " + (m.business_name || m.full_name || "") + "،\nطلبية #" + o.id + " (" + o.customer_name + "): " + st, "📲 تحديث للتاجر بواتساب") +
    Object.keys(sup).map(k => waBtn(sup[k].phone, "مرحباً " + k + "،\nطلبية #" + o.id + " جاهزة للاستلام من قبل شركة التوصيل" + (o.driver_name ? " (السائق " + o.driver_name + (o.driver_phone ? " " + o.driver_phone : "") + ")" : "") + (o.eta ? "، الموعد " + fdt(o.eta).replace(/[\u2066\u2069]/g, "") : "") + ".", "📲 تنبيه للمورد " + esc(k) + " بواتساب")).join("");
}
const SETLAB = [
  ["المنصة", [["merchant_markup_pct", "ربح المنصة فوق سعر المورد، على كل قطعة (%)"], ["exit_pct", "عمولة الخروج من سعر المورد (%)"], ["delivery_pct", "ربح المنصة من رسوم التوصيل (%)"], ["guarantee_pct", "صندوق الضمان من ربح المنصة (%)"], ["listing_fee", "رسم إدراج المنتج (₪)"]]],
  ["رسوم التوصيل (₪)", [["delivery_fee_israel", "الداخل"], ["delivery_fee_west_bank", "الضفة"]]],
  ["المستويات (عدد القطع، تراكمي)", [["tier_bronze", "برونزي من"], ["tier_silver", "فضي من"], ["tier_gold", "ذهبي من"], ["tier_diamond", "ألماسي من"], ["tier_elite", "النخبة من"]]],
  ["الإرجاع", [["return_window_days", "مدة طلب الإرجاع/التبديل بعد التسليم (أيام)"]]]
];
function aClearCard(p){
  if(p.status !== "approved") return "";
  const on = isClr(p);
  return '<div class="card" style="background:var(--bg);margin:12px 0 0"><b>🔥 عرض حرق (للتجار)</b>' +
    (on ? '<p class="sub">العرض شغّال: السعر العادي <b>' + money(p.regular_price) + '</b> ← سعر الحرق <b>' + money(mp(p)) + '</b> (خصم ' + clrPct(p) + '%). حساب المورد ما بيتغير والمنصة بتتحمل الفرق من هامشها.</p>' :
      '<p class="sub">حدد سعراً مخفّضاً للتاجر وبيظهر المنتج بتبويب "عروض" عند كل التجار. سعر المورد: ' + money(p.wholesale_price) + ' · السعر العادي للتاجر: ' + money(mp(p)) + '. بدون حدود زمنية أو كمية.</p>' +
      '<label for="clp" style="margin-top:0">سعر الحرق للتاجر (₪)</label><input id="clp" type="number" inputmode="numeric" step="1" min="' + Math.ceil(p.wholesale_price) + '" max="' + (Math.ceil(mp(p)) - 1) + '">') +
    '<div class="out" id="errc2"></div><div class="row" style="margin-top:10px">' + (on ? '<button class="btn ghost" onclick="aClear(' + p.id + ',false)">إلغاء العرض ورجوع السعر العادي</button>' : '<button class="btn" onclick="aClear(' + p.id + ',true)">تفعيل عرض الحرق</button>') + '</div></div>';
}
async function aClear(id, on){
  const e = $("errc2"); if(e) e.textContent = "";
  let v = null;
  if(on){ v = RI($("clp").value); if(!(v > 0)){ e.textContent = "اكتب سعر الحرق."; return; } }
  const { error } = await sb.rpc("admin_set_clearance", { p_id: id, p_price: v, p_on: on });
  if(error){ if(e) e.textContent = error.message + (/admin_set_clearance/.test(error.message) ? " — نفّذ ملف phase24.sql بـSupabase أولاً." : ""); return; }
  adminView();
}
function aInfoCard(){
  return '<div class="card" style="margin-top:12px"><b>ℹ️ من نحن ووسائل التواصل</b><p class="sub">بتظهر لكل التجار والموردين وبصفحة الدخول. اترك الخانة فاضية لإخفاء الوسيلة.</p>' +
    '<label for="inf_about" style="margin-top:0">نبذة عن المنصة</label><textarea id="inf_about" rows="3">' + esc(INFO.about || "") + '</textarea>' +
    INFO_CH.map(c => '<label for="inf_' + c[0] + '">' + c[2] + ' ' + c[1] + '</label><input id="inf_' + c[0] + '" dir="ltr" value="' + esc(INFO[c[0]] || "") + '" placeholder="' + c[3] + '">').join("") +
    '<div class="out" id="erri"></div><button class="btn full" style="margin-top:12px" onclick="aSaveInfo()">حفظ</button></div>';
}
async function aSaveInfo(){
  const keys = ["about"].concat(INFO_CH.map(c => c[0]));
  const rows = keys.map(k => ({ key: k, value: ($("inf_" + k).value || "").trim() }));
  const { error } = await sb.from("site_info").upsert(rows);
  if(error) return $("erri").textContent = error.message + (/site_info/.test(error.message) ? " — نفّذ ملف phase24.sql بـSupabase أولاً." : "");
  alert("تم الحفظ."); adminView();
}

async function loadCoinAdmin(){
  try{
    const [w, c, p, l] = await Promise.all([sb.from("coin_wallets").select("*"), sb.from("coin_costs").select("*").order("sort"), sb.from("coin_plans").select("*").order("sort"), sb.from("coin_ledger").select("user_id,delta,kind,paid,created_at").limit(5000)]);
    AD.cled = l.error ? [] : (l.data || []);
    AD.wal = w.error ? null : (w.data || []); COSTS = c.error ? [] : (c.data || []); CPLANS = p.error ? [] : (p.data || []);
  }catch(e){ AD.wal = null; }
}
function aCoinCard(){
  if(!AD.wal) return '<div class="card" style="margin-top:12px"><b>🪙 الكوينز</b><div class="out">نفّذ ملف phase25.sql بـSupabase لتفعيل نظام الكوينز.</div></div>';
  const acc = AD.profiles.filter(p => p.role === "merchant" || p.role === "supplier");
  const bal = id => { const w = AD.wal.find(x => x.user_id === id); return w ? Number(w.balance) : 0; };
  return '<details class="card fold" style="margin-top:12px"><summary>🪙 كوينز الحسابات (' + acc.length + ')</summary><p class="sub">فعّل الباقة بعد ما تستلم الدفع، أو أضف كوينز يدوياً.</p>' +
    (acc.length ? acc.map(p => '<div class="row" style="border-top:1px solid var(--ln);padding:8px 0"><span>' + esc(p.business_name || p.full_name || p.phone || "بدون اسم") + ' <span class="sub">· ' + (p.role === "merchant" ? "تاجر" : "مورد") + '</span></span><span style="display:flex;gap:8px;align-items:center"><b>' + bal(p.id).toLocaleString("en-US") + '</b><button class="btn ghost" style="padding:4px 12px" onclick="aCoinOpen(\'' + p.id + '\')">إدارة</button></span></div>').join("") : '<p class="sub">ما في حسابات.</p>') + '</details>';
}

function aWallets(){
  if(!AD.wal) return '<div class="card"><b>🪙 المحافظ</b><div class="out">نفّذ phase25.sql ثم phase26.sql بـSupabase لتفعيل نظام الكوينز.</div></div>';
  const bal = id => { const w = AD.wal.find(x => x.user_id === id); return w ? Number(w.balance) : 0; };
  const now = new Date(), live = id => { const w = AD.wal.find(x => x.user_id === id); return w && w.plan_until && new Date(w.plan_until) > now; };
  const mk = role => AD.profiles.filter(p => p.role === role).sort((a, b) => bal(b.id) - bal(a.id));
  const col = (title, list) => '<div class="wcol"><div class="wh">' + title + ' (' + list.length + ')</div>' + (list.map(p => '<a href="#" class="wit" onclick="aCoinOpen(\'' + p.id + '\');return false"><div class="wn">' + esc(p.business_name || p.full_name || p.phone || "بدون اسم") + '</div><div class="wb">🪙 ' + bal(p.id).toLocaleString("en-US") + '</div><div class="ws">' + (live(p.id) ? "✅ باقة فعّالة" : "بدون باقة") + '</div></a>').join("") || '<p class="sub">لا يوجد</p>') + '</div>';
  const L = AD.cled || [], sum = (f, k) => L.filter(f).reduce((a, x) => a + Number(x[k] || 0), 0);
  const sales = sum(x => x.kind === "plan", "paid"), issued = sum(x => x.delta > 0, "delta"), spent = -sum(x => x.kind === "spend", "delta"), refunded = sum(x => x.kind === "refund", "delta"), held = AD.wal.reduce((a, x) => a + Number(x.balance), 0);
  const n30 = sum(x => x.kind === "plan" && new Date(x.created_at) > new Date(Date.now() - 30 * 864e5), "paid");
  const subs = AD.wal.filter(w => w.plan_until && new Date(w.plan_until) > now).length;
  const st = (t, v) => '<div class="wst"><div class="sub">' + t + '</div><b>' + v + '</b></div>';
  return '<style>.wgrid{display:grid;grid-template-columns:1fr 0.8fr 1fr;gap:8px;align-items:start}.wcol,.wmid{min-width:0}.wh{font-weight:700;font-size:13px;text-align:center;padding:6px 2px;border-bottom:2px solid var(--ac,#4cc);margin-bottom:6px}.wit{display:block;background:var(--sf);border:1px solid var(--ln);border-radius:12px;padding:8px;margin-bottom:6px;color:inherit;text-decoration:none}.wn{font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wb{font-size:14px;font-weight:700}.ws{font-size:10px;opacity:.7}.wmid{position:sticky;top:8px}.wst{background:var(--sf);border:1px solid var(--ln);border-radius:12px;padding:8px;margin-bottom:6px;text-align:center}.wst b{font-size:15px;display:block}.wst .sub{font-size:10px}.wmid .big b{font-size:19px;color:var(--ok)}</style>' +
    '<h2 style="margin:0 0 10px;display:flex;align-items:center;gap:8px">' + coinSVG(28) + ' المحافظ</h2><div class="wgrid">' + col("🛍️ التجار", mk("merchant")) +
    '<div class="wmid"><div class="wh">💰 الإدارة</div><div class="wst big"><div class="sub">إيراد الباقات</div><b>' + money(sales) + '</b></div>' + st("آخر 30 يوم", money(n30)) + st("اشتراكات فعّالة", subs) + st("كوينز صدرت", issued.toLocaleString("en-US")) + st("كوينز استُهلكت", spent.toLocaleString("en-US")) + st("مكافآت بيع", sum(x => x.kind === "reward", "delta").toLocaleString("en-US")) + st("كوينز راجعة", refunded.toLocaleString("en-US")) + st("أرصدة عند الحسابات", held.toLocaleString("en-US")) + '</div>' +
    col("📦 الموردين", mk("supplier")) + '</div><p class="sub" style="margin-top:10px">اضغط على أي حساب لتفعيل باقة أو تعديل رصيده. الإيراد = مجموع الباقات المفعّلة من الإدارة.</p>';
}
function aCoinOpen(uid){
  const p = AD.profiles.find(x => x.id === uid); if(!p) return;
  const w = AD.wal.find(x => x.user_id === uid), until = w && w.plan_until ? new Date(w.plan_until) : null;
  let o = document.getElementById("acn"); if(o) o.remove();
  o = document.createElement("div"); o.id = "acn"; o.style.cssText = "position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center";
  o.onclick = e => { if(e.target === o) o.remove(); };
  o.innerHTML = '<div style="background:var(--sf);color:var(--ink);width:100%;max-width:520px;max-height:88vh;overflow:auto;border-radius:22px 22px 0 0;padding:18px 16px 30px;direction:rtl"><div class="row"><b style="font-size:17px">🪙 ' + esc(p.business_name || p.full_name || "") + '</b><button class="btn ghost" style="padding:4px 12px" onclick="document.getElementById(\'acn\').remove()">✕</button></div>' +
    '<div class="card" style="margin-top:12px;text-align:center"><div style="font-size:34px;font-weight:700">' + (w ? Number(w.balance).toLocaleString("en-US") : 0) + '</div><div class="sub">' + (w && w.plan_code ? "آخر باقة: " + esc((CPLANS.find(x => x.code === w.plan_code) || {}).name || w.plan_code) + (until ? " · لحد " + until.getDate() + "/" + (until.getMonth() + 1) + "/" + until.getFullYear() : "") : "ما اشترك بباقة") + (w && w.gift_used ? " · أخذ الهدية" : "") + '</div></div>' +
    '<label for="cpl_s">تفعيل باقة (بعد استلام الدفع)</label><select id="cpl_s">' + CPLANS.filter(x => x.active).map(x => '<option value="' + x.code + '">' + esc(x.name) + ' · ' + money(x.price) + ' · ' + x.coins + ' كوين' + (!(w && w.gift_used) && x.gift ? ' + هدية ' + x.gift : '') + '</option>').join("") + '</select>' +
    '<button class="btn full" style="margin-top:8px" onclick="aGrantPlan(\'' + uid + '\')">تفعيل الباقة</button>' +
    '<label for="cad_n" style="margin-top:16px">أو إضافة / سحب كوينز يدوياً (اكتب سالب للسحب)</label><input id="cad_n" type="number" inputmode="numeric" step="1" placeholder="مثلاً 100 أو -20"><input id="cad_t" placeholder="ملاحظة (اختياري)" style="margin-top:6px">' +
    '<button class="btn ghost full" style="margin-top:8px" onclick="aAddCoins(\'' + uid + '\')">تنفيذ</button><div class="out" id="errcn"></div></div>';
  document.body.appendChild(o);
}
async function aGrantPlan(uid){
  const code = $("cpl_s").value, pl = CPLANS.find(x => x.code === code); if(!pl) return;
  if(!confirm("تفعيل باقة " + pl.name + " (" + money(pl.price) + ") لهذا الحساب؟ تأكد إنك استلمت الدفع.")) return;
  const { error } = await sb.rpc("admin_grant_plan", { p_user: uid, p_code: code });
  if(error) return $("errcn").textContent = error.message + (/admin_grant_plan/.test(error.message) ? " — نفّذ ملف phase25.sql بـSupabase أولاً." : "");
  toast("✅ انفعّلت الباقة"); document.getElementById("acn").remove(); adminView();
}
async function aAddCoins(uid){
  const n = Math.round(+$("cad_n").value); if(!n) return $("errcn").textContent = "اكتب عدد الكوينز.";
  const { error } = await sb.rpc("admin_add_coins", { p_user: uid, p_amount: n, p_note: $("cad_t").value });
  if(error) return $("errcn").textContent = error.message;
  toast("✅ انحفظ"); document.getElementById("acn").remove(); adminView();
}
function aCostCard(){
  if(!COSTS.length) return "";
  return '<details class="card fold" style="margin-top:12px"><summary>🪙 تكلفة العمليات بالكوينز</summary><p class="sub">كم كوين بتنخصم لكل عملية. الصفر يعني مجاناً. بتنطبق على العمليات الجديدة.</p>' +
    COSTS.map(x => '<label for="cc_' + x.action + '">' + esc(x.label) + '</label><input id="cc_' + x.action + '" type="number" min="0" step="1" inputmode="numeric" value="' + x.cost + '">').join("") +
    '<div class="out" id="errcc"></div><button class="btn full" style="margin-top:10px" onclick="aSaveCosts()">حفظ</button>' +
    '<h2 style="margin:16px 0 6px">الباقات</h2>' + CPLANS.map(x => '<div class="row"><span>' + esc(x.name) + '</span><span class="sub">' + money(x.price) + ' · ' + x.coins + ' كوين' + (x.gift ? ' + ' + x.gift + ' هدية' : '') + '</span></div>').join("") + '<p class="sub">لتعديل الباقات: جدول coin_plans بـSupabase.</p></details>';
}
async function aSaveCosts(){
  for(const x of COSTS){
    const v = Math.round(+$("cc_" + x.action).value); if(!(v >= 0)) return $("errcc").textContent = "قيمة غير صحيحة.";
    if(v === Number(x.cost)) continue;
    const { error } = await sb.from("coin_costs").update({ cost: v }).eq("action", x.action);
    if(error) return $("errcc").textContent = error.message;
  }
  toast("✅ انحفظت التكاليف"); adminView();
}
function aSettings(){
  let h = '<div class="card" style="margin-top:12px"><b>الإعدادات</b><p class="sub">التغييرات بتنطبق على الطلبات الجديدة. الطلبات اللي انسجلت قبل ما بتتغير.</p>';
  SETLAB.forEach(g => { h += '<h2 style="margin:14px 0 0">' + g[0] + '</h2>' + g[1].map(k => '<label for="set_' + k[0] + '">' + k[1] + '</label><input id="set_' + k[0] + '" type="number" min="0" step="any" inputmode="decimal" value="' + (AD.set[k[0]] == null ? "" : AD.set[k[0]]) + '">').join(""); });
  h += '<div class="out" id="errs"></div><button class="btn full" style="margin-top:12px" onclick="aSaveSettings()">حفظ الإعدادات</button></div>';
  h += aInfoCard();
  h += aCostCard();
  h += '<div class="card"><b>💾 نسخة احتياطية</b><p class="sub">بتنزّل كل البيانات (حسابات، منتجات، طلبات، قيود مالية...) بملف واحد. اعملها كل أسبوع، واحفظ الملف بمكان آمن (Google Drive مثلاً). الصور الفعلية بتضل بالتخزين، والملف بيحتوي روابطها.</p><button class="btn full" id="bkb" onclick="aBackup()">تنزيل نسخة احتياطية الآن</button><div class="sub" id="bkm" style="margin-top:8px"></div></div>';
  h += '<div class="card" style="margin-top:12px"><b>التصنيفات (' + (AD.cats || []).length + ')</b>' + (AD.cats || []).map(c => '<details style="border-top:1px solid var(--ln);margin-top:8px;padding-top:8px"><summary style="cursor:pointer;font-weight:500;list-style:none">' + esc(c.icon || "🙂") + ' ' + esc(c.name) + ' <span class="sub">▾</span></summary><div class="row" style="gap:6px;margin-top:8px"><input id="ci' + c.id + '" value="' + esc(c.icon || "") + '" style="width:60px;text-align:center" placeholder="🙂"><input id="cn' + c.id + '" value="' + esc(c.name) + '"><button class="btn ghost" style="padding:6px 12px" onclick="aSaveCat(' + c.id + ')">حفظ</button></div></details>').join("") +
    '<details class="fold" style="margin-top:14px;border-top:1px solid var(--ln);padding-top:10px"><summary>＋ إضافة تصنيف جديد</summary><div class="row" style="gap:6px;margin-top:8px"><input id="cia" style="width:60px;text-align:center" placeholder="🙂"><input id="cna" placeholder="اسم التصنيف"><button class="btn" style="padding:6px 14px" onclick="aSaveCat(null)">إضافة</button></div><div class="out" id="errc"></div></details></div>';
  return h;
}
async function aSaveSettings(){
  const keys = []; SETLAB.forEach(g => g[1].forEach(k => keys.push(k[0])));
  for(const k of keys){
    const el = $("set_" + k); if(!el || el.value === "" || AD.set[k] == null || Number(el.value) === Number(AD.set[k])) continue;
    const { error } = await sb.rpc("admin_set_setting", { p_key: k, p_value: +el.value });
    if(error) return $("errs").textContent = error.message + (/admin_set_setting/.test(error.message) ? " — نفّذ ملف phase17.sql بـSupabase أولاً." : "");
  }
  alert("تم حفظ الإعدادات."); adminView();
}
async function aSaveCat(id){
  const nm = $(id == null ? "cna" : "cn" + id).value.trim(), ic = $(id == null ? "cia" : "ci" + id).value.trim();
  const { error } = await sb.rpc("admin_save_category", { p_id: id, p_name: nm, p_icon: ic });
  if(error) return $("errc").textContent = error.message.includes("duplicate") ? "التصنيف موجود مسبقاً." : error.message + (/admin_save_category/.test(error.message) ? " — نفّذ ملف phase17.sql بـSupabase أولاً." : "");
  adminView();
}
function aShipTab(){
  const sh = AD.orders.filter(o => o.status === "shipping"), dl = AD.orders.filter(o => o.status === "delivered").slice(0, 8);
  const card = o => { const m = o.merchant ? (o.merchant.business_name || o.merchant.full_name) : "—"; return '<div class="card" style="margin-top:12px"><div class="row"><b>#' + o.id + ' · ' + esc(o.city) + '</b><span class="st g">🚚 مع شركة التوصيل</span></div><div class="sub">' + o.order_items.map(i => esc(i.products ? i.products.name : "") + ' × ' + i.qty).join("، ") + ' · ' + esc(m) + '</div><div class="sub">الزبون: ' + esc(o.customer_name) + ' · ' + esc(o.customer_phone) + '</div>' + shipBox(o) +
    '<details class="card fold" style="background:var(--bg);margin:10px 0 0"><summary>✏️ تحديث تفاصيل التوصيل</summary>' + shipFields(o) + '<div class="out" id="err' + o.id + '"></div><button class="btn full" style="margin-top:8px" onclick="aSaveShip(' + o.id + ')">حفظ التفاصيل</button></details>' + waButtons(o) + '<button class="btn full" style="margin-top:8px" onclick="aDeliver(' + o.id + ')">تم التسليم للزبون</button></div>'; };
  return '<h2 style="margin:14px 0 0">قيد التوصيل (' + sh.length + ')</h2>' + (sh.length ? sh.map(card).join("") : '<div class="card" style="margin-top:8px"><p class="sub">ما في شحنات قيد التوصيل.</p></div>') +
    (dl.length ? '<h2 style="margin:18px 0 0">آخر المسلَّمة</h2>' + dl.map(o => '<div class="card" style="margin-top:8px"><div class="row"><b>#' + o.id + ' · ' + esc(o.city) + '</b><span class="st g">✅ تم التسليم</span></div>' + shipBox(o) + '</div>').join("") : '');
}
async function aSaveShip(id){
  const out = $("err" + id);
  try{
    const { data, error } = await sb.from("orders").update(shipPatch(id)).eq("id", id).select("id");
    if(error){ out.style.color = "var(--bad)"; out.textContent = error.message + (/driver_name|eta/.test(error.message) ? " — نفّذ ملف phase14.sql بـSupabase أولاً." : ""); return; }
    if(!data || !data.length){ out.style.color = "var(--bad)"; out.textContent = "ما انحفظ: الصلاحية رفضت التعديل (0 صفوف). صوّر هالرسالة وابعتها."; return; }
    out.style.color = "var(--pri)"; out.textContent = "✅ انحفظ"; setTimeout(adminView, 600);
  }catch(e){ out.style.color = "var(--bad)"; out.textContent = "خطأ: " + e.message; }
}
async function aShip(id){ const c = $("co" + id).value; if(!c) return alert("اختر شركة التوصيل أولاً."); await aUpd(id, Object.assign({ status: "shipping", courier_id: +c, tracking_no: $("tr" + id).value.trim() || null }, shipPatch(id))); }
async function aDeliver(id){ await aUpd(id, { status: "delivered" }); }
async function aSettle(id){ const { error } = await sb.rpc("settle_order", { o_id: id }); if(error) return alert(error.code === "PGRST202" ? "نفّذ ملف SQL الخاص بالمرحلة الثالثة أولاً بـSupabase." : error.message); adminView(); }
async function aCancel(id){
  const why = prompt("سبب الإلغاء (اختياري). المخزون رح يرجع للمورد:", ""); if(why === null) return;
  const { error } = await sb.rpc("cancel_order", { o_id: id, p_reason: why });
  if(error) return alert(error.code === "PGRST202" ? "نفّذ ملف phase7.sql بـSupabase أولاً." : error.message);
  adminView();
}
function aReturns(){
  if(!AD.v7) return '<div class="card" style="margin-top:12px"><div class="out">نفّذ ملف phase7.sql بـSupabase لتفعيل المرتجعات.</div></div>';
  if(!AD.rets.length) return '<div class="card" style="margin-top:12px"><p class="sub">ما في طلبات إرجاع أو تبديل.</p></div>';
  const def = { product: "supplier", delivery: "courier", change_of_mind: "customer" };
  return AD.rets.map(r => {
    const o = r.orders || {}, fee = Number(o.delivery_fee || 0), stt = r.status === "review" ? '<span class="st">بانتظار البتّ</span>' : r.status === "decided" ? '<span class="st g">تم البتّ</span>' : '<span class="st">مرفوض</span>';
    return '<div class="card" style="margin-top:12px"><div class="row"><b>طلب #' + r.order_id + ' · ' + esc(o.customer_name || "") + '</b>' + stt + '</div>' +
      '<div class="sub">' + RSN[r.reason] + (r.note ? ' · ' + esc(r.note) : '') + '</div>' +
      (r.status === "review" ?
        '<div class="two"><div><label for="rs' + r.id + '">الطرف المخطئ</label><select id="rs' + r.id + '">' + Object.keys(RESP).map(k => '<option value="' + k + '"' + (k === def[r.reason] ? " selected" : "") + '>' + RESP[k] + '</option>').join("") + '</select></div>' +
        '<div><label for="rc' + r.id + '">تكلفة التوصيل (₪)</label><input id="rc' + r.id + '" type="number" min="0" inputmode="numeric" step="1" value="' + (fee * 2) + '"></div></div>' +
        '<label for="rm' + r.id + '">ملاحظة (اختياري)</label><input id="rm' + r.id + '"><p class="sub">التكلفة الافتراضية = رسوم التوصيل ×2 (ذهاب المرتجع وإرسال البديل).</p>' +
        '<div class="row"><button class="btn" onclick="aDecide(' + r.id + ')">اعتماد التبديل</button><button class="btn ghost" onclick="aRejectRet(' + r.id + ')">رفض الطلب</button></div>'
      : '<div class="sub">' + (r.status === "decided" ? 'التكلفة ' + money(Number(r.cost)) + ' على: ' + RESP[r.responsible] : 'رُفض') + (r.resolution_note ? ' · ' + esc(r.resolution_note) : '') + '</div>') + '</div>';
  }).join("");
}
async function aDecide(id){
  const { error } = await sb.rpc("decide_return", { r_id: id, p_responsible: $("rs" + id).value, p_cost: +$("rc" + id).value || 0, p_note: $("rm" + id).value });
  if(error) return alert(error.message); adminView();
}
async function aRejectRet(id){
  const n = prompt("سبب الرفض:", ""); if(n === null) return;
  const { error } = await sb.rpc("reject_return", { r_id: id, p_note: n }); if(error) return alert(error.message); adminView();
}
function aAccounts(){
  const nm = id => { const p = AD.profiles.find(x => x.id === id); return p ? (p.business_name || p.full_name || p.phone || "بدون اسم") : "—"; };
  const cn = id => { const c = AD.couriers.find(x => x.id === id); return c ? c.name : "—"; };
  const pe = lsum("platform_exit"), pd = lsum("platform_delivery"), pm = lsum("platform_markup");
  let h = '<div class="card" style="margin-top:12px"><b>ربح المنصة</b><div class="row"><span>ربح الخروج (البيع)</span><b>' + money(pe) + '</b></div><div class="row"><span>ربح التوصيل</span><b>' + money(pd) + '</b></div><div class="row"><span>ربح فوق سعر المورد (10%+)</span><b>' + money(pm) + '</b></div><div class="row"><span>المجموع</span><b class="mg">' + money(pe + pd + pm) + '</b></div>' +
    '<div class="row"><span>رصيد صندوق الضمان (' + (AD.set.guarantee_pct || 0) + '% من الربح)</span><b>' + money(fundBal()) + '</b></div></div>';
  if(!AD.bal){ h += '<div class="card" style="margin-top:12px"><div class="out">نفّذ ملف phase7.sql بـSupabase لتفعيل المستحقات والدفعات.</div></div>'; }
  else {
    const grp = (t, party) => {
      const L = AD.bal.filter(x => x.r_party === party);
      return '<div class="card" style="margin-top:12px"><b>' + t + '</b>' + (L.length ? L.map((x, i) => {
        const key = party + i, due = Number(x.r_due), who = party === "courier" ? cn(x.r_courier) : nm(x.r_user);
        return '<div style="border-top:1px solid var(--ln);margin-top:10px;padding-top:10px"><div class="row"><span>' + esc(who) + '</span><b class="' + (due > 0 ? "mg" : "") + '">' + money(due) + '</b></div><div class="sub">المحقّق ' + money(Number(x.r_earned)) + ' · المدفوع ' + money(Number(x.r_paid)) + '</div>' +
          (due > 0 ? '<div class="row" style="gap:8px"><input id="pa' + key + '" type="number" min="0" step="0.01" inputmode="numeric" step="1" value="' + due + '" style="flex:1"><select id="pm' + key + '" style="flex:1"><option>نقداً</option><option>تحويل بنكي</option></select><button class="btn" onclick="aPay(\'' + party + '\',\'' + (x.r_user || "") + '\',' + (x.r_courier || "null") + ',\'' + key + '\')">سجّل دفعة</button></div>' : '') + '</div>';
      }).join("") : '<p class="sub">لا يوجد بعد.</p>') + '</div>';
    };
    h += grp("مستحقات الموردين", "supplier") + grp("أرباح التجار", "merchant") + grp("مستحق لشركات التوصيل", "courier");
    h += '<div class="card" style="margin-top:12px"><b>آخر الدفعات</b>' + (AD.pays.length ? AD.pays.map(x => '<div class="row"><span>' + new Date(x.paid_at).toLocaleDateString("en-GB") + ' · ' + esc(x.party_type === "courier" ? cn(x.courier_id) : nm(x.user_id)) + (x.method ? ' · ' + esc(x.method) : '') + '</span><b>' + money(Number(x.amount)) + '</b></div>').join("") : '<p class="sub">ما في دفعات مسجّلة.</p>') + '</div>';
  }
  const cnt = t => AD.profiles.filter(p => p.tier === t && (p.role === "merchant" || p.role === "supplier")).length;
  h += '<div class="card" style="margin-top:12px"><b>المستويات (بعدد القطع، تراكمي)</b>' + [["new", "جديد (أقل من " + (AD.set.tier_bronze || 50) + ")"], ["bronze", "برونزي (من " + (AD.set.tier_bronze || 50) + ")"], ["silver", "فضي (من " + (AD.set.tier_silver || 200) + ")"], ["gold", "ذهبي (من " + (AD.set.tier_gold || 1000) + ")"], ["diamond", "ألماسي (من " + (AD.set.tier_diamond || 3000) + ")"], ["elite", "النخبة (من " + (AD.set.tier_elite || 5000) + ")"]].map(x => '<div class="row"><span>' + x[1] + '</span><b>' + cnt(x[0]) + '</b></div>').join("") +
    '<button class="btn full" style="margin-top:10px" onclick="aTiers()">تحديث المستويات الآن</button><p class="sub">التاجر: قطع مسلّمة. المورد: مخزون مضاف (متوفر + مباع). بتتحدث تلقائياً لما يفتحوا حساباتهم، والزر بيحدّث الكل.</p></div>';
  return h;
}
async function aPay(party, user, courier, key){
  const amt = +$("pa" + key).value; if(!(amt > 0)) return alert("اكتب مبلغ صحيح.");
  if(!confirm("تسجيل دفعة " + money(amt) + "؟")) return;
  const { error } = await sb.rpc("record_payout", { p_party: party, p_user: user || null, p_courier: courier, p_amount: amt, p_method: $("pm" + key).value });
  if(error) return alert(error.message); adminView();
}
async function aTiers(){
  const { data, error } = await sb.rpc("recalc_tiers"); if(error) return alert(error.code === "PGRST202" ? "نفّذ ملف phase7.sql بـSupabase أولاً." : error.message);
  alert("تم تحديث المستويات. عدد الحسابات اللي تغيّر مستواها: " + data); adminView();
}
async function aSetPrice(id, quiet){
  { const cp = AD.allp.find(x => x.id === id); if(cp && isClr(cp)){ setErr("المنتج عليه عرض حرق. ألغِ العرض أولاً بعدين عدّل الأسعار."); return false; } }
  const m = RI($("am").value), v = RI($("ap").value); if(!(m > 0) || !(v > 0)){ setErr("اكتب سعر التاجر وسعر البيع المقترح."); return false; }
  const { error } = await sb.rpc("admin_set_prices", { p_id: id, p_merchant: m, p_suggested: v });
  if(error){ setErr(error.message + (/admin_set_prices/.test(error.message) ? " — نفّذ ملف phase10.sql بـSupabase أولاً." : "")); return false; }
  if(!quiet) adminView(); return true;
}
async function aApprove(id){ if(await aSetPrice(id, true)) aReview(id, true); }
async function aReview(id, ok){ const { error } = await sb.rpc("review_product", { p_id: id, p_approve: ok }); if(error) return alert(error.message); adminView(); }

const tmo = (p, ms, msg) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg || "انتهت مهلة الاتصال بالخادم. تأكد من الإنترنت ومن إن مشروع Supabase شغّال (مش متوقف).")), ms || 10000))]);
(async function(){ show('<p class="sub" style="padding:24px">جاري التحميل...</p>'); try{ const { data: { session } } = await tmo(sb.auth.getSession(), 8000); session ? await enter() : authView(); }catch(e){ document.body.insertAdjacentHTML("afterbegin", '<div class="wrap narrow"><h1>صار خطأ</h1><div class="card"><div class="out">' + String(e && e.message || e) + '</div><button class="btn full" onclick="location.reload()">إعادة تحميل</button></div></div>'); }})();

async function aBackup(){
  const b = $("bkb"), m = $("bkm"); b.disabled = true;
  const tabs = ["profiles","categories","products","product_images","plans","subscriptions","settings","couriers","orders","order_items","returns","ledger","payouts","notifications","site_info"];
  const out = { app: "Depolee", created_at: new Date().toISOString(), tables: {}, counts: {} }; const bad = [];
  try{
    for(const t of tabs){
      m.textContent = "جاري تحميل: " + t; let all = [], from = 0;
      while(true){
        const { data, error } = await sb.from(t).select("*").range(from, from + 999);
        if(error){ bad.push(t + ": " + error.message); break; }
        all = all.concat(data || []); if(!data || data.length < 1000) break; from += 1000;
      }
      out.tables[t] = all; out.counts[t] = all.length;
    }
    const d = new Date(), pad = n => String(n).padStart(2, "0");
    const name = "depolee-backup-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".json";
    const blob = new Blob([JSON.stringify(out)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    m.textContent = (bad.length ? "⚠️ تعذر تحميل: " + bad.join(" | ") + ". " : "✅ ") + "تم تنزيل " + name + " (" + Object.entries(out.counts).map(e => e[0] + " " + e[1]).join("، ") + ")";
  }catch(e){ m.textContent = "تعذر: " + e.message; }
  b.disabled = false;
}
window.__p2=1;
