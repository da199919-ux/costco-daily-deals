import fs from "node:fs";
import path from "node:path";

const projectDir = path.resolve(import.meta.dirname);
const csvPath = path.resolve(projectDir, "../output/latest.csv");
const changesPath = path.resolve(projectDir, "../output/changes.json");
const pagesDir = path.resolve(projectDir, "../docs");

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function categoryFromUrl(url) {
  const value = url.toLowerCase();
  if (value.includes("food-dining")) return "食品飲料";
  if (value.includes("digital-mobile") || value.includes("televisions-appliances")) return "家電 3C";
  if (value.includes("household-baby-toys")) return "日用品";
  if (value.includes("furniture-kitchen")) return "家具家居";
  if (value.includes("health-beauty")) return "保健美容";
  if (value.includes("clothing-accessories")) return "服飾配件";
  if (value.includes("online-exclusive-exercise")) return "運動休閒";
  return "其他";
}

const rows = parseCsv(fs.readFileSync(csvPath, "utf8").replace(/^\uFEFF/, ""));
const headers = rows.shift();
const column = Object.fromEntries(headers.map((header, index) => [header, index]));
const deals = rows.map((row) => {
  const url = row[column["商品網址"]] || "";
  return {
    date: row[column["日期"]] || "",
    name: row[column["商品"]] || "",
    price: row[column["價格"]] || "請查看官網",
    originalPrice: column["原價"] === undefined ? "" : row[column["原價"]],
    discountAmount: column["折價金額"] === undefined ? "" : row[column["折價金額"]],
    promotion: column["優惠說明"] === undefined ? "" : row[column["優惠說明"]],
    stockStatus: column["庫存狀態"] === undefined ? "狀態未知" : (row[column["庫存狀態"]] || "狀態未知"),
    url,
    image: column["圖片網址"] === undefined ? "" : row[column["圖片網址"]],
    category: column["分類"] === undefined ? categoryFromUrl(url) : row[column["分類"]],
  };
});
const updatedDate = deals[0]?.date || new Date().toISOString().slice(0, 10);
const embeddedDeals = JSON.stringify(deals).replaceAll("<", "\\u003c");
const changes = fs.existsSync(changesPath)
  ? JSON.parse(fs.readFileSync(changesPath, "utf8"))
  : { date: updatedDate, generated_at: updatedDate, has_previous: false, added: [], removed: [], price_changes: [] };
const updatedTime = changes.generated_at || changes.date || updatedDate;
const embeddedChanges = JSON.stringify(changes).replaceAll("<", "\\u003c");
const ogPath = path.join(pagesDir, "og.png");
const ogBase64 = fs.existsSync(ogPath)
  ? fs.readFileSync(ogPath).toString("base64")
  : "";

