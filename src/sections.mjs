import {careerIntro,careerSpan} from "./metrics.mjs";
import {localizedExpertise,localizedProject} from "./i18n.mjs";
const sectionOrder=["problem","value","userGuide","architecture"];
const icons={gis:"▱",automation:"↻","remote-sensing":"⌖",geomatics:"◇",data:"▤",geoai:"✳",assets:"⌘",leadership:"◎"};
const isPublic=x=>x?.publicApproved===true;
const isPublished=x=>isPublic(x)&&x.publicationStatus==="published";
const filled=x=>typeof x==="string"?!!x.trim():Array.isArray(x)?x.length>0:false;
export function localAsset(path,type){
 if(typeof path!=="string"||!/^assets\/[a-zA-Z0-9][a-zA-Z0-9/_-]*\.[a-zA-Z0-9]+$/.test(path))return null;
 return (type==="cv"?/\.pdf$/i:/\.(png|jpe?g|webp|avif)$/i).test(path)?path:null;
}
export function displayPeriod(start,end,i){
 if(!start&&!end)return "";
 const date=v=>{if(!v)return i.t("labels.present");if(/^\d{4}$/.test(v))return v;if(/^\d{4}-\d{2}(-\d{2})?$/.test(v)){const dt=new Date(v.length===7?v+"-01":v);if(!Number.isNaN(dt.getTime()))return new Intl.DateTimeFormat(i.locale,{year:"numeric",month:"short",...(v.length===10?{day:"numeric"}:{}),timeZone:"UTC"}).format(dt)}return ""};
 return start?date(start)+(end===start?"":" – "+date(end)):date(end);
}
export function publicSectionModel(data){
 return {experience:data.experience.filter(isPublic).slice().sort((a,b)=>String(b.start??"").localeCompare(String(a.start??""))),projects:data.projects.filter(isPublished),insights:data.insights.filter(isPublished),education:data.education.filter(isPublic),credentials:data.credentials.filter(isPublic)};
}
export function renderPortfolioSections(data,i,doc=document){
 const q=s=>doc.querySelector(s),el=(tag,text,cls)=>{const x=doc.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x};
 const label=k=>i.t("labels."+k);
 const tr=(item,k)=>i.locale==="en"?item[k]:(item.translations?.[i.locale]?.[k]??item[k]);
 const country=code=>data.countries.find(x=>x.code===code)?.[i.locale]??"";
 const model=publicSectionModel(data);
 function tags(values){const list=el("ul",null,"tags");for(const v of values.filter(filled)){const li=el("li",v);li.dir="auto";list.append(li)}return list}
 function appendText(parent,value){if(typeof value==="string"&&filled(value))parent.append(el("p",value));else if(Array.isArray(value)&&value.some(filled))parent.append(tags(value.filter(v=>typeof v==="string"))); }
 function preview(path,alt){const safe=localAsset(path,"image");if(!safe)return null;const fig=el("figure",null,"protected-preview");const img=el("img");img.src=safe;img.alt=alt;img.loading="lazy";img.decoding="async";img.draggable=false;fig.append(img,el("figcaption",label("ownership"),"preview-watermark"));return fig}
 function anchor(text,href,cls){const a=el("a",text,cls);a.href=href;a.rel="noopener noreferrer";return a}
 function block(title){const d=el("div",null,"info-block");d.append(el("h3",title));return d}
 function reset(id){const x=q("#"+id+"-content");x.replaceChildren();return x}
 function showSection(id,show){const s=q("#"+id);s.hidden=!show;const a=q('.nav-links a[href="#'+id+'"]');if(a)a.hidden=!show}
 function detail(title){const d=el("details",null,"section-detail");d.append(el("summary",title));return d}
 const about=reset("about"),layout=el("div",null,"about-layout"),copy=el("div",null,"about-copy");
 const portrait=localAsset(data.profile.portrait,"image");
 if(portrait){const frame=el("div",null,"portrait-frame"),image=el("img",null,"portrait");image.src=portrait;image.alt=i.get("hero.name");image.loading="lazy";image.draggable=false;frame.append(image);layout.append(frame)}
 for(const p of i.get("about.intro"))copy.append(el("p",careerIntro(p,data,i.locale)));layout.append(copy);about.append(layout);
 const facts=block(label("personalInformation")),dl=el("dl",null,"personal-facts");
 const languages=data.profile.languages.map(x=>{try{return new Intl.DisplayNames([i.locale],{type:"language"}).of(x)}catch{return x}}).join(" · ");
 for(const [k,v] of [["fullName",i.get("hero.name")],["birthYear",data.profile.birthYear],["nationality",country(data.profile.nationality)],["residence",country(data.profile.residenceCountry)],["languages",languages]]){if(v==null||v==="")continue;const row=el("div");row.append(el("dt",label(k)),el("dd",String(v)));dl.append(row)}
 facts.append(dl);about.append(facts);
 for(const [key,records] of [["education",model.education],["credentials",model.credentials]]){if(!records.length)continue;const panel=block(label(key));panel.dataset.qualificationGroup=key;for(const item of records){const row=el("div",null,"qualification");row.dataset.qualificationId=item.id;row.append(el("strong",tr(item,"title")));const period=item.start||item.end?displayPeriod(item.start,item.end,i):item.year?new Intl.NumberFormat(i.locale,{useGrouping:false}).format(Number(item.year)):"";const info=[tr(item,"institution"),period].filter(Boolean).join(" · ");if(info)row.append(el("p",info));panel.append(row)}about.append(panel)}
 const cv=localAsset(data.profile.cv,"cv");if(cv&&["cv","cv-and-approved-software"].includes(data.policy.onlyDownload)){const actions=el("div",null,"cv-actions");const view=anchor(label("viewCV"),cv,"secondary-button");view.target="_blank";const download=anchor(label("downloadCV"),cv,"primary-button");download.download="MOHAMED_OMAR_CV.pdf";actions.append(view,download);about.append(actions)}
 const metrics=el("div",null,"metrics-slot");metrics.id="career-metrics";about.append(metrics);
 const experience=reset("experience");showSection("experience",model.experience.length>0);
 if(model.experience.length){const summary=el("div",null,"metrics-grid"),span=careerSpan(data.profile.careerStartYear),orgs=new Set(model.experience.map(x=>x.employer)).size,codes=new Set(model.experience.flatMap(x=>x.countryCodes));for(const [key,value,plus] of [["careerSpan",span,true],["organizations",orgs,false],["countries",codes.size,false]]){if(value==null)continue;const m=el("div",null,"metric-card"),n=el("strong",new Intl.NumberFormat(i.locale).format(value)+(plus?"+":""),"metric-value");n.dir="ltr";m.append(n,el("span",label(key),"metric-label"));summary.append(m)}experience.append(summary);const timeline=el("ol",null,"career-timeline");timeline.style.marginBlockStart="24px";for(const item of model.experience){const li=el("li",null,"timeline-item"),card=el("article",null,"card");li.dataset.experienceId=item.id;const period=displayPeriod(item.start,item.end,i);if(period)card.append(el("div",period,"record-period"));card.append(el("h3",tr(item,"role")),el("p",tr(item,"employer")));const place=[tr(item,"location"),...item.countryCodes.map(country)].filter(Boolean).join(", ");if(place)card.append(el("p",place,"record-meta"));const desc=tr(item,"details");if(filled(desc)){const d=detail(label("viewDetails"));appendText(d,desc);card.append(d)}li.append(card);timeline.append(li)}experience.append(timeline)}
 const expertise=reset("expertise");
 for(const item of data.expertise){const x=localizedExpertise(item,i),card=el("article",null,"card expertise-card");const icon=el("span",icons[item.id]??"◇","expertise-icon");icon.setAttribute("aria-hidden","true");card.append(icon,el("h3",x.title),el("p",x.summary));const d=detail(label("viewExpertise"));d.append(el("h4",label("capabilities")),tags(x.skills));if(x.tools.length)d.append(el("h4",label("tools")),tags(x.tools));card.append(d);expertise.append(card)}
 const projects=reset("projects");showSection("projects",model.projects.length>0);
 for(const item of model.projects){const x=localizedProject(item,i),card=el("article",null,"card project-card");card.id="project-"+x.id;const fig=preview(x.preview,x.title);if(fig)card.append(fig);const cats=x.specializationIds.map(id=>data.expertise.find(e=>e.id===id)).filter(Boolean).map(e=>localizedExpertise(e,i).title);if(cats.length)card.append(el("p",cats.join(" · "),"record-meta"));card.append(el("h3",x.title));const period=x.executionStart||x.executionEnd?displayPeriod(x.executionStart,x.executionEnd??x.executionStart,i):"";const meta=[x.countryCodes.map(country).filter(Boolean).join(" · "),period].filter(Boolean).join(" · ");if(meta)card.append(el("p",meta,"record-period"));const objective=el("div",null,"project-objective");objective.append(el("h4",i.t("sections.objectives")));appendText(objective,x.sections.objectives);card.append(objective);const d=detail(label("viewProject"));
 for(const k of sectionOrder){const value=x.sections[k];if(!filled(value))continue;const group=detail(i.t("sections."+k));appendText(group,value);d.append(group)}
 if(x.liveUrl){const launch=anchor(label("launchApplication")+" ↗",x.liveUrl,"secondary-button project-launch");launch.target="_blank";card.append(launch)}if(x.repositoryUrl){const repo=anchor(label("viewRepository")+" ↗",x.repositoryUrl,"secondary-button project-launch");repo.target="_blank";card.append(repo)}if(x.guidePath){const guide=anchor(label(data.policy.approvedSoftwareDownloads?.includes(x.id)?"downloadGuide":"readGuide"),x.guidePath,"secondary-button project-launch");card.append(guide)}if(x.requestAccess===true&&x.guidePath){const access=anchor(label("requestAccess"),x.guidePath+"#request-access","secondary-button project-launch");card.append(access)}if(d.children.length>1)card.append(d);projects.append(card)}
 const insights=reset("insights");showSection("insights",model.insights.length>0);
 for(const cat of data.insightCategories){const items=model.insights.filter(x=>x.categoryId===cat.id);if(!items.length)continue;const title=i.get("insightCategories."+cat.id)??cat.title;const group=block(title),grid=el("div",null,"cards");for(const item of items){const card=el("article",null,"card insight-card");card.dataset.insightId=item.id;const fig=preview(item.preview,tr(item,"title"));if(fig)card.append(fig);const period=item.start===item.end?displayPeriod(null,item.end,i):displayPeriod(item.start,item.end,i);if(period)card.append(el("div",period,"record-period"));card.append(el("h3",tr(item,"title")));appendText(card,tr(item,"summary"));const body=tr(item,"details");if(filled(body)){const d=detail(label("viewDetails"));appendText(d,body);card.append(d)}if(item.projectId&&model.projects.some(p=>p.id===item.projectId))card.append(anchor(label("viewProject"),"#project-"+item.projectId,"related-project"));grid.append(card)}group.append(grid);insights.append(group)}
 const contact=reset("contact");for(const [k,title] of [["email",label("email")],["phone",label("phone")],["linkedin","LinkedIn"],["github","GitHub"],["website",label("website")]]){const value=data.contact[k];if(!value)continue;let href=null;if(k==="email"&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))href="mailto:"+value;else if(k==="phone"&&/^\+?[\d ()-]+$/.test(value))href="tel:"+value.replace(/[^+\d]/g,"");else if(["linkedin","github","website"].includes(k)&&/^https:\/\//.test(value))href=value;if(!href)continue;const a=anchor(title,href,"contact-card");if(k==="email"||k==="phone")a.append(el("span",value));else{a.target="_blank";a.append(el("span","↗"))}contact.append(a)}
 q("#copyright").textContent="© "+new Date().getFullYear()+" "+data.profile.displayName+" · "+label("copyright");
}
