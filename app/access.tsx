import {toast} from "sonner";
﻿import {useEffect,useState} from "react";
import Cloud,{configured,saved,isWorkspace,type Workspace} from "./cloud";
import Brand from "./brand";

function explain(error:unknown){
 const e=error as {code?:string,message?:string,status?:number};
 if(e.code==="email_address_not_authorized")return "Supabase cannot send to this address. Ask your project administrator to set up custom SMTP for staff registration.";
 if(e.code==="over_email_send_rate_limit"||e.status===429)return "Supabase has reached its request limit. Check your inbox first and try again later.";
 if(e.code==="user_already_exists")return "This email is already registered. Sign in instead.";
 if(e.code==="email_provider_disabled"||e.code==="signup_disabled")return "Registration is disabled in the Supabase project.";
 return e.message||"Unable to contact Supabase. Please try again.";
}

export default function Access({children}:{children:(initial?:Workspace,savedAt?:string)=>React.ReactNode}){
 const [db,setDb]=useState(configured);
 const [savedAt,setSavedAt]=useState<string>();
 const [initial,restore]=useState<Workspace>();
 const [user,setUser]=useState("");
 const [register,toggle]=useState(false);
 const [message,status]=useState("");
 const [pending,confirmEmail]=useState("");
 const [email,setEmail]=useState("");
 const [busy,working]=useState(false);
 useEffect(()=>{
 if(!db){queueMicrotask(()=>setDb(saved()));return}
 const hash=new URLSearchParams(location.hash.slice(1));
 if(hash.has("error_description")){
 const reason=hash.get("error_description");
 history.replaceState(null,"",location.pathname);
 queueMicrotask(()=>status(reason||"Confirmation failed. Request a new link."));
 }
 const {data}=db.client.auth.onAuthStateChange((_,session)=>{if(!session){setUser("");restore(undefined)}});
 return ()=>data.subscription.unsubscribe();
 },[db]);
 if(user)return <div key={user}>{children(initial,savedAt)}</div>;
 return <main className="access"><section className="list">
 <Brand/>
 <small>AFGHANISTAN · MONITORING &amp; EVALUATION</small>
 {!db?<><Cloud workspace={{data:[],columns:[],source:"",runs:[]}} load={()=>{}}/><button onClick={()=>location.reload()}>Continue after setup</button></>:pending?<><h1>Check your email</h1>
 <p>Open the confirmation link sent to <b>{pending}</b>, then sign in. If you already have an account, sign in directly.</p>
 <p>Check your spam folder if the email is missing.</p>
 <p role="status">{message}</p>
 <button className="primary generate" disabled={busy} onClick={()=>{confirmEmail("");toggle(false);status("")}}>Go to sign in</button>
 <button className="switch" disabled={busy} onClick={async()=>{
 working(true);status("");
 try{
 const {error}=await db.client.auth.resend({type:"signup",email:pending,options:{emailRedirectTo:location.origin}});
 if(error)throw error;
 status("Confirmation requested. Check your inbox.");
 }catch(error){status(explain(error));toast.error(explain(error),{id:"auth"})}finally{working(false)}
 }}>Resend confirmation</button>
 <button className="switch" disabled={busy} onClick={()=>{confirmEmail("");toggle(true);status("")}}>Change email address</button>
 </>:<>
 <h1>{register?"Create account":"Welcome back"}</h1>
 <p>{register?"Register to start planning field visits.":"Sign in to your monitoring workspace."}</p>
 <form onSubmit={async e=>{
 e.preventDefault();
 const values=new FormData(e.currentTarget);
 const credentials={email:String(values.get("email")).trim(),password:String(values.get("password"))};
 working(true);status("");
 try{
 const result=register?await db.client.auth.signUp({...credentials,options:{emailRedirectTo:location.origin}}):await db.client.auth.signInWithPassword(credentials);
 if(result.error?.code==="email_not_confirmed"){confirmEmail(credentials.email);return}
 if(result.error)throw result.error;
 if(!result.data.session){confirmEmail(credentials.email);return}
 const {data,error}=await db.client.from("nexus_snapshots").select("workspace,created_at").order("created_at",{ascending:false}).limit(1).maybeSingle();
 if(error)throw Error("Signed in, but loading your workspace failed. "+error.message);
 if(data&&!isWorkspace(data.workspace))throw Error("Unable to read the latest workspace.");
 setSavedAt(data?.created_at);restore(data?.workspace);setUser(result.data.session.user.id);toast.success("Signed in",{id:"auth"});
 }catch(error){status(explain(error));toast.error(explain(error),{id:"auth"})}finally{working(false)}
 }}>
 <label>Email address<input required name="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" type="email" placeholder="you@organization.org"/></label>
 <label>Password<input required name="password" autoComplete={register?"new-password":"current-password"} type="password" minLength={register?8:1} placeholder={register?"At least 8 characters":"Your password"}/></label>
 {register&&<p>Confirm your email before signing in.</p>}<button disabled={busy} className="primary generate">{busy?"Please wait…":register?"Register":"Sign in"}</button>
 </form>
 <p role="status">{message}</p>
 <button disabled={busy} className="switch" onClick={()=>{toggle(!register);status("")}}>{register?"Already registered? Sign in":"New to mgtwell? Register"}</button>
 </>}
 </section></main>
}
