import {useState} from "react";
import {names} from "./places";
import {headings,validatePlan,type Row} from "./roster";
export function Editor({locations,initial,columns,roster,plan,save}:{locations:Row[],initial?:Row[],columns:string[],roster:Row[],plan:boolean,save:(row:Row)=>void}){
 const [row,set]=useState<Row>(initial?.[0]??Array(5+columns.length).fill(""));
 const [error,warn]=useState("");
 const provinces=names(locations,0);
 const districts=names(locations.filter(r=>r[0]===row[1]),1);
 const sites=names(locations.filter(r=>r[0]===row[1]&&r[1]===row[2]),5);
 const options:Record<string,string[]>={Status:["Planned","In progress","Completed","Postponed","Cancelled"],Frequency:["Once","Daily","Weekly","Monthly","Quarterly"],"Quality check":["Pending","Verified","Needs review"]};
 function change(i:number,value:string){
 const next=row.slice();next[i]=value;if(i===1)next[2]="";if((i===1||i===2)&&columns.includes("Site"))next[5+columns.indexOf("Site")]="";set(next)
 }
 return <form className="edit" onSubmit={e=>{
 e.preventDefault();
 const clean=row.map(v=>v.trim());
 if(clean.slice(0,4).includes(""))return warn("Complete the first four fields.");
 if(!plan&&roster.some(r=>r!==initial?.[0]&&(clean[4]&&r[4]?clean[4]===r[4]:clean[0].toLowerCase()===r[0].toLowerCase())))return warn("Duplicate person. Use unique IDs for people with the same name.");
 if(plan&&columns[0]==="Total target"&&columns.includes("Visit ID")&&!clean[5+columns.indexOf("Visit ID")])clean[5+columns.indexOf("Visit ID")]=crypto.randomUUID();
 try{if(plan)validatePlan(columns,clean,1);save(clean)}catch(e){warn((e as Error).message)}
 }}>
 {plan&&<label>Assign from roster<select defaultValue="" onChange={e=>{const r=roster[+e.target.value];if(e.target.value&&r)set([...r.slice(0,5),...row.slice(5)])}}><option value="">Select enumerator</option>{roster.map((r,i)=><option key={i} value={i}>{r[0]} · {r[1]} · {r[4]}</option>)}</select></label>}
 <datalist id="site-list">{sites.map(x=><option key={x}>{x}</option>)}</datalist>
 {[...headings,...columns].map((h,i)=><label key={h}>{h}{i<4?" *":""}
 {i===1||i===2?<select required value={row[i]} onChange={e=>change(i,e.target.value)}><option value="">Choose {h}</option>{Array.from(new Set([...(i===1?provinces:districts),row[i]])).filter(Boolean).map(x=><option key={x}>{x}</option>)}</select>:plan&&Object.hasOwn(options,h)?<select value={row[i]} onChange={e=>change(i,e.target.value)}><option value="">Choose {h}</option>{Array.from(new Set([...options[h],row[i]])).filter(Boolean).map(x=><option key={x}>{x}</option>)}</select>:<input readOnly={plan&&h==="Visit ID"&&!!initial?.[0][i]} list={h==="Site"?"site-list":undefined} required={i<4} type={plan&&["Start date","End date","Deadline","Collection date"].includes(h)?"date":plan&&["Total target","Completed","Refused","Unavailable"].includes(h)?"number":"text"} value={row[i]} onChange={e=>change(i,e.target.value)}/>}</label>)}
 <p role="alert">{error}</p><button className="primary">Save record</button>
 </form>
}
