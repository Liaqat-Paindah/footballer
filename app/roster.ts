export const headings = ["Enumerator","Province","District","Project","Enumerator ID"];
export type Row = string[];
const locations = [
 ["Kabul","Paghman","Bagrami","Surobi","Kabul City"],
 ["Herat","Injil","Guzara","Karukh","Herat City"],
 ["Balkh","Mazar-i-Sharif","Balkh","Dehdadi","Sholgara"],
 ["Nangarhar","Jalalabad","Behsud","Surkh Rod","Kama"],
 ["Kandahar","Daman","Panjwayi","Arghandab","Kandahar City"],
 ["Kunduz","Aliabad","Imam Sahib","Kunduz City","Khanabad"]
];
const first="Ahmad Fatima Mohammad Laila Farid Mariam Omar Zahra Hamid Amina Bilal Sara Khalid Nadia Hassan Farah".split(" ");
const last="Rahimi Ahmadi Noori Karimi Safi Azizi Amiri Habibi".split(" ");
export const demo = Array.from({length:128},(_,i)=>{
 const place=locations[i%6];
 return [first[i%16]+" "+last[(i+Math.floor(i/16))%8],place[0],place[1+Math.floor(i/6)%4],["WASH","Education","Health","Livelihoods","Nutrition"][i%5],"EN-"+String(i+1).padStart(3,"0")];
});
export function draw(rows:Row[],size:number){
 const pool=rows.slice();
 for(let i=0;i<size;i++){
  const n=pool.length-i;
  let value;
  do {value=crypto.getRandomValues(new Uint32Array(1))[0]} while(value>=Math.floor(2**32/n)*n);
  const j=i+value%n;
  [pool[i],pool[j]]=[pool[j],pool[i]];
 }
 return pool.slice(0,size);
}
export async function read(file:File, existing:string[]=[],plan=false){
 const {Workbook}=(await import("exceljs")).default;
 const book=new Workbook();
 try{await book.xlsx.load(await file.arrayBuffer())}catch{throw Error("Choose a valid, unprotected .xlsx workbook.")}
 const sheet=book.worksheets[0];
 if(!sheet) throw Error("No worksheets found.");
 const headers:string[]=[];
 sheet.getRow(1).eachCell((cell,index)=>headers[index]=cell.text.trim().toLowerCase());
 const cols=headings.map(h=>headers.indexOf(h.toLowerCase()));
 if(cols[0]<0) cols[0]=headers.indexOf("enumerator name");
 if(cols.slice(0,4).includes(-1))throw Error("Check the first sheet. Row 1 must contain Enumerator, Province, District and Project.");
 
 const columns=[...existing];
 const used=new Set<string>();
 sheet.getRow(1).eachCell((cell,index)=>{
 const title=cell.text.trim(), name=title.toLowerCase();
 if(!name)return;
 const normalized=name==="enumerator name"?"enumerator":name;
 if(used.has(normalized))throw Error("Duplicate header: "+title);
 used.add(normalized);
 if(!cols.includes(index)&&!columns.some(c=>c.toLowerCase()===name))columns.push(title);
 });
 cols.push(...columns.map(c=>headers.indexOf(c.toLowerCase())));
 const rows:Row[]=[], seen=new Set<string>();
 sheet.eachRow((row,i)=>{
 if(i===1)return;
 const values=cols.map(c=>{if(c<0)return "";const cell=row.getCell(c);return cell.value instanceof Date?cell.value.toISOString().slice(0,10):cell.text.trim()});
 if(!values.some(Boolean))return;
 if(values.slice(0,plan||cols[4]<0?4:5).includes(""))throw Error("Missing data in row "+i+". Complete all included fields.");
 const key=(values[4]||values[0]).toLowerCase();
 if(plan)validatePlan(columns,values,i);
 if(plan&&columns[0]==="Total target"&&columns.includes("Visit ID")){
 const id=5+columns.indexOf("Visit ID");
 values[id] ||= crypto.randomUUID();
 if(seen.has("visit:"+values[id]))throw Error("Duplicate Visit ID in row "+i);
 seen.add("visit:"+values[id]);
 }
 if(!plan&&seen.has(key))throw Error("Duplicate in row "+i+". Use a unique Enumerator ID for each person.");
 if(!plan)seen.add(key);
 rows.push(values);
 });
 if(!rows.length)throw Error("The first sheet has no records.");
 return {rows,columns};
}
export async function download(rows:Row[],columns:string[],details?:string[][],plan=false){
 const {Workbook}=(await import("exceljs")).default;
 const book=new Workbook();
 const collection=plan&&columns[0]==="Collection date";
 const sheet=book.addWorksheet(collection?"Data collection":plan?"Monitoring plan":"Enumerators");
 const omitId=rows.length&&rows.every(r=>!r[4]);
 sheet.addRows([[...(omitId?headings.slice(0,4):headings),...columns],...rows.map(r=>omitId?[...r.slice(0,4),...r.slice(5)]:r)]);
 sheet.columns.forEach(c=>c.width=24);
 sheet.getRow(1).font={bold:true,color:{argb:"FFFFFFFF"}};
 sheet.getRow(1).fill={type:"pattern",pattern:"solid",fgColor:{argb:"FF08796D"}};
 if(details){
 const audit=book.addWorksheet("Draw details");
 audit.addRows(details);
 audit.columns.forEach(c=>c.width=44);
 }
 const url=URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()]));
 const link=document.createElement("a");
 link.href=url;
 link.download=collection?"Data-collection.xlsx":plan?"Monitoring-plan.xlsx":details?"mgtwell-sample.xlsx":rows.length?"mgtwell-roster.xlsx":"mgtwell-template.xlsx";
 link.click();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export const planFields=["Total target","Start date","End date","Deadline","Remarks","Site","Visit ID","Activity","Indicator","Supervisor","Frequency","Status","Follow-up action"];
export const collectionFields=["Collection date","Visit ID","Site","Indicator","Completed","Refused","Unavailable","Quality check","Remarks"];
export function validatePlan(columns:string[],row:Row,i:number){
 const get=(name:string)=>columns.includes(name)?row[5+columns.indexOf(name)]:"";
 const [target,start,end,deadline]=planFields.map(get);
 if(columns[0]==="Collection date"){
 if(!get("Collection date")||!get("Completed"))throw Error("Enter collection date and completed count in row "+i);
 for(const name of ["Completed","Refused","Unavailable"])if(get(name)&&!/^\d+$/.test(get(name)))throw Error("Use whole numbers for "+name+" in row "+i);
 }
 if(target&&!/^\d+$/.test(target))throw Error("Use a whole number for total target in row "+i);
 for(const d of [start,end,deadline,get("Collection date")]){
 if(d&&(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d))throw Error("Use YYYY-MM-DD dates in row "+i);
 }
 if(start&&end&&end<start)throw Error("End date precedes start date in row "+i);
}
