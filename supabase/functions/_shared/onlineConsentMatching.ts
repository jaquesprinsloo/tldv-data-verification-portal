export type ConsentIdentity = {id_number:string;first_name:string;surname:string};
export const normalizeIdentity=(value:string)=>value.trim().replace(/\s+/g,' ').toLowerCase();
export function identityDistance(a:string,b:string){
 a=normalizeIdentity(a);b=normalizeIdentity(b);
 if(a.length>200||b.length>200||Math.abs(a.length-b.length)>2)return 3;
 let prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const row=[i];for(let j=1;j<=b.length;j++)row[j]=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=row;}
 return prev[b.length];
}
export function consentMatchKind(a:ConsentIdentity,b:ConsentIdentity):'exact'|'near'|null {
 const x=[a.id_number,a.first_name,a.surname].map(normalizeIdentity),y=[b.id_number,b.first_name,b.surname].map(normalizeIdentity);
 if([...x,...y].some(v=>!v))return null;
 if(x.every((v,i)=>v===y[i]))return 'exact';
 if(x[1]===y[1]&&x[2]===y[2]&&identityDistance(x[0],y[0])<=2)return 'near';
 if(x[0]===y[0]&&identityDistance(x[1],y[1])+identityDistance(x[2],y[2])<=2)return 'near';
 return null;
}
export const allHaveOnlineConsents=(candidates:ConsentIdentity[],consents:ConsentIdentity[])=>candidates.length>0&&candidates.every(c=>consents.some(o=>consentMatchKind(c,o)!==null));
