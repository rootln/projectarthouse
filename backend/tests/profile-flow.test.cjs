const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'../../account'),html=fs.readFileSync(root+'/index.html','utf8');
class E{
 constructor(){this.hidden=false;this.value='';this.textContent='';this.innerHTML='';this.dataset={};this.listeners={};this.classList={toggle(){}};this.firstChild={textContent:''};this.lastChild={textContent:''};}
 append(){}focus(){}setAttribute(){}setCustomValidity(){}reportValidity(){}querySelectorAll(){return []}querySelector(){return null}addEventListener(name,fn){this.listeners[name]=fn;}
 async event(name){return this.listeners[name]?.({preventDefault(){},currentTarget:this})}
}
async function exercise(name,whatsapp,returnCheckout){
 const els=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new E()]));
 let customer={id:'c',email:'test@example.test',name,whatsapp,profile_complete:!!(name&&whatsapp)};
 const flags=new Map(returnCheckout?[['arthouse.return-checkout','1']]:[]),redirects=[],updates=[];
 const ctx={document:{getElementById:id=>{assert.ok(els[id],id);return els[id]},querySelector:()=>new E(),createElement:()=>new E()},window:{addEventListener(){},ArthouseDialCodes:{entries:[{id:'IN',prefix:'+91',flag:'IN',label:'India'}],shared:[],split:value=>value?{prefix:'+91',region:'IN',national:value.slice(3)}:null,combine:(region,value)=>value?'+91'+value:null}},fetch:async(url,opts)=>({ok:true,json:async()=>{if(url.endsWith('/me'))return{customer,methods:{email:true,google:true}};if(url.endsWith('/profile')){const d=JSON.parse(opts.body);updates.push(d);customer={...customer,...d,profile_complete:true};return{customer};}throw Error(url);}}),location:{search:'',pathname:'/account/',replace:path=>redirects.push(path)},sessionStorage:{getItem:k=>flags.get(k),removeItem:k=>flags.delete(k)},history:{replaceState(){}},URLSearchParams,setInterval,clearInterval,Date};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(root+'/account.js','utf8'),ctx);await new Promise(r=>setImmediate(r));
 if(customer.profile_complete){if(returnCheckout)assert.equal(redirects[0],'/checkout/');else assert.equal(els['profile-form'].hidden,true);return;}
 assert.equal(els['profile-form'].hidden,false);assert.equal(els['profile-view'].hidden,true);assert.equal(els['cancel-edit'].hidden,true);assert.equal(els.name.value,name);
 els.name.value='Test Customer';els.whatsapp.value='9876543210';await els['profile-form'].event('submit');assert.equal(updates[0].whatsapp,'+919876543210');if(returnCheckout)assert.equal(redirects[0],'/checkout/');else assert.equal(els['profile-view'].hidden,false);
}
(async()=>{await exercise('', '',true);await exercise('Google Name','',true);await exercise('Complete Name','+919876543210',true);await exercise('','',false);console.log('PASS mandatory OTP/Google profile completion, prefilled name, cancel blocked and checkout continuation.');})().catch(e=>{console.error(e);process.exit(1)});