const html = `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#07182f">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="apple-mobile-web-app-title" content="Costco 優惠">
  <link rel="manifest" href="./manifest.webmanifest">
  <link rel="apple-touch-icon" href="./og.png">
  <title>Costco 每日優惠</title>
  <meta name="description" content="搜尋與分類 Costco 台灣官方線上優惠，快速找到 Apple 追蹤商品。">
  <meta property="og:title" content="Costco 每日優惠">
  <meta property="og:description" content="搜尋・分類・Apple 追蹤">
  <meta property="og:image" content="./og.png">
  <style>
:root{color-scheme:dark;--bg:#0a111e;--panel:#141f32;--line:#29374d;--muted:#aabbd2;--mint:#63e5c0;--rose:#ff8796}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:#eef4ff;font:15px/1.5 system-ui,"Microsoft JhengHei",sans-serif}
.shell{width:min(1260px,94%);margin:24px auto}
button,input,select{color:inherit;font:inherit;border:0;background:none;min-height:42px}
button,select{cursor:pointer}
button,select,.search{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:0 12px}
button:hover,select:hover,.search:focus-within{border-color:#72adff}
button.active{background:#24467a;color:#edf6ff;border-color:#548be1}
:focus-visible{outline:2px solid #77bfff;outline-offset:2px}
a{color:inherit;text-decoration:none}
a:hover{text-decoration:underline}
header,.stats,.changes,.toolbar,.search,.sectionhead,.list-controls,.top,.actions,.price-row,.control{display:flex;align-items:center;gap:10px}
header,.sectionhead,.top{justify-content:space-between}
header{background:linear-gradient(120deg,#132747,#153865);padding:22px 26px;border-radius:18px;flex-wrap:wrap}
h1,h2,h3,p{margin:0}
h1{font-size:30px;letter-spacing:.02em}
h1 b{font-style:italic;color:var(--rose)}
small{color:#bdd1eb;font-size:13px}
.stats{gap:26px}
.stats span{color:#c2d3eb;font-size:14px}
.stats strong{display:block;font-size:24px;color:white}
.status-banner{width:100%;color:#ffda91}
.toolbar{margin:16px 0 10px}
.search{flex:1;min-width:0}
.search svg{width:20px;stroke:var(--muted);fill:none;stroke-width:2;flex:none}
input{width:100%;min-width:0;font-size:16px}
input::placeholder{color:#91a6c4}
.search input{outline:0}
#saved{color:#ffabba}
.changes button{flex:1;font-size:14px}
.changes strong{color:#9cc5ff;margin-left:8px}
.sectionhead{margin:18px 0 12px;flex-wrap:wrap}
h2{font-size:20px;display:inline;margin-right:10px}
#result,.control,footer,.unavailable,.promotion{color:var(--muted);font-size:13px}
.list-controls{flex-wrap:wrap}
#budget{max-width:110px;background:var(--panel);padding:6px;border-radius:8px}
#reset{color:#a9ceff}
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px}
.card{position:relative;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:14px;display:flex;flex-direction:column;overflow-wrap:anywhere}
.thumb{background:white;border-radius:10px;height:175px;display:grid;place-items:center;overflow:hidden;color:#435876}
.thumb img{width:100%;height:175px;object-fit:contain}
.placeholder{font-size:12px;text-align:center;color:#52647c}
.thumb:has(.placeholder:not([hidden])){background:#dae3ef}
.top{font-size:13px;color:var(--muted);margin:8px 0}
.actions{gap:6px}
.stock-in{color:var(--mint)}
.stock-out{color:var(--rose)}
.watch{color:#ffcc85}
.favorite{position:absolute;top:20px;right:20px;padding:0;width:42px;height:42px;border-radius:50%;background:#101b30ee;font:24px Arial}
.saved{color:var(--rose)}
h3{font-size:16px;line-height:1.45;margin-bottom:8px}
.price-row{flex-wrap:wrap;gap:4px 7px;margin-top:auto;font-size:13px}
.price{font-size:23px;color:var(--mint);font-weight:800;letter-spacing:-.02em}
.original-price{text-decoration:line-through;color:var(--muted)}
.discount-rate,.saving{padding:2px 6px;border-radius:6px;font-size:13px;font-weight:650;background:#472436;color:#ffabbb}
.saving{background:#143d3c;color:#86edcc}
.promotion,.unavailable,.go{margin-top:5px;font-size:13px}
.promotion a,.go{color:#a7ccff}
.empty,footer{padding:30px 8px;text-align:center;grid-column:1/-1}
@media(max-width:1100px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:870px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.stats{gap:14px}.control{font-size:12px}.list-controls{gap:6px}}
@media(max-width:720px){
.shell{width:calc(100% - 20px);margin:10px auto}
header{padding:10px 12px;border-radius:13px;gap:4px}
h1{font-size:20px}
small{font-size:11px}
.stats{gap:10px}
.stats span{font-size:11px;text-align:center}
.stats strong{font-size:16px}
.stats span:nth-child(2){display:none}
.toolbar{display:grid;grid-template-columns:1fr auto auto;margin:8px 0 6px;gap:5px}
select,button,.search{font-size:13px;padding:0 7px}
.search{gap:4px}
.search svg{width:16px}
#category{width:128px}
.changes{gap:5px}
.changes button{font-size:12px;padding:0 2px;min-height:40px}
.changes strong{margin-left:4px}
.sectionhead{margin:5px 0;gap:5px}
h2{display:none}
#result{font-size:12px}
.list-controls{gap:4px}
.control{font-size:0;gap:0}
.control select,#reset{font-size:12px;min-height:40px;padding:0 4px}
.control select{max-width:102px}
.grid{grid-template-columns:minmax(0,1fr);gap:5px}
.card{display:grid;grid-template-columns:82px minmax(0,1fr);align-content:center;column-gap:10px;border-radius:12px;padding:9px}
.card>a:first-child{grid-row:1/7;align-self:center}
.thumb,.thumb img{height:82px;width:82px}
.top{margin:0 0 2px;font-size:11px;justify-content:flex-start;gap:7px;padding-right:32px}
.favorite{top:0;right:0;background:none;border:0}
h3{font-size:14px;line-height:1.35;margin:0 25px 3px 0}
.price-row{gap:2px 5px;line-height:1.35;font-size:12px}
.price{font-size:18px}
.discount-rate,.saving{font-size:11px;padding:2px 4px}
.promotion,.unavailable,.go{font-size:11px;margin-top:2px}
a.go{display:none}
}
@media(max-width:365px){
.card{grid-template-columns:64px minmax(0,1fr);column-gap:7px;padding:7px}
.thumb,.thumb img{width:64px;height:64px}
#category{width:116px;padding:0 3px;font-size:12px}
.stats span:last-child{display:none}
.list-controls{width:100%;justify-content:space-between}
}
  </style>
</head>
<body>
<main class="shell">
<header>
  <div><h1><b>Costco</b> 每日優惠</h1><small>台灣時間 ${updatedTime} 更新</small></div>
  <div class="stats"><span><strong>${deals.length}</strong>優惠</span><span><strong id="apple"></strong>Apple 追蹤</span><span><strong id="out-of-stock"></strong>缺貨</span></div>
  <div class="status-banner" id="status-banner" hidden>資料已超過兩天未更新，請至官網確認。</div>
</header>
<div class="toolbar">
  <label class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input id="search" aria-label="搜尋商品、分類或貨號" type="search" placeholder="商品或貨號"></label>
  <select id="category" aria-label="商品分類"></select>
  <button id="saved" aria-label="常買清單" aria-pressed="false"></button>
</div>
<div class="changes">
  <button class="change" data-change="新增">今日新增<strong>${changes.added.length}</strong></button>
  <button class="change" data-change="價格變動">價格變動<strong>${changes.price_changes.length}</strong></button>
  <button class="change" data-change="未收錄">本次未收錄<strong>${changes.removed.length}</strong></button>
</div>
<div class="sectionhead">
  <div><h2 id="heading">全部優惠</h2><span id="result" role="status"></span></div>

      <div class="list-controls">
        <label class="control">價格
          <select id="price-filter">
            <option value="all">全部價格</option>
            <option value="under500">$500 以下</option>
            <option value="500to1000">$500～$1,000</option>
            <option value="1000to3000">$1,000～$3,000</option>
            <option value="over3000">$3,000 以上</option>
            <option value="custom">自訂最高預算</option>
          </select>
        </label>
        <label class="control" id="budget-wrap" hidden>最高預算
          <input id="budget" type="number" min="1" step="100" inputmode="numeric" placeholder="例如 2000">
        </label>
        <label class="control">排序
          <select id="sort">
            <option value="relevance">預設排序</option>
            <option value="new">今日新增優先</option>
            <option value="discount">折扣最大優先</option>
            <option value="low">價格由低到高</option>
            <option value="high">價格由高到低</option>
            <option value="name">商品名稱</option>
          </select>
        </label>
        <button id="reset">重設</button>
      </div>
    </div>
    <section class="grid" id="grid"></section>
    <footer>本網站整理 Costco 台灣官方公開線上優惠。價格、庫存與實體賣場活動可能隨時變動，購買前請以 Costco 官網或現場為準。本網站並非 Costco 官方網站。<br><br>iPhone：請按 Safari 的「分享」按鈕，再選擇「加入主畫面」。</footer>
  </main>
  <script>
    const deals=${embeddedDeals};
    const dailyChanges=${embeddedChanges};
    const watch=["apple","iphone","macbook","ipad","ipod"];
    const categories=["全部","缺貨","Apple 追蹤",...new Set(deals.map(d=>d.category))];
    let selected="全部";
    const search=document.querySelector("#search"),sort=document.querySelector("#sort"),priceFilter=document.querySelector("#price-filter"),budget=document.querySelector("#budget"),budgetWrap=document.querySelector("#budget-wrap"),grid=document.querySelector("#grid"),category=document.querySelector("#category"),savedButton=document.querySelector("#saved"),result=document.querySelector("#result"),heading=document.querySelector("#heading"),changeButtons=document.querySelectorAll(".change");
    const addedUrls=new Set(dailyChanges.added.map(d=>d.url));
    const dataDate=new Date((dailyChanges.date||"${updatedDate}")+"T00:00:00+08:00"),daysOld=Math.floor((Date.now()-dataDate.getTime())/86400000);document.querySelector("#status-banner").hidden=daysOld<=2;
    let favorites;try{favorites=new Set(JSON.parse(localStorage.getItem("costcoFavorites")||"[]"))}catch{favorites=new Set()}
    const isWatched=d=>watch.some(k=>d.name.toLowerCase().includes(k));
    const stockOf=d=>d.stockStatus||d.stock_status||"狀態未知";
    document.querySelector("#apple").textContent=deals.filter(isWatched).length;
    document.querySelector("#out-of-stock").textContent=deals.filter(d=>stockOf(d)==="缺貨").length;

    let onlySaved=false, change="";
    for(const c of categories) category.add(new Option(c==="全部"?"全部分類":c,c));
    category.onchange=()=>{selected=category.value;render()};
    savedButton.onclick=()=>{onlySaved=!onlySaved;render()};
    changeButtons.forEach(b=>b.onclick=()=>{
      change=change===b.dataset.change?"":b.dataset.change;
      render();
    });
    document.querySelector("#reset").onclick=()=>{
      onlySaved=false; change=""; category.value=selected="全部";
      sort.value="relevance"; priceFilter.value="all"; budget.value=search.value="";
      budgetWrap.hidden=true;render();
    };

    function escapeHtml(v){return v.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
    function moneyNumber(value){const match=String(value||"").replaceAll(",","").match(/[0-9]+/);return match?Number(match[0]):NaN}
    function discountRate(original,price,discount){const originalNumber=moneyNumber(original),saleNumber=moneyNumber(price);if(!discount||!Number.isFinite(originalNumber)||!Number.isFinite(saleNumber)||saleNumber<=0||saleNumber>=originalNumber)return "";const rate=Math.round(saleNumber/originalNumber*100)/10;return (Number.isInteger(rate)?String(rate):rate.toFixed(1))+"折"}
    function renderCard(d){const priceNote=d.old_price?'<div class="go">'+escapeHtml(d.old_price)+' → '+escapeHtml(d.price)+'（'+escapeHtml(d.direction)+'）</div>':'';const original=d.originalPrice||d.original_price||"",discount=d.discountAmount||d.discount_amount||"",promotion=d.promotion||"",stock=stockOf(d),stockClass=stock==="缺貨"?"stock-out":stock==="有貨"?"stock-in":"stock-unknown",rate=discountRate(original,d.price,discount),isFurnitureCampaign=promotion.includes("2026/07/20-08/02期間購買指定家具"),hasDiscountDetails=Boolean(original||discount||promotion);const promotionHtml=isFurnitureCampaign?'<div class="promotion">2026/07/20-08/02期間<a href="https://www.costco.com.tw/c/Hero_FurnitureSale" target="_blank" rel="noopener">購買指定家具</a>，買1件享85折，買2件享8折優惠。 <a href="https://www.costco.com.tw/voucher2" target="_blank" rel="noopener">&lt;&lt;優惠券注意事項&gt;&gt;</a></div>':(promotion?'<div class="promotion">'+escapeHtml(discount && promotion.replaceAll(" ","")==="商品已折價"+discount+"含運"?"含運":promotion)+'</div>':'');const saved=favorites.has(d.url);return '<article class="card '+(stock==="缺貨"?'out-of-stock':'')+'"><a class="product-link" href="'+d.url+'" target="_blank" rel="noopener"><div class="thumb">'+(d.image?'<img src="'+escapeHtml(d.image)+'" alt="'+escapeHtml(d.name)+'" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="placeholder" hidden>暫無圖片</span>':'<span class="placeholder">暫無圖片</span>')+'</div></a><div class="top"><span class="badge">'+escapeHtml(d.category)+'</span><span class="actions"><span class="stock '+stockClass+'">'+escapeHtml(stock)+"</span>"+(isWatched(d)?'<span class="watch">★ 追蹤</span>':'')+'<button class="favorite '+(saved?'saved':'')+'" data-url="'+escapeHtml(d.url)+'" aria-label="'+(saved?'取消收藏':'加入收藏')+'" title="'+(saved?'取消收藏':'加入收藏')+'">'+(saved?'♥':'♡')+'</button></span></div><h3><a class="product-link" href="'+d.url+'" target="_blank" rel="noopener">'+escapeHtml(d.name)+'</a></h3><div class="price-row"><span class="price">'+escapeHtml(d.price)+'</span>'+(original?'<span class="original-price">'+escapeHtml(original)+'</span>':'')+(rate?'<span class="discount-rate">'+rate+'</span>':'')+(discount?'<span class="saving">省 '+escapeHtml(discount)+'</span>':'')+'</div>'+promotionHtml+(!hasDiscountDetails?'<div class="unavailable">Costco 未公開原價與折扣金額</div>':'')+priceNote+'<a class="product-link go" href="'+d.url+'" target="_blank" rel="noopener">查看官方商品 →</a></article>'}
    function priceNumber(d){const price=moneyNumber(d.price);return Number.isFinite(price)?price:Number.MAX_SAFE_INTEGER}
    function matchesPrice(d){const price=priceNumber(d);if(priceFilter.value==="all")return true;if(price===Number.MAX_SAFE_INTEGER)return false;if(priceFilter.value==="under500")return price<=500;if(priceFilter.value==="500to1000")return price>500&&price<=1000;if(priceFilter.value==="1000to3000")return price>1000&&price<=3000;if(priceFilter.value==="over3000")return price>3000;if(priceFilter.value==="custom"){const maximum=Number(budget.value);return !maximum||price<=maximum}return true}
    function sortDeals(items){const copy=[...items];if(sort.value==="discount"){
      const rate=d=>parseFloat(discountRate(d.originalPrice||d.original_price,d.price,d.discountAmount||d.discount_amount))||11;
      return copy.sort((a,b)=>rate(a)-rate(b));
    }
    if(sort.value==="low")return copy.sort((a,b)=>priceNumber(a)-priceNumber(b)||a.name.localeCompare(b.name,"zh-Hant"));if(sort.value==="high")return copy.sort((a,b)=>priceNumber(b)-priceNumber(a)||a.name.localeCompare(b.name,"zh-Hant"));if(sort.value==="name")return copy.sort((a,b)=>a.name.localeCompare(b.name,"zh-Hant"));if(sort.value==="new")return copy.sort((a,b)=>Number(addedUrls.has(b.url))-Number(addedUrls.has(a.url))||a.name.localeCompare(b.name,"zh-Hant"));return copy}

    grid.addEventListener("click",event=>{
      const button=event.target.closest(".favorite");
      if(!button)return;
      const url=button.dataset.url;
      if(favorites.has(url))favorites.delete(url);else favorites.add(url);
      try{localStorage.setItem("costcoFavorites",JSON.stringify([...favorites]))}
      catch{alert("瀏覽器無法儲存收藏，這次變更僅本頁有效。")}
      if(onlySaved){render();return}
      const saved=favorites.has(url);
      button.classList.toggle("saved",saved);
      button.textContent=saved?"♥":"♡";
      button.title=saved?"取消收藏":"加入收藏";
      button.setAttribute("aria-label",button.title);
      updateSaved();
    });
    function updateSaved(){
      savedButton.textContent="♥ 常買 "+deals.filter(d=>favorites.has(d.url)).length;
      savedButton.classList.toggle("active",onlySaved);
      savedButton.setAttribute("aria-pressed",onlySaved);
    }
    const normalize=v=>v.normalize("NFKC").toLowerCase().replaceAll(",","");
    function render(){
      const terms=normalize(search.value).trim().split(/\\s+/);
      const source=change==="新增"?dailyChanges.added:change==="未收錄"?dailyChanges.removed:change==="價格變動"?dailyChanges.price_changes:deals;
      const candidates=source.filter(d=>{
        if(onlySaved&&!favorites.has(d.url))return false;
        const text=normalize([d.name,d.category,d.url.split("/").pop()].join(" "));
        return terms.every(t=>text.includes(t))&&matchesPrice(d);
      });
      const matchesCategory=(d,c)=>c==="全部"||(
        c==="缺貨"?stockOf(d)==="缺貨":c==="Apple 追蹤"?isWatched(d):d.category===c
      );
      for(const option of category.options){
        const c=option.value;
        const count=candidates.filter(d=>matchesCategory(d,c)).length;
        option.text=(c==="全部"?"全部分類":c)+" ("+count+")";
      }
      const filtered=sortDeals(candidates.filter(d=>matchesCategory(d,selected)));
      updateSaved();
      changeButtons.forEach(b=>{
        b.classList.toggle("active",change===b.dataset.change);
        b.setAttribute("aria-pressed",change===b.dataset.change);
      });
      heading.textContent=onlySaved?"常買清單":change|| (selected==="全部"?"全部優惠":selected);
      result.textContent=filtered.length+" 項"+(change==="未收錄"?"（未收錄不代表優惠結束，請至官網確認）":"");
      grid.innerHTML=filtered.length?filtered.map(renderCard).join(""):'<div class="empty">'+
        (onlySaved&&!favorites.size?"點商品右上角的 ♡ 加入常買清單。":"沒有符合條件的商品，請重設篩選。")+'</div>';
    }
    search.addEventListener("input",render);sort.addEventListener("change",render);priceFilter.addEventListener("change",()=>{budgetWrap.hidden=priceFilter.value!=="custom";render()});budget.addEventListener("input",render);render();
    if(location.protocol!=="file:" && "serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js"));
  </script>
</body>
</html>`;

