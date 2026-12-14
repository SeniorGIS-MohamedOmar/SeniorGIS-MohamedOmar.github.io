// Locale engine: pure record localization; UI binding is a separate stage.
export function resolveLocale(catalog,requested,storage){
 const valid=x=>typeof x==="string"&&Object.hasOwn(catalog.locales,x);
 if(valid(requested))return requested;
 try{const saved=storage?.getItem("portfolio.locale");if(valid(saved))return saved}catch{}
 return catalog.defaultLocale;
}

export function createI18n(catalog,options={}){
 const storage=options.storage,document=options.document;let locale=resolveLocale(catalog,options.requested,storage);const listeners=new Set();
 function get(path){return path.split(".").reduce((v,key)=>v&&Object.hasOwn(v,key)?v[key]:undefined,catalog.locales[locale].messages)}
 function t(path){const value=get(path);return typeof value==="string"?value:path}
 function sync(){if(document){document.documentElement.lang=locale;document.documentElement.dir=catalog.locales[locale].direction;document.title=t("meta.title");document.querySelector('meta[name="description"]')?.setAttribute("content",t("meta.description"))}}
 function setLocale(next){if(!Object.hasOwn(catalog.locales,next))return false;locale=next;try{storage?.setItem("portfolio.locale",locale)}catch{}sync();for(const fn of listeners)fn(locale);return true}
 sync();return {get locale(){return locale},get direction(){return catalog.locales[locale].direction},t,get,setLocale,subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)}};
}

export function localizedExpertise(item,i18n){
 if(i18n.locale==="en")return {...item,translationComplete:true};
 const tr=i18n.get("expertise."+item.id);
 return {...item,title:tr?.title??item.title,summary:tr?.summary??item.summary,skills:item.skills.map(s=>tr?.skills?.[s]??s),translationComplete:!!tr?.title&&!!tr?.summary&&item.skills.every(s=>typeof tr?.skills?.[s]==="string")};
}

export function localizedProject(item,i18n){
 if(i18n.locale==="en")return {...item,translationComplete:true};
 const tr=i18n.get("projects."+item.id),shared=new Set(["technologies","gallery"]);const sections=Object.fromEntries(Object.entries(item.sections).map(([k,v])=>[k,tr?.sections?.[k]??v]));
 return {...item,title:tr?.title??item.title,sections,translationComplete:!!tr?.title&&Object.keys(item.sections).every(k=>shared.has(k)||tr?.sections?.[k]!=null)};
}

export function validateLocales(catalog,data){
 const errors=[],en=catalog.locales.en?.messages;
 for(const [code,entry] of Object.entries(catalog.locales)){
  if(!["ltr","rtl"].includes(entry.direction))errors.push(code+" invalid direction");
  for(const group of ["nav","hero","labels","sections","meta"]){for(const k of Object.keys(en[group]))if(typeof entry.messages[group]?.[k]!=="string"||!entry.messages[group][k].trim())errors.push(code+" missing "+group+"."+k)}
  if(!Array.isArray(entry.messages.about?.intro)||entry.messages.about.intro.length!==en.about.intro.length||!entry.messages.about.title)errors.push(code+" missing about");
  if(code==="en")continue;
  const i18n=createI18n(catalog,{requested:code});
  for(const item of data.expertise)if(!localizedExpertise(item,i18n).translationComplete)errors.push(code+" incomplete expertise "+item.id);
  for(const item of data.projects)if(!localizedProject(item,i18n).translationComplete)errors.push(code+" incomplete project "+item.id);
  for(const item of data.insightCategories)if(!entry.messages.insightCategories?.[item.id])errors.push(code+" missing insight category "+item.id);
 }
 return errors;
}
