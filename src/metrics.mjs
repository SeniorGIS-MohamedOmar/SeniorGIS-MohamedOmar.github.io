// Dynamic Portfolio Metrics Engine. Counts describe approved public records, never translations.
// Career span uses the last completed calendar year (Asia/Riyadh), not employment duration.
export function careerSpan(startYear,now=new Date()){
 if(!Number.isInteger(startYear)||startYear<1900||startYear>2100||!Number.isFinite(now.getTime()))return null;
 const year=Number(new Intl.DateTimeFormat("en",{year:"numeric",timeZone:"Asia/Riyadh"}).format(now));
 const span=year-1-startYear;
 return span>=0?span:null;
}
const approved=x=>x?.publicApproved===true;
const published=x=>approved(x)&&x.publicationStatus==="published";
const list=x=>Array.isArray(x)?x:[];
const knownSet=(items,key)=>new Set(list(items).map(x=>x?.[key]).filter(x=>typeof x==="string"&&x.length>0));
const uniqueKnown=(values,known)=>new Set(values.filter(v=>known.has(v)));
export function aggregateMetric(records,kind){
 const rows=list(records).filter(x=>approved(x)&&x.kind===kind);
 if(!rows.length)return null;
 const seen=new Map();
 for(const x of rows){
  if(typeof x.coverageId!=="string"||!x.coverageId||!Number.isSafeInteger(x.lowerBound)||x.lowerBound<0||!["exact","plus"].includes(x.qualifier)||x.countingMode!=="exclusive-aggregate"||!x.evidence)return null;
  const old=seen.get(x.coverageId);
  if(old){if(old.lowerBound!==x.lowerBound||old.qualifier!==x.qualifier)return null;continue;}
  seen.set(x.coverageId,x);
 }
 // Different coverage IDs alone are not proof that real people do not overlap.
 // Until a reviewed disjointness protocol is implemented, suppress multi-cohort totals.
 if(seen.size!==1)return null;
 const x=seen.values().next().value;
 return {value:x.lowerBound,plus:x.qualifier==="plus",historical:true};
}
export function computeMetrics(data,now=new Date()){
 const projects=list(data.projects).filter(published),experience=list(data.experience).filter(approved);
 const countries=uniqueKnown([...list(data.profile?.countryCodes),...experience.flatMap(x=>list(x.countryCodes)),...projects.flatMap(x=>list(x.countryCodes))],knownSet(data.countries,"code"));
 const sectors=uniqueKnown([...experience.flatMap(x=>list(x.sectorIds)),...projects.flatMap(x=>list(x.sectorIds))],knownSet(data.sectors,"id"));
 const specializations=uniqueKnown(list(data.coreSpecializations),knownSet(data.expertise,"id"));
 const span=careerSpan(data.profile?.careerStartYear,now);
 const count=knownSet(projects,"id").size;
 const items=[];
 if(span!==null)items.push({key:"careerSpan",value:span,plus:true});
 if(countries.size)items.push({key:"countries",value:countries.size});
 if(specializations.size)items.push({key:"specializations",value:specializations.size});
 if(sectors.size)items.push({key:"sectors",value:sectors.size});
 if(count)items.push({key:"publishedProjects",value:count});
 for(const key of ["beneficiaries","clients"]){const m=aggregateMetric(data.beneficiaryAggregates,key);if(m&&m.value>0)items.push({key,...m})}
 return items;
}
export function actualReleaseDate(data,now=new Date()){
 // A content edit or page load is not a public deployment.
 const raw=data.release?.publishedAt;
 if(typeof raw!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(raw))return null;
 const date=new Date(raw+"T00:00:00Z");
 if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==raw||date>now)return null;
 return date;
}
export function careerIntro(text,data,locale,now=new Date()){
 const span=careerSpan(data.profile?.careerStartYear,now);
 if(span===null||typeof text!=="string")return text;
 // Preserve approved wording; replace only the original year value.
 if(locale==="en")return text.replace(/more than 17 years/, "more than "+span+" years");
 if(locale==="ar")return text.replace(/أكثر من 17 عامًا/, "أكثر من "+span+" عامًا");
 return text;
}
export function renderMetrics(data,i,doc=document,now=new Date()){
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 const slot=doc.querySelector("#career-metrics");
 if(slot){slot.replaceChildren();const items=computeMetrics(data,now);if(items.length){
  const heading=el("h3",i.t("labels.careerHighlights"),"metrics-heading");
  const grid=el("div",null,"metrics-grid");
  for(const m of items){const card=el("div",null,"metric-card"),value=el("strong",new Intl.NumberFormat(i.locale).format(m.value)+(m.plus?"+":""),"metric-value");value.dir="ltr";card.append(value,el("span",i.t("labels."+m.key),"metric-label"));if(m.historical)card.append(el("small",i.t("labels.historicalAggregate"),"metric-note"));grid.append(card)}
  slot.append(heading,grid);
 }}
 const foot=doc.querySelector("#last-updated");if(foot){const date=actualReleaseDate(data,now);foot.hidden=!date;foot.textContent=date?i.t("labels.lastUpdated")+": "+new Intl.DateTimeFormat(i.locale,{year:"numeric",month:"short",day:"numeric",timeZone:"UTC"}).format(date):""}
}
