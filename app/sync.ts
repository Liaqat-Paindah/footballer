import {toast} from "sonner";
﻿import {useEffect,useState,useRef} from "react";
import {saved,isWorkspace,type Workspace} from "./cloud";

export function useSync(workspace:Workspace,initialTime?:string){
 const [savedAt,setSavedAt]=useState(initialTime);
 const [stored,mark]=useState(workspace);
 const [pending,setPending]=useState(false);
 const [error,report]=useState("");
 const lock=useRef(false);
 const dirty=stored!==workspace;
 async function save(value:Workspace,manual=false){
 if(lock.current)return;
 lock.current=true;
 if(manual)toast.loading('Saving workspace...',{id:'database'});
 setPending(true);
 report("");
 try{
 const db=saved();
 if(!db)throw Error("Supabase is unavailable.");
 if(!isWorkspace(value))throw Error("Check your columns and records before saving.");
 const {data,error}=await db.client.from("nexus_snapshots").insert({
 title:value.source+" · "+value.data.length+" people",workspace:value
 }).select("id,created_at").single();
 if(error)throw error;
 if(!data?.id||!data.created_at)throw Error("Supabase did not confirm the save. Please retry.");
 setSavedAt(data.created_at);
 mark(value);
 toast.success("Saved to database",{id:"database",duration:2200});
 }catch(e){const message=(e as Error).message||"Unable to save changes.";report(message);toast.error("Database save failed",{id:"database",description:message,duration:6000})}
 finally{lock.current=false;setPending(false)}
 }
 useEffect(()=>{
 if(!dirty)return;
 const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=true};
 window.addEventListener("beforeunload",warn);
 const timer=!pending&&!error?setTimeout(()=>save(workspace),1200):undefined;
 return ()=>{clearTimeout(timer);window.removeEventListener("beforeunload",warn)};
 },[dirty,pending,error,workspace]);
 return {dirty,pending,error,save:()=>save(workspace,true),label:error?"Save failed":pending?"Saving…":dirty?"Unsaved changes":savedAt?"Saved to database on "+new Date(savedAt).toLocaleString():"Save to database"};
}
