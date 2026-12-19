import {useState} from "react";
import reference from "./locations.json";
import type {Row} from "./roster";

export function names(rows:Row[],index:number){
 return Array.from(new Set(rows.map(row=>row[index]).filter(Boolean))).sort();
}
export function Locations({places,add}:{places:Row[],add:(row:Row)=>void}){
 const [province,setProvince]=useState("");
 const [search,filter]=useState("");
 const [message,status]=useState("");
 const provinces=names(places,0);
 const matches=places.filter(r=>(!province||r[0]===province)&&r.join(" ").toLowerCase().includes(search.toLowerCase()));
 return <>
 <p>{provinces.length} provinces · {new Set(places.map(r=>JSON.stringify(r.slice(0,2)))).size} districts · {places.filter(r=>r[5]).length} sites</p>
 <form onSubmit={e=>{
 e.preventDefault();
 const form=new FormData(e.currentTarget);
 const [p,d,site]=["province","district","site"].map(key=>String(form.get(key)).trim());
 const match=(a:string,b:string)=>a.toLowerCase()===b.toLowerCase();
 if(!p||!d)return status("Enter a province and district.");
 const parent=provinces.find(x=>match(x,p))||p;
 const district=places.find(r=>r[0]===parent&&match(r[1],d))?.[1]||d;
 if(places.some(r=>r[0]===parent&&r[1]===district&&match(r[5]||"",site)))return status("This location already exists.");
 add([parent,district,crypto.randomUUID(),"","",site]);
 setProvince(parent);filter(site||district);status("Location added. Changes save automatically.");
 e.currentTarget.reset();
 }}>
 <label>Province<input list="province-list" name="province" placeholder="Choose or type a province" required/></label>
 <datalist id="province-list">{provinces.map(x=><option key={x}>{x}</option>)}</datalist>
 <label>District<input list="district-list" name="district" placeholder="Choose or type a district" required/></label>
 <datalist id="district-list">{names(places,1).map(x=><option key={x}>{x}</option>)}</datalist>
 <label>Village or site (optional)<input name="site" placeholder="Village, school or health centre"/></label>
 <button className="primary">Add location</button>
 <p role="status">{message}</p>
 </form>
 <select aria-label="Filter by province" value={province} onChange={e=>{setProvince(e.target.value);filter("")}}><option value="">All provinces</option>{provinces.map(p=><option key={p}>{p}</option>)}</select>
 <input aria-label="Find location" placeholder="Search locations" value={search} onChange={e=>filter(e.target.value)}/>
 <div className="places">{matches.map(r=><p key={r[2]}>{[r[0],r[1],r[5]||r[4]].filter(Boolean).join(" · ")}</p>)}</div>
 <p>Adapted from <a href="https://github.com/open-admin-data/afghanistan-administrative-divisions">Open Admin Data</a> · CC BY 4.0</p>
 </>
}
export {reference};
