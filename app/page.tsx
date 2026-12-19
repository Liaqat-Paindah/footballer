"use client";
import {toast} from "sonner";
import {useState,useRef,useMemo} from "react";
import {Cloud as CloudIcon,Users,MapPin,Map,FolderKanban,Shuffle,Columns3,Trash2,CircleHelp,Upload,Download,SlidersHorizontal,Search,ChevronRight,ChevronLeft,ChevronDown,Minus,Plus,X,FileSpreadsheet,Table2,RotateCcw,CheckCircle2} from "lucide-react";
import Brand from "./brand";
import {useSync} from "./sync";
import Access from "./access";
import {Editor} from "./editor";
import {Locations,reference} from "./places";
import {collectionFields,planFields,demo,draw,read,download as exportExcel,headings,type Row} from "./roster";

import Cloud,{type Run,type Workspace} from "./cloud";
function download(...args:Parameters<typeof exportExcel>){
 toast.promise(exportExcel(...args),{loading:"Preparing Excel workbook...",success:"Excel download started",error:"Could not create the workbook. Please try again."});
}
const labels=["Enumerators","Provinces","Districts","Projects"];
const unique=(rows:Row[],c:number)=>Array.from(new Set(rows.map(r=>r[c]))).sort();
export default function Page(){return <Access>{(initial,savedAt)=><Dashboard initial={initial} savedAt={savedAt}/>}</Access>}
function expand(rows:Row[],fields:string[],defaults:string[]){
 const normalized=fields.map(h=>defaults.find(c=>h.toLowerCase()===c.toLowerCase())||h);
 const extra=defaults.filter(c=>!fields.some(h=>h.toLowerCase()===c.toLowerCase()));
 return {rows:rows.map(r=>[...r,...extra.map(()=>"")]),fields:[...normalized,...extra]};
}
function Dashboard({initial,savedAt}:{initial?:Workspace,savedAt?:string}){
 const [tab,view]=useState("Sampling");
 const collecting=tab==="Data collection",planning=tab==="Monitoring plan";
 const [places,setPlaces]=useState<Row[]>(initial?.places??[]);
 const locations=[...reference,...places];
 const [records,setRecords]=useState<Row[]>(initial?.records??[]),[recordFields,setRecordFields]=useState(initial?.recordFields??collectionFields);
 const [draft,setDraft]=useState<Row>();
 const [purpose,setPurpose]=useState("");
 const planMode=planning||collecting, sampling=tab==="Sampling";
 const [roster,setRoster]=useState<Row[]>(()=>expand(initial?.data??[],initial?.columns??[],initial?.version?[]:["Site"]).rows),[source,setSource]=useState(initial?.source??"My roster");
 const [plan,setPlan]=useState<Row[]>(()=>expand(initial?.plan??[],initial?.fields??planFields,initial?.version?[]:planFields).rows),[fields,setFields]=useState(()=>expand([],initial?.fields??planFields,initial?.version?[]:planFields).fields);
 const [custom,setCustom]=useState<string[]>(()=>expand([],initial?.columns??[],initial?.version?[]:["Site"]).fields);
 const [editing,edit]=useState<Row>();
 const data=collecting?records:planning?plan:roster,setData=collecting?setRecords:planning?setPlan:setRoster;
 const columns=collecting?recordFields:planning?fields:custom,setColumns=collecting?setRecordFields:planning?setFields:setCustom;
 function navigate(name:string){view(name);reset()}
 function collect(row:Row){
 const visit=row.slice();
 const index=5+fields.indexOf("Visit ID");
 if(!visit[index]){visit[index]=crypto.randomUUID();setPlan(plan.map(r=>r===row?visit:r))}
 setDraft([...visit.slice(0,5),...recordFields.map(c=>["Visit ID","Site","Indicator"].includes(c)&&fields.includes(c)?visit[5+fields.indexOf(c)]||"":"")]);
 edit(undefined);navigate("Data collection");setModal("New record");
 }
 function assign(run:Run){
 const extra=run.columns.filter(c=>!fields.some(h=>h.toLowerCase()===c.toLowerCase()));
 const next=[...fields,...extra];
 setFields(next);
 setPlan([...plan.map(r=>[...r,...extra.map(()=>"")]),...run.rows.map(r=>[...r.slice(0,5),...next.map(c=>{
 if(c==="Visit ID")return crypto.randomUUID();if(c==="Status")return "Planned";
 const index=run.columns.findIndex(h=>h.toLowerCase()===c.toLowerCase());
 return index<0?"":r[5+index];
 })])]);
 navigate("Monitoring plan");toast.success("Added to monitoring plan");
 }
 const [filters,setFilters]=useState(["","",""]),[size,setSize]=useState("20"),[percent,setPercent]=useState(false);
 const [query,setQuery]=useState(""),[page,setPage]=useState(0);
 const [current,setCurrent]=useState<Run|undefined>(initial?.runs?.[0]),[selected,setSelected]=useState<Run>();
 const [modal,setModal]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);

 const workspace=useMemo<Workspace>(()=>({version:2,data:roster,source,columns:custom,runs:current?[current]:[],plan,fields,places,records,recordFields}),[roster,source,custom,current,plan,fields,places,records,recordFields]);
 const sync=useSync(workspace,savedAt);
 const visible=selected?.columns??columns;
 const protectedFields=collecting?["Collection date","Visit ID","Completed","Refused","Unavailable"]:planning?["Total target","Visit ID"]:[];
 const defaults=selected?custom:collecting?collectionFields:planning?planFields:["Site"];
 const available=defaults.filter(name=>!visible.some(c=>c.toLowerCase()===name.toLowerCase()));
 function locked(name:string){
 return !selected&&protectedFields.includes(name);
 }
 function addColumn(raw:string){
 const input=raw.trim();
 const value=defaults.find(c=>c.toLowerCase()===input.toLowerCase())??input;
 if(!value||[...headings,"Enumerator Name",...visible].some(c=>c.toLowerCase()===value.toLowerCase())){
 setError("Enter a unique column name.");
 return;
 }
 if(selected){
 updateRun({...selected,base:selected.base??selected.columns.length,columns:[...visible,value],rows:selected.rows.map(r=>[...r,""])});
 setModal("");setError("");
 }else{
 setColumns([...columns,value]);setData(data.map(r=>[...r,""]));resetView();
 }
 toast.success("Column added",{description:value});
 requestAnimationFrame(()=>{const el=document.querySelector(".scroll");if(el)el.scrollLeft=el.scrollWidth});
 }
 function removeColumn(index:number){
 const name=visible[index];
 if(locked(name)||!confirm("Remove "+name+" and its values from this table? This change will save automatically."))return;
 const next=visible.filter((_,i)=>i!==index);
 const rows=(selected?.rows??data).map(row=>row.filter((_,i)=>i!==index+5));
 if(selected){
 const base=selected.base??visible.length;
 updateRun({...selected,columns:next,rows,base:index<base?base-1:base});
 }
 else {setColumns(next);setData(rows)}
 toast.success("Column removed",{description:name});
 setError("");
 }
 const file=useRef<HTMLInputElement>(null);
 const eligible=data.filter(row=>filters.every((f,i)=>!f||f===row[i+1]));
 const [byProvince,group]=useState(false);
 const groups=byProvince?unique(eligible,1).map(p=>eligible.filter(r=>r[1]===p)):[eligible];
 const quota=(rows:Row[])=>percent?Math.ceil(+size*rows.length/100):+size;
 const count=groups.reduce((sum,rows)=>sum+quota(rows),0);
 const valid=groups.every(rows=>Number.isInteger(quota(rows))&&quota(rows)<=rows.length)&&Number.isInteger(count)&&count>0&&count<=eligible.length&&+size<= (percent?100:eligible.length);
 const shown=selected?.rows??eligible;
 const found=shown.filter(r=>r.join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 const start=page*8;
 function resetView(run?:Run){setSelected(run);setQuery("");setPage(0);setModal("");setError("")}
 function reset(){group(false);setFilters(["","",""]);setSize("20");setPercent(false);resetView()}
 function updateRun(run:Run){
 setCurrent(run);setSelected(run);
 }
 function generate(){
 const run={columns,rows:groups.flatMap(rows=>draw(rows,quota(rows))),details:[["Date (UTC)",new Date().toISOString()],["Source",source],["Method",byProvince?"Random within each province":"Simple random without replacement"],...filters.map((f,i)=>[headings[i+1],f||"All"]),["Eligible",String(eligible.length)],["Sample",String(count)],["Requested",size+(percent?"%":" people")],["Purpose",purpose],["Sampling fraction",(100*count/eligible.length).toFixed(1)+"%"],...groups.map(g=>[byProvince?g[0][1]:"Overall",quota(g)+" of "+g.length])]};
 setCurrent(run);resetView(run);toast.success("Sample generated",{description:count+" selected from "+eligible.length+" eligible enumerators"});
 }
 async function upload(input:File){
 setBusy(true);setError("");
 try{const {rows,columns:extra}=await read(input,columns,planMode);if(data.length&&!confirm("Replace all records in "+tab+"?"))return;setColumns(extra);setData(rows);if(!planMode)setSource(input.name);reset();setSize(String(Math.min(20,rows.length)));toast.success("Excel import complete",{description:rows.length+" records imported"})}
 catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 return <>
 <header><nav><Brand/><span className="divider"/>{["Sampling","Enumerators","Monitoring plan","Data collection"].map(t=><button key={t} className={tab===t?"active":""} onClick={()=>navigate(t)}>{t}</button>)}<button onClick={()=>{setModal("Afghanistan")}}>Locations</button><button className="help cloud" aria-label="Supabase" onClick={()=>setModal("Supabase")}><CloudIcon/>Account</button><button aria-label="Help" className="guide" onClick={()=>setModal("Sampling guide")}><CircleHelp/>Help</button><b className="avatar">ME</b></nav></header>
 <main>
 <div className="syncbar"><span>Afghanistan &nbsp; / &nbsp; {tab}</span><button onClick={sync.save} disabled={sync.pending} title="Save workspace to Supabase now"><CloudIcon/>{sync.label}</button></div>
 {sync.error&&<div className="failure" role="alert">{sync.error}<button onClick={sync.save}>Retry save</button></div>}
 <section className="intro"><div><small>MONITORING &amp; EVALUATION</small><h1>{sampling?"Random sampling":tab}</h1><p>{sampling?"Select a random sample of enumerators for field monitoring.":collecting?"Log completed interviews, nonresponse and quality checks.":planMode?"Schedule assignments and track targets, dates and deadlines.":"Manage your staff directory and sampling roster."}</p></div>
 <div className="actions">{!sampling&&<button className="outline" onClick={()=>{edit(undefined);setDraft(undefined);setModal("New record")}}><Plus/>{collecting?"Add field record":planMode?"Add visit":"Add enumerator"}</button>}<button className="outline" onClick={()=>download([],columns,undefined,planMode)}><Download/>Excel template</button><button className="primary" onClick={()=>setModal("Import Excel")}><Upload/>Import Excel</button></div></section>
 <section className="stats">{[Users,MapPin,Map,FolderKanban].map((Icon,i)=><article key={i}><span className={"icon c"+i}><Icon/></span><div>{collecting?["Completed","Refused","Unavailable","Field records"][i]:planMode&&i===0?"Total target":labels[i]}<strong>{collecting?i===3?records.length:records.reduce((n,r)=>n+Number(r[5+recordFields.indexOf(["Completed","Refused","Unavailable"][i])]||0),0):i===0?planMode?data.reduce((n,r)=>n+(Number(r[5])||0),0):data.length:i===2?new Set(data.map(r=>JSON.stringify(r.slice(1,3)))).size:unique(data,i).length}</strong></div></article>)}</section>
 <div className={sampling?"grid":"wide"}>
 {sampling&&<>
 <aside><div className="title"><SlidersHorizontal/><h2>Sample settings</h2><button title="Reset settings" onClick={reset}><RotateCcw/></button></div>
 <div className="settings"><label>Sampling purpose<input className="cell method" value={purpose} placeholder="e.g. Quarterly verification" onChange={e=>{setPurpose(e.target.value);resetView()}}/></label>{filters.map((value,i)=><label key={i}>{headings[i+1]}<div className="select"><select value={value} onChange={e=>{setFilters(filters.map((f,j)=>j===i?e.target.value:i===0&&j===1?"":f));resetView()}}><option value="">All {labels[i+1].toLowerCase()}</option>{unique(i===1&&filters[0]?data.filter(r=>r[1]===filters[0]):data,i+1).map(x=><option key={x}>{x}</option>)}</select><ChevronDown/></div></label>)}
 <hr/><label>Sampling method<select className="method" value={Number(byProvince)} onChange={e=>{group(e.target.value==="1");resetView()}}><option value="0">Simple random</option><option value="1">Random per province</option></select></label><div className="size">{byProvince?"Per province":"Sample size"}<div>{["Number","%"].map((name,i)=><button key={name} className={percent===!!i?"on":""} onClick={()=>{setPercent(!!i);resetView()}}>{name}</button>)}</div></div>
 <div className="step"><button aria-label="Decrease" onClick={()=>{setSize(String(Math.max(1,+size-1)));resetView()}}><Minus/></button><input aria-label="Sample size" type="number" value={size} onChange={e=>{setSize(e.target.value);resetView()}}/><button aria-label="Increase" onClick={()=>{setSize(String(+size+1));resetView()}}><Plus/></button></div>
 <p className="summary">{valid?<><b>{count}</b> of {eligible.length} eligible enumerators</>:eligible.length?"Enter a valid size up to "+(percent?"100%":Math.min(...groups.map(r=>r.length))):"No eligible enumerators"}</p>
 {valid&&<p className="summary">{(count*100/eligible.length).toFixed(1)}% coverage ? No replacement</p>}
 {byProvince&&valid&&<details><summary>Allocation by province</summary>{groups.map(g=><p key={g[0][1]}>{g[0][1]} ? {quota(g)} of {g.length}</p>)}</details>}
 <button className="primary generate" disabled={!valid} onClick={generate}><Shuffle/>Generate sample</button></div></aside></>}
 <section className="list"><div className="title">{selected?<CheckCircle2/>:<Table2/>}<h2>{selected?"Random sample":sampling?"Sampling frame":tab}</h2><em>{shown.length}</em>
 {selected?<><button onClick={()=>assign(selected)}>Add to plan</button><button onClick={()=>resetView()}>Back</button><button className="primary" onClick={()=>download(selected.rows,selected.columns,selected.details)}><Download/>Export</button></>:<span className="source" title={source}><FileSpreadsheet/>{collecting?"Field records":planMode?"Assignments":source==="Demo roster"?"Demo data":source}</span>}</div>
 <div className="tools"><div className="search"><Search/><input placeholder="Search enumerators..." aria-label="Search roster" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></div>
 {sampling&&!selected&&current&&<button onClick={()=>resetView(current)}>Current sample</button>}
 <button onClick={()=>setModal("Manage columns")}><Columns3/>Columns</button>{!selected&&<><button aria-label="Export roster" title="Export roster" onClick={()=>download(data,columns,undefined,planMode)}><Download/></button></>}</div>
 <div className="scroll"><table><thead><tr>{!sampling&&<th>Action</th>}{headings.slice(0,sampling?4:5).map(h=><th key={h}>{h}</th>)}{visible.map((name,index)=><th key={name}>{name}{!locked(name)&&<button className="remove-field" title={"Remove "+name} aria-label={"Remove "+name+" column"} onClick={()=>removeColumn(index)}><X/></button>}</th>)}</tr></thead><tbody>
 {found.slice(start,start+8).map((r,i)=><tr key={i}>{!sampling&&<td><button onClick={()=>{edit(r);setModal("Edit record")}}>Edit</button>{planning&&<><button onClick={()=>collect(r)}>Collect</button><p>{records.filter(x=>x[5+recordFields.indexOf("Visit ID")]&&x[5+recordFields.indexOf("Visit ID")]===r[5+fields.indexOf("Visit ID")]).reduce((n,x)=>n+Number(x[5+recordFields.indexOf("Completed")]),0)} / {r[5]||"?"} completed</p></>}</td>}<td title={r[4]}><b className={"initial c"+i%5}>{r[0].split(/\s+/).slice(0,2).map(n=>n[0]).join("")}</b>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td><span className={"tag c"+unique(data,3).indexOf(r[3])%5}>{r[3]}</span></td>{!sampling&&<td>{r[4]}</td>}{(selected?.columns??columns).map((c,j)=><td key={c}>{selected&&j<(selected.base??selected.columns.length)||planMode?r[5+j]:<input className="cell" aria-label={c+" for "+r[0]} placeholder="Add value" value={r[5+j]??""} onChange={e=>{
 const next=r.slice();next[5+j]=e.target.value;
 if(selected)updateRun({...selected,rows:selected.rows.map(row=>row===r?next:row)});else setData(data.map(row=>row===r?next:row));
 }}/>}</td>)}</tr>)}
 </tbody></table></div>{!found.length&&<div className="empty">{data.length?"No matches":collecting?"Choose Collect on a planned visit or add a field record.":planMode?"Add a visit or add a random sample to your plan.":<>Import your roster or add people under Enumerators.<button className="outline" onClick={()=>{setRoster(demo.map(r=>[...r,...custom.map(()=>"")]));setSource("Demo roster");reset()}}>Try 128 demo records</button></>}</div>}
 <footer>Showing {found.length?start+1:0}–{Math.min(start+8,found.length)} of {found.length}<button aria-label="Previous page" disabled={!page} onClick={()=>setPage(page-1)}><ChevronLeft/></button>{page+1} / {Math.max(1,Math.ceil(found.length/8))}<button aria-label="Next page" disabled={start+8>=found.length} onClick={()=>setPage(page+1)}><ChevronRight/></button></footer>
 </section></div></main>
 {modal&&modal!=="Supabase"&&<dialog ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={()=>resetView(selected)}><div className="title"><h2>{modal}</h2><button aria-label="Close" onClick={()=>resetView(selected)}><X/></button></div>
 {modal==="Afghanistan"?<Locations places={locations} add={row=>setPlaces([...places,row])}/>:modal==="New record"||modal==="Edit record"?<Editor locations={locations} initial={editing?[editing]:draft?[draft]:undefined} columns={columns} roster={roster} plan={planMode} save={row=>{if(planning&&plan.some(r=>r!==editing&&r[5+fields.indexOf("Visit ID")]===row[5+fields.indexOf("Visit ID")]))throw Error("Visit ID must be unique.");setData(editing?data.map(r=>r===editing?row:r):[...data,row]);toast.success(editing?"Record updated":"Record added");resetView()}}/>:modal==="Manage columns"?<><form onSubmit={e=>{
 e.preventDefault();
 addColumn(String(new FormData(e.currentTarget).get("column")));
 }}><p>Add a text field to this {selected?"draw":collecting?"field register":planMode?"monitoring plan":"roster"}.</p><input name="column" placeholder="e.g. Language" required/><button className="primary">Add column</button><p role="alert">{error}</p></form>{available.length>0&&<div className="restore">{available.map(name=><button key={name} onClick={()=>addColumn(name)}><Plus/>Add {name}</button>)}</div>}<div className="column-list">{visible.map((c,i)=><div key={c}><span>{c}</span>{locked(c)?<span>Required</span>:<button aria-label={"Remove "+c} onClick={()=>removeColumn(i)}><Trash2/>Remove</button>}</div>)}</div><p>Core identity and location fields are protected. Changes apply to this table only.</p></>:modal==="Import Excel"?<><p>Use the first sheet of an .xlsx file with Enumerator, Province, District and Project in row 1. Include a unique Enumerator ID if names repeat.</p><p>Import replaces the current {collecting?"field records":planMode?"plan":"roster"}. Extra headers become custom columns.</p><input hidden ref={file} type="file" accept=".xlsx" onChange={e=>{const f=e.target.files?.[0];if(f)upload(f);e.target.value=""}}/><button className="primary" disabled={busy} onClick={()=>file.current?.click()}><Upload/>{busy?"Reading…":"Choose workbook"}</button><p role="alert">{error}</p></>:<><p>1. Import one row per person. Check coverage and remove duplicates before drawing.</p><p>2. Set eligibility using the filters. Table search only changes the preview. Set your sample size in advance. Percentages round up.</p><p>3. Generate a simple random sample without replacement. Each eligible person has an equal chance. Random per province applies the requested count or percentage independently in each province. Selection chances may differ across provinces.</p><p>4. Export the draw and its audit sheet before leaving. Document nonresponse and avoid redrawing to change the result.</p></>}
 </dialog>}
 <dialog ref={el=>{if(el){if(modal==="Supabase"&&!el.open)el.showModal();else if(modal!=="Supabase")el.close()}}} onCancel={()=>resetView(selected)}>
 <div className="title"><h2>Supabase</h2><button aria-label="Close" onClick={()=>resetView(selected)}><X/></button></div>
 <Cloud workspace={workspace} sync={sync} load={w=>{const a=expand(w.data,w.columns,w.version?[]:["Site"]),b=expand(w.plan??[],w.fields??planFields,w.version?[]:planFields);setRoster(a.rows);setCustom(a.fields);setPlan(b.rows);setFields(b.fields);setPlaces(w.places??[]);setRecords(w.records??[]);setRecordFields(w.recordFields??collectionFields);setSource(w.source);setCurrent(w.runs[0]);reset()}}/>
 </dialog>
 </>
}
