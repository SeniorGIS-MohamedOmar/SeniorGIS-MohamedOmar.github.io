import {createI18n,localizedExpertise,localizedProject,validateLocales} from "./i18n.mjs";
import {validatePortfolio} from "./data-contract.mjs";
const q=(s,root=document)=>root.querySelector(s);
const qa=(s,root=document)=>Array.from(root.querySelectorAll(s));
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x};
const status=q("#status");
async function json(path){const res=await fetch(new URL(path,import.meta.url));if(!res.ok)throw Error("Unable to load portfolio data");return res.json()}
function tags(values){const list=el("ul",null,"tags");for(const v of values)list.append(el("li",v));return list}
function link(label,url){const a=el("a",label);a.href=url;a.rel="noopener noreferrer";return a}
function getStorage(){try{return window.localStorage}catch{return undefined}}
function applyText(i){for(const x of qa("[data-i18n]"))x.textContent=i.t(x.dataset.i18n);q("nav").setAttribute("aria-label",i.t("labels.menu"));q(".nav-toggle").setAttribute("aria-label",i.t("labels.menu"));q(".language-switch").setAttribute("aria-label",i.t("labels.language"));for(const btn of qa("[data-locale]"))btn.setAttribute("aria-pressed",String(btn.dataset.locale===i.locale));}
function renderSections(data,i){
 const about=q("#about-content");about.replaceChildren();for(const text of i.get("about.intro"))about.append(el("p",text));
 const expertise=q("#expertise-content");expertise.replaceChildren();for(const item of data.expertise){const x=localizedExpertise(item,i);const card=el("article",null,"card");card.append(el("h3",x.title),el("p",x.summary));const details=el("details");details.append(el("summary",i.t("labels.viewExpertise")),el("h4",i.t("labels.capabilities")),tags(x.skills));if(x.tools.length)details.append(el("h4",i.t("labels.tools")),tags(x.tools));card.append(details);expertise.append(card)}
 const projects=q("#projects-content");projects.replaceChildren();for(const item of data.projects.filter(x=>x.publicApproved&&x.publicationStatus==="published")){const x=localizedProject(item,i);const card=el("article",null,"card");card.append(el("h3",x.title));if(x.sections.overview)card.append(el("p",x.sections.overview));const details=el("details");details.append(el("summary",i.t("labels.viewProject")));for(const [key,value] of Object.entries(x.sections)){if(key==="overview"||value==null)continue;if(typeof value==="string"){details.append(el("h4",i.t("sections."+key)),el("p",value))}else if(Array.isArray(value)&&value.every(v=>typeof v==="string")&&key==="technologies"){details.append(el("h4",i.t("sections."+key)),tags(value))}}card.append(details);projects.append(card)}
 for(const id of ["experience","insights"]){const panel=q("#"+id+"-content");panel.replaceChildren(el("p",i.t("labels.empty")))}
 const contacts=q("#contact-content");contacts.replaceChildren();for(const [k,label] of [["linkedin","LinkedIn"],["github","GitHub"],["website",i.t("labels.website")]])if(data.contact[k])contacts.append(link(label,data.contact[k]));
 q("#copyright").textContent="© "+new Date().getFullYear()+" "+data.profile.displayName+" · "+i.t("labels.copyright");
}
function motion(i){
 const img=q("#hero-mesh"),btn=q("#motion-toggle"),media=window.matchMedia("(prefers-reduced-motion: reduce)");let paused=media.matches;
 const paint=()=>{img.src=paused?"assets/hero-mesh-static.svg":"assets/hero-mesh.svg";btn.setAttribute("aria-pressed",String(paused));btn.textContent=i.locale==="ar"?(paused?"تشغيل الحركة":"إيقاف الحركة"):(paused?"Play animation":"Pause animation")};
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
async function start(){
 const [data,catalog]=await Promise.all([json("../data/portfolio.json"),json("../data/locales.json")]);
 const errors=[...validatePortfolio(data),...validateLocales(catalog,data)];if(errors.length)throw Error(errors.join("; "));
 const i=createI18n(catalog,{storage:getStorage(),document,requested:new URL(location.href).searchParams.get("lang")});
 const render=()=>{applyText(i);renderSections(data,i);q("#hero-mesh").alt=i.locale==="ar"?"تصور توضيحي لأربع طبقات مكانية مترابطة":"Conceptual visualization of four connected geospatial layers";q("#development-note").textContent=i.locale==="ar"?"نسخة تطويرية — محتوى الأقسام قيد الاستكمال":"Development preview — section content is being completed";};
 i.subscribe(render);render();motion(i);nav();
 for(const btn of qa("[data-locale]"))btn.addEventListener("click",()=>{if(i.setLocale(btn.dataset.locale)){const url=new URL(location.href);url.searchParams.set("lang",i.locale);try{history.replaceState(null,"",url)}catch{}}});
 status.hidden=true;
}
start().catch(err=>{console.error(err);status.hidden=false;status.textContent="Unable to initialize portfolio preview. / تعذر تحميل معاينة الموقع."});
