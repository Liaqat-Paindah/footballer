import {createClient} from "@supabase/supabase-js";
import {useState,useEffect} from "react";
import {headings,type Row} from "./roster";

export type Run={base?:number,rows:Row[],details:string[][],columns:string[]};
export type Workspace={version?:number,places?:Row[],records?:Row[],recordFields?:string[],plan?:Row[],fields?:string[],data:Row[],source:string,columns:string[],runs:Run[]};
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const clients=new Map<string,import("@supabase/supabase-js").SupabaseClient>();
function connect(url:string,key:string){
 const id=url+key;
 const client=clients.get(id)??createClient(url,key,{auth:{persistSession:false,detectSessionInUrl:false}});
 clients.set(id,client);
 return {host:url,client};
}
export const configured=url&&key?connect(url,key):null;
function valid(url:string,key:string){
 return /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
}
export function saved(){
 if(configured||typeof window==="undefined")return configured;
 try{
 const {url,key}=JSON.parse(localStorage.getItem("nexus-project")||"{}");
 return valid(url,key)?connect(url,key):null;
 }catch{return null}
}

export function isWorkspace(value:unknown):value is Workspace{
 function fields(cols:unknown):cols is string[]{
 if(!Array.isArray(cols)||!cols.every(c=>typeof c==="string"&&c.trim()===c&&c.length))return false;
 const names=[...headings,"Enumerator Name",...cols].map(c=>c.toLowerCase());
 return new Set(names).size===names.length;
 }
 function rows(items:unknown,width:number){
 return Array.isArray(items)&&items.length>0&&items.every(row=>Array.isArray(row)&&row.length===width&&row.every(v=>typeof v==="string"));
 }
 const w=value as Workspace;
 return !!w&&(!w.places||Array.isArray(w.places)&&(!w.places.length||rows(w.places,6)))&&(!w.records||(fields(w.recordFields)&&(!w.records.length||rows(w.records,5+w.recordFields.length))))&&(!w.plan||(fields(w.fields)&&(!w.plan.length||rows(w.plan,5+w.fields.length))))&&typeof w.source==="string"&&fields(w.columns)&&Array.isArray(w.data)&&(!w.data.length||rows(w.data,5+w.columns.length))&&Array.isArray(w.runs)&&w.runs.every(r=>r&&fields(r.columns)&&rows(r.rows,5+r.columns.length)&&rows(r.details,2)&&r.details.length>=2);
}

function Backup({workspace,load}:{workspace:Workspace,load:(value:Workspace)=>void}){
 const [error,setError]=useState("");
 return <details className="backup">
 <summary>Offline workspace backup</summary>
 <p>Includes the roster, custom fields and the current sample. Store this unencrypted file privately.</p>
 <button type="button" className="outline" onClick={()=>{
 const link=document.createElement("a");
 link.href=URL.createObjectURL(new Blob([JSON.stringify(workspace)],{type:"application/json"}));
 link.download="mgtwell-"+new Date().toISOString().slice(0,10)+".json";
 link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 }}>Download workspace</button>
 <label>Restore workspace<input type="file" accept=".json" onChange={async e=>{
 const file=e.target.files?.[0];
 e.target.value="";
 if(!file)return;
 setError("");
 try{
 const parsed:unknown=JSON.parse(await file.text());
 if(!isWorkspace(parsed))throw Error();
 if(confirm("Replace the current workspace with this backup?"))load(parsed);
 }catch{setError("Choose a valid mgtwell workspace backup.")}
 }}/></label>
 <span role="alert">{error}</span>
 </details>
}

export default function Cloud({workspace,load,sync}:{sync?:ReturnType<typeof import("./sync").useSync>,workspace:Workspace,load:(value:Workspace)=>void}){
 const [account,setAccount]=useState("");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [db,setDb]=useState(configured);
 useEffect(()=>{if(!configured){let active=true;queueMicrotask(()=>{if(active)setDb(saved())});return ()=>{active=false}}},[]);
 useEffect(()=>{
 if(!db)return;
 const {data}=db.client.auth.onAuthStateChange((_,session)=>{
 setAccount(session?.user.email||"");

 });
 return ()=>data.subscription.unsubscribe();
 },[db]);
 if(!db)return <><form onSubmit={async e=>{
 e.preventDefault();
 const form=new FormData(e.currentTarget);
 const url=String(form.get("url")).trim().replace(/\/$/,"");
 const key=String(form.get("key")).trim();
 if(!valid(url,key))return setMessage("Use your https://project-ref.supabase.co URL and sb_publishable_ key.");
 setBusy(true);
 try{
 const response=await fetch(url+"/auth/v1/settings",{headers:{apikey:key},signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error("Supabase rejected these settings. Check the project and key.");
 localStorage.setItem("nexus-project",JSON.stringify({url,key}));
 setDb(connect(url,key));setMessage("Project verified. Sign in to access saved workspaces.");
 }catch(e){setMessage((e as Error).message)}finally{setBusy(false)}
 }}>
 <p>Open your <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Supabase dashboard</a>. Run the setup SQL once in the project SQL Editor. Create an app user under Authentication.</p>
 <button type="button" className="outline" onClick={async()=>{
 try{
 const result=await fetch("/nexus.sql");
 if(!result.ok)throw Error();
 await navigator.clipboard.writeText(await result.text());
 setMessage("SQL copied. Paste it into the SQL Editor and run it once.");
 }catch{setMessage("Use the download link to open the SQL file.")}
 }}>Copy setup SQL</button>
 <p><a href="/nexus.sql" download>Download SQL</a></p>
 <label>Project URL<input required type="url" name="url" placeholder="https://project-ref.supabase.co"/></label>
 <label>Publishable key<input required name="key" placeholder="sb_publishable_..."/></label>
 <p>Only public connection settings are stored in this browser. Your roster stays in this tab until you sign in and save.</p>
 <button disabled={busy} className="primary">{busy?"Checking...":"Verify and connect"}</button>
 <p role="status">{message}</p>
 </form></>;
 const client=db.client;
 async function perform(action:()=>Promise<void>){
 setBusy(true);setMessage("");
 try{await action()}catch(e){setMessage((e as Error).message)}finally{setBusy(false)}
 }

 return <fieldset disabled={busy}>
 <p>{account}</p>
 <p>Changes save automatically to your private Supabase workspace. Only the current sample is shown.</p>
 <button className="primary" disabled={sync?.pending} onClick={sync?.save}>{sync?.pending?"Saving?":"Save workspace"}</button>
 <p role="status">{sync?.error||sync?.label}</p>
 <Backup workspace={workspace} load={load}/>
 <button className="outline" disabled={sync?.pending} onClick={()=>perform(async()=>{
 if(sync?.dirty&&!confirm("Leave without saving your changes?"))return;
 const {error}=await client.auth.signOut({scope:"local"});
 if(error)throw error;
 })}>Sign out</button>
 <p role="status">{message}</p>
 </fieldset>
}
