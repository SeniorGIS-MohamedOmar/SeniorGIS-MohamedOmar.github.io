import {renderMetrics} from "./metrics.mjs";
import {createI18n,validateLocales} from "./i18n.mjs";
import {renderPortfolioSections} from "./sections.mjs";
import {validatePortfolio} from "./data-contract.mjs";
const q=(s,root=document)=>root.querySelector(s);
const qa=(s,root=document)=>Array.from(root.querySelectorAll(s));
const status=q("#status");
async function json(path){const res=await fetch(new URL(path,import.meta.url));if(!res.ok)throw Error("Unable to load portfolio data");return res.json()}
function getStorage(){try{return window.localStorage}catch{return undefined}}
function applyText(i){for(const x of qa("[data-i18n]"))x.textContent=i.t(x.dataset.i18n);q("nav").setAttribute("aria-label",i.t("labels.menu"));q(".nav-toggle").setAttribute("aria-label",i.t("labels.menu"));q(".language-switch").setAttribute("aria-label",i.t("labels.language"));for(const btn of qa("[data-locale]"))btn.setAttribute("aria-pressed",String(btn.dataset.locale===i.locale));}
function motion(i){
 const img=q("#hero-mesh"),btn=q("#motion-toggle"),media=window.matchMedia("(prefers-reduced-motion: reduce)");let paused=media.matches;
 const paint=()=>{const src=paused?"assets/hero-mesh-static.svg":"assets/hero-mesh.svg";if(img.getAttribute("src")!==src)img.src=src;btn.setAttribute("aria-pressed",String(paused));btn.textContent=i.locale==="ar"?(paused?"تشغيل الحركة":"إيقاف الحركة"):(paused?"Play animation":"Pause animation")};
 btn.addEventListener("click",()=>{paused=!paused;paint()});media.addEventListener?.("change",e=>{paused=e.matches;paint()});i.subscribe(()=>{btn.textContent=i.locale==="ar"?(paused?"تشغيل الحركة":"إيقاف الحركة"):(paused?"Play animation":"Pause animation")});paint();
}
function nav(){
 const toggle=q(".nav-toggle"),links=q(".nav-links");
 function close(){links.classList.remove("open");toggle.setAttribute("aria-expanded","false")}
 toggle.addEventListener("click",()=>{const open=links.classList.toggle("open");toggle.setAttribute("aria-expanded",String(open))});
 function active(id){for(const a of qa(".nav-links a")){if(a.hash==="#"+id)a.setAttribute("aria-current","location");else a.removeAttribute("aria-current")}}
 for(const a of qa(".nav-links a"))a.addEventListener("click",()=>{active(a.hash.slice(1));close()});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&links.classList.contains("open")){close();toggle.focus()}});
 if("IntersectionObserver" in window){const observer=new IntersectionObserver(entries=>{const hit=entries.filter(x=>x.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];if(hit)active(hit.target.id)},{rootMargin:"-20% 0px -50% 0px",threshold:0});for(const s of qa("main section[id]"))observer.observe(s)}
}
// Fit the portrait column to the actual uncropped image, not a fixed reserve.
function fitPortraitColumn(){
 const layout=q(".about-layout"),frame=layout?.querySelector(".portrait-frame"),img=frame?.querySelector(".portrait"),copy=layout?.querySelector(".about-copy");
 if(!frame||!img||!copy)return ()=>{};
 const desktop=window.matchMedia("(min-width:851px)");let raf=0,disposed=false;
 const fit=()=>{raf=0;if(disposed||!layout.isConnected)return;if(!desktop.matches){frame.style.removeProperty("--portrait-column");return}if(!img.complete||!img.naturalWidth)return;const width=img.getBoundingClientRect().width;if(width>0&&Math.abs(frame.getBoundingClientRect().width-width)>0.25)frame.style.setProperty("--portrait-column",width+"px")};
 const schedule=()=>{if(!disposed&&!raf)raf=requestAnimationFrame(fit)};
 const observer=typeof ResizeObserver==="function"?new ResizeObserver(schedule):null;observer?.observe(copy);
 img.addEventListener("load",schedule);window.addEventListener("resize",schedule);desktop.addEventListener?.("change",schedule);schedule();
 return ()=>{disposed=true;observer?.disconnect();img.removeEventListener("load",schedule);window.removeEventListener("resize",schedule);desktop.removeEventListener?.("change",schedule);if(raf)cancelAnimationFrame(raf)};
}
async function start(){
 const [data,catalog]=await Promise.all([json("../data/portfolio.json"),json("../data/locales.json")]);
 const errors=[...validatePortfolio(data),...validateLocales(catalog,data)];if(errors.length)throw Error(errors.join("; "));
 const i=createI18n(catalog,{storage:getStorage(),document,requested:new URL(location.href).searchParams.get("lang")});
 let stopPortraitFit=()=>{};
 const render=()=>{stopPortraitFit();applyText(i);renderPortfolioSections(data,i);stopPortraitFit=fitPortraitColumn();renderMetrics(data,i);q("#hero-mesh").alt=i.locale==="ar"?"تصور توضيحي لأربع طبقات مكانية مترابطة":"Conceptual visualization of four connected geospatial layers";q("#development-note").textContent=i.locale==="ar"?"نسخة تطويرية — محتوى الأقسام قيد الاستكمال":"Development preview — section content is being completed";};
 i.subscribe(render);render();motion(i);nav();
 for(const btn of qa("[data-locale]"))btn.addEventListener("click",()=>{if(i.setLocale(btn.dataset.locale)){const url=new URL(location.href);url.searchParams.set("lang",i.locale);try{history.replaceState(null,"",url)}catch{}}});
 status.hidden=true;
}
start().catch(err=>{console.error(err);status.hidden=false;status.textContent="Unable to initialize portfolio preview. / تعذر تحميل معاينة الموقع."});