fs.mkdirSync(pagesDir, { recursive: true });
fs.writeFileSync(path.join(pagesDir, "index.html"), html);
fs.writeFileSync(path.join(pagesDir, ".nojekyll"), "");
fs.writeFileSync(
  path.join(pagesDir, "manifest.webmanifest"),
  JSON.stringify(
    {
      name: "Costco 台灣每日優惠",
      short_name: "Costco 優惠",
      description: "每日整理 Costco 台灣官方線上優惠",
      start_url: "./",
      scope: "./",
      display: "standalone",
      background_color: "#07182f",
      theme_color: "#07182f",
      lang: "zh-Hant",
      icons: [
        {
          src: "./og.png",
          sizes: "any",
          type: "image/png",
          purpose: "any",
        },
      ],
    },
    null,
    2,
  ) + "\n",
);
fs.writeFileSync(
  path.join(pagesDir, "service-worker.js"),
  `const CACHE="costco-daily-${updatedDate}";
const CORE=["./","./index.html","./manifest.webmanifest","./og.png"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{if(event.request.method!=="GET"||new URL(event.request.url).origin!==location.origin)return;event.respondWith(fetch(event.request).then(response=>{const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));return response}).catch(()=>caches.match(event.request).then(response=>response||caches.match("./index.html"))))});
`,
);
console.log(`Built GitHub Pages with ${deals.length} deals for ${updatedDate}`);

