import { createHmac } from "node:crypto"; const B="http://127.0.0.1:3418", F="http://127.0.0.1:4599";
const b64=o=>Buffer.from(typeof o==="string"?o:JSON.stringify(o)).toString("base64url");
export const mint=(shop,over={},secret="testsecret",head={alg:"HS256",typ:"JWT"})=>{const n=Math.floor(Date.now()/1000);const p=`${b64(head)}.${b64({iss:`https://${shop}/admin`,dest:`https://${shop}`,aud:"testclient",sub:"1",exp:n+60,nbf:n-1,iat:n-1,...over})}`;return `${p}.${createHmac("sha256",secret).update(p).digest("base64url")}`};
const j=r=>r.json(); const db=()=>fetch(F+"/_db").then(j); const cfg=c=>fetch(F+"/_cfg",{method:"POST",body:JSON.stringify(c)}); const log=()=>fetch(F+"/_log").then(j);
const add=(t,row)=>fetch(F+"/_add",{method:"POST",body:JSON.stringify({t,row})}).then(j); const sql=(t,where,set)=>fetch(F+"/_sql",{method:"POST",body:JSON.stringify({t,where,set})});
const get=(tok,q="")=>fetch(B+"/api/shopify/app"+q,{headers:tok?{authorization:"Bearer "+tok}:{}});
const act=async(shop,action,body={})=>{const r=await fetch(B+"/api/shopify/app",{method:"POST",headers:{authorization:"Bearer "+mint(shop),"content-type":"application/json"},body:JSON.stringify({...body,action})});return{status:r.status,...await r.json()}};
const hook=(shop,topic,payload,h={},secret="testsecret")=>{const body=JSON.stringify(payload);return fetch(B+"/api/webhooks/shopify",{method:"POST",body,headers:{"x-shopify-topic":topic,"x-shopify-shop-domain":shop,"x-shopify-hmac-sha256":createHmac("sha256",secret).update(body).digest("base64"),...h}})};
let pass=0,fail=0; const ok=(n,c,x)=>{c?pass++:fail++;console.log(`${c?"ok  ":"FAIL"} ${n}${c?"":" -> "+JSON.stringify(x)}`)};
const A="desert-bean.myshopify.com", Z="other-shop.myshopify.com", now=Math.floor(Date.now()/1000);
// sign in
for(const [n,t] of Object.entries({missing:null,garbage:"a.b.c",wrongSecret:mint(A,{},"nope"),expired:mint(A,{exp:now-60}),early:mint(A,{nbf:now+120}),otherApp:mint(A,{aud:"x"}),issuerMismatch:mint(A,{iss:`https://${Z}/admin`}),evilDomain:mint("a.myshopify.com.evil.com"),algNone:mint(A,{},"testsecret",{alg:"none"}),padded:mint(A)+"="})){const r=await get(t);ok("refuses token: "+n,r.status===401&&r.headers.get("x-shopify-retry-invalid-session-request")==="1",r.status);}
// page
let r=await fetch(`${B}/shopify?shop=${A}`),h=await r.text();
ok("page allows only its store and Shopify admin",r.headers.get("content-security-policy")===`frame-ancestors https://${A} https://admin.shopify.com;`,r.headers.get("content-security-policy"));
ok("App Bridge is the first script",h.match(/<script[^>]*>/)[0].includes("app-bridge.js"));
r=await fetch(`${B}/shopify?shop=${encodeURIComponent('x.myshopify.com;"><script>')}`);ok("bad shop value ignored",r.headers.get("content-security-policy")==="frame-ancestors https://admin.shopify.com;"&&!(await r.text()).includes('"><script>"'));
for(const p of ["/","/pricing","/login","/privacy"]){r=await fetch(B+p);ok("framing blocked on "+p,(r.headers.get("content-security-policy")||"").includes("frame-ancestors 'self'"),r.headers.get("content-security-policy"));}
ok("unknown page 404",(await fetch(B+"/shopify/nope")).status===404);
// setup
let s=await(await get(mint(A))).json(); ok("new store is asked to set up, with its name",s.needsSetup&&s.shopName==="Desert Bean Coffee",s);
ok("acting before setup is refused",(await act(A,"saveReward",{label:"x",cost:1})).status===422);
ok("setup needs a reward",(await act(A,"setUp",{name:"Desert Bean",reward:"",cost:10})).status===422);
ok("setup needs a whole number",(await act(A,"setUp",{name:"Desert Bean",reward:"Free coffee",cost:1.5})).status===422);
const two=await Promise.all([act(A,"setUp",{name:"Desert Bean",reward:"Free coffee",cost:10}),act(A,"setUp",{name:"Desert Bean",reward:"Free coffee",cost:10})]);
let d=await db(); ok("double click makes one shop",two.every(x=>x.status===200)&&d.businesses.length===1&&d.pos_connections.length===1&&d.reward_tiers.length===1,{two,b:d.businesses.length});
ok("shop has no log in, tokens are encrypted",d.businesses[0].owner_user_id===null&&!d.pos_connections[0].access_token.includes("at_"));
let L=await log(); ok("asked for expiring tokens",L.filter(x=>x.kind==="token").every(x=>x.expiring==="1"&&x.grant.includes("token-exchange")));
ok("listens for orders, uninstall and plan changes",["ORDERS_PAID","APP_UNINSTALLED","APP_SUBSCRIPTIONS_UPDATE"].every(t=>L.some(x=>x.vars?.topic===t)));
// billing
s=await(await get(mint(A))).json(); ok("no plan: closed, with link to plans",!s.plan.live&&s.join===null&&s.plan.url==="https://admin.shopify.com/store/desert-bean/charges/repass-connect/pricing_plans",s.plan);
ok("no plan: can't add customers",(await act(A,"addCustomer",{firstName:"A",lastName:"B",email:"a@b.co",phone:"7025551234"})).status===422);
await cfg({sub:{trialEndsAt:new Date(Date.now()+864e5).toISOString(),cancelAtEndOfCycle:false}}); s=await(await get(mint(A),"?fresh=1")).json(); ok("trial opens the shop",s.plan.status==="trialing"&&s.plan.throughShopify&&s.join.url.endsWith("/join/desert-bean")&&s.join.qr.startsWith("data:image/png"),s.plan);
await cfg({partnerDown:true}); s=await(await get(mint(A),"?fresh=1")).json(); ok("Shopify outage closes nobody",s.plan.live&&!s.plan.checked,s.plan); await cfg({partnerDown:false});
await cfg({sub:{trialEndsAt:null,cancelAtEndOfCycle:true}}); s=await(await get(mint(A),"?fresh=1")).json(); ok("paid plan is active",s.plan.status==="active");
let n1=(await log()).filter(x=>x.kind==="partner").length; await get(mint(A)); ok("recent paid answer is reused",(await log()).filter(x=>x.kind==="partner").length===n1);
await cfg({sub:null}); r=await hook(A,"app_subscriptions/update",{}); d=await db(); ok("plan ending closes the shop",r.status===200&&d.businesses[0].subscription_status==="canceled",d.businesses[0].subscription_status);
await cfg({sub:{trialEndsAt:null}}); r=await fetch(B+"/api/cron/shopify-billing",{headers:{authorization:"Bearer cron"}}); d=await db(); ok("daily check reopens it",(await r.json()).ok&&d.businesses[0].subscription_status==="active"); ok("daily check needs its key",(await fetch(B+"/api/cron/shopify-billing")).status===401);
// customers
let c=await act(A,"addCustomer",{firstName:"Ana",lastName:"Lopez",email:"Ana@Example.com",phone:"(702) 555-1234"}); ok("adds a customer with a card and emails them",c.status===200&&c.emailed&&(await log()).some(x=>x.kind==="email"&&x.to==="ana@example.com"),c);
ok("same email twice is refused",(await act(A,"addCustomer",{firstName:"Ana",lastName:"L",email:"ana@example.com",phone:"7025551234"})).status===422);
await cfg({shopifyCustomers:[{firstName:"Bo",lastName:"Kim",defaultEmailAddress:{emailAddress:"bo@example.com"},defaultPhoneNumber:null},{firstName:"Ana",lastName:"L",defaultEmailAddress:{emailAddress:"ANA@example.com"},defaultPhoneNumber:null},{firstName:"No",lastName:"Mail",defaultEmailAddress:null,defaultPhoneNumber:null}]});
c=await act(A,"importCustomers"); ok("import adds only new people with an email",c.imported===1&&c.skipped===2,c); c=await act(A,"importCustomers"); ok("import again adds nobody",c.imported===0,c);
await sql("pos_connections",{external_merchant_id:A},{token_expires_at:new Date(0).toISOString()}); await cfg({refuseRefresh:true}); c=await act(A,"importCustomers"); ok("import recovers from a lapsed token",c.status===200,c); await cfg({refuseRefresh:false});
c=await act(A,"listCustomers",{search:"ana"}); const ana=c.customers[0]; ok("search finds by name",c.total===1&&ana.name==="Ana Lopez",c); ok("search text can't add conditions",(await act(A,"listCustomers",{search:'zz"%,id.not.is.null'})).total===0);
const caps=await add("customers",{business_id:(await db()).businesses[0].id,first_name:"Cy",email:"Cy@Example.COM",points_balance:3}); c=await act(A,"addCustomer",{firstName:"Cy",lastName:"Fox",email:"cy@example.com",phone:"7025559999"}); d=await db(); ok("signing up joins an imported record whatever the capitals",c.status===200&&d.customers.filter(x=>/^cy@/i.test(x.email)).length===1&&d.customers.find(x=>x.id===caps.id).points_balance===3&&!!d.customers.find(x=>x.id===caps.id).share_url,c);
// orders
const order=(id,x={})=>({id,source_name:"web",customer:{email:"ANA@example.com"},...x});
await hook(A,"orders/paid",order(1)); await hook(A,"orders/paid",order(1)); let p=async()=>(await db()).customers.find(x=>x.id===ana.id)?.points_balance; ok("online order earns once, even if sent twice",await p()===1,await p());
await hook(A,"orders/paid",order(2,{source_name:"pos",customer:{phone:"+17025551234"}})); ok("POS sale matched by phone",await p()===2,await p());
ok("bad signature refused",(await hook(A,"orders/paid",order(3),{},"wrong")).status===401&&await p()===2);
await act(A,"saveEarning",{pointsPerPurchase:4,onlineOrders:false}); await hook(A,"orders/paid",order(4)); ok("online orders off: none",await p()===2); await hook(A,"orders/paid",order(5,{source_name:"pos"})); ok("points per purchase used",await p()===6,await p());
// rewards
d=await db(); const tier=d.reward_tiers[0].id; ok("can't redeem without enough points",(await act(A,"redeem",{id:ana.id,rewardId:tier})).status===422); await act(A,"givePoints",{id:ana.id}); c=await act(A,"redeem",{id:ana.id,rewardId:tier}); ok("redeems and takes the points",c.points===0,c);
ok("edit reward",(await act(A,"saveReward",{id:tier,label:"Free latte",cost:8})).status===200); ok("add reward",(await act(A,"saveReward",{label:"Free bag",cost:25})).status===200);
ok("stamps refused over the limit",(await act(A,"saveCard",{name:"Desert Bean",style:"stamps",color:"#aa3300"})).status===422);
d=await db(); c=await act(A,"removeReward",{id:d.reward_tiers[1].id}); ok("stamps fine after removing it",(await act(A,"saveCard",{name:"Desert Bean",style:"stamps",color:"#aa3300"})).status===200);
const up=async(type,size=100)=>{const f=new FormData();f.set("action","saveCard");f.set("name","Desert Bean");f.set("color","#aa3300");f.set("style","number");f.set("logo",new File([new Uint8Array(size)],"l",{type}));return(await fetch(B+"/api/shopify/app",{method:"POST",headers:{authorization:"Bearer "+mint(A)},body:f})).status}; ok("logo upload",await up("image/png")===200); ok("SVG logo refused",await up("image/svg+xml")===422);
c=await act(A,"previewCard"); ok("preview card",c.status===200&&c.qr?.startsWith("data:image")&&(await fetch(c.url)).status===200,c);
// another store
await act(Z,"setUp",{name:"Desert Bean",reward:"Gift",cost:5}); d=await db(); const zb=d.businesses[1]; ok("same name gets its own address",zb.slug!=="desert-bean"&&zb.slug.startsWith("desert-bean-"),zb.slug);
await sql("businesses",{id:zb.id},{subscription_status:"active"});
ok("another store can't touch her",(await act(Z,"givePoints",{id:ana.id})).status===422&&(await act(Z,"redeem",{id:ana.id,rewardId:tier})).status===422&&(await act(Z,"removeCustomer",{id:ana.id})).status===200&&!(await db()).customers.find(x=>x.id===ana.id).removed_at&&(await act(Z,"listCustomers",{})).total===0);
await act(Z,"saveReward",{id:tier,label:"hacked",cost:1}); ok("another store can't edit rewards",(await db()).reward_tiers.find(t=>t.id===tier).label==="Free latte");
ok("odd action names refused",(await act(A,"constructor")).status===422&&(await act(A,"__proto__")).status===422);
// link
const web=await add("businesses",{owner_user_id:"u1",name:"Web Shop",slug:"web-shop",subscription_status:"active"}); const code=(id,exp=Date.now()+9e5,pre="shopify-link:")=>{const pl=b64(`${id}:${exp}`);return pl+"."+createHmac("sha256","statesecret").update(pre+pl).digest("base64url")};
const W="web-shop.myshopify.com"; ok("expired code refused",(await act(W,"linkExisting",{code:code(web.id,1)})).status===422); ok("OAuth state can't be used as a code",(await act(W,"linkExisting",{code:code(web.id,Date.now()+9e5,"")})).status===422); ok("good code joins",(await act(W,"linkExisting",{code:code(web.id)})).status===200&&(await db()).pos_connections.some(x=>x.business_id===web.id&&x.external_merchant_id===W));
ok("a second store can't join the same account",(await act("third.myshopify.com","linkExisting",{code:code(web.id)})).status===422);
await cfg({sub:null}); s=await(await get(mint(W),"?fresh=1")).json(); ok("shop already paying us stays open",s.plan.live&&!s.plan.throughShopify&&s.plan.url===null,s.plan);
await cfg({sub:{trialEndsAt:null}}); s=await(await get(mint(W),"?fresh=1")).json(); ok("warns when paying twice",s.plan.paidTwice,s.plan);
// privacy
await hook(A,"customers/data_request",{customer:{id:77,email:"ana@example.com"}}); const mail=(await log()).filter(x=>x.kind==="email").at(-1); ok("data request reaches our inbox without naming them",mail.to==="hello@proviewmedia.co"&&!JSON.stringify(mail).includes("ana@"),mail);
await hook(A,"customers/redact",{customer:{id:77,email:"ana@example.com"}}); d=await db(); ok("erases a shopper and only them",!d.customers.some(x=>x.id===ana.id)&&d.customers.some(x=>x.email==="bo@example.com"));
await new Promise(r=>setTimeout(r,300)); const seen=(await db()).access_log; ok("opening, removing and erasing customers is recorded",["customers.list","customers.search","customers.erase"].every(a=>seen.some(x=>x.action===a&&x.actor_id&&x.business_id)),seen.slice(0,3)); ok("the record holds no contact details",!/ana@|bo@|Lopez/.test(JSON.stringify(seen)));
// uninstall
await hook(A,"app/uninstalled",{},{"x-shopify-triggered-at":new Date(Date.now()-36e5).toISOString()}); d=await db(); ok("late uninstall notice ignored after coming back",d.pos_connections.find(x=>x.external_merchant_id===A).disconnected_at===null);
await hook(A,"shop/redact",{}); ok("erase notice ignored while installed",(await db()).businesses.some(b=>b.slug==="desert-bean"));
await hook(A,"app/uninstalled",{},{"x-shopify-triggered-at":new Date(Date.now()+1000).toISOString()}); d=await db(); ok("uninstall disconnects and ends the plan",d.pos_connections.find(x=>x.external_merchant_id===A).disconnected_at&&d.businesses[0].subscription_status==="canceled"&&!d.shopify_subscriptions.some(x=>x.shop===A));
s=await(await get(mint(A))).json(); ok("coming back finds everything as it was",!s.needsSetup&&s.rewards[0].label==="Free latte"&&s.plan.live,s);
await hook(A,"app/uninstalled",{},{"x-shopify-triggered-at":new Date(Date.now()+1000).toISOString()}); await hook(W,"app/uninstalled",{},{"x-shopify-triggered-at":new Date(Date.now()+1000).toISOString()}); r=await hook(A,"shop/redact",{}); await hook(W,"shop/redact",{}); d=await db();
ok("48 hours later a Shopify only shop is erased",r.status===200&&!d.businesses.some(b=>b.slug==="desert-bean")&&!d.customers.some(x=>x.email==="bo@example.com"),r.status); ok("a shop with its own log in is kept",d.businesses.some(b=>b.slug==="web-shop")&&!d.pos_connections.some(x=>x.external_merchant_id===W)); ok("other stores untouched",d.businesses.some(b=>b.id===zb.id));
s=await(await get(mint(A))).json(); ok("after erasing, it starts fresh",s.needsSetup===true);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
