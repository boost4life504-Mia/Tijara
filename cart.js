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
  document.querySelectorAll(".tabs button").forEach(b => { if((b.getAttribute("onclick") || "").indexOf("'cart'") > -1) b.textContent = "🛒 السلة (" + CART.length + ")"; });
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
window.__pc = 1;
