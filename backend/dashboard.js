import {getCustomer} from './auth.js';
import {checkoutMode} from './checkout.js';
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer'}});
const PAGE=20;
export async function handleDashboard(request,env){
 const url=new URL(request.url);
 if(request.method!=='GET')return reply({error:'Method not allowed.'},405);
 if(!env.APP_ORIGIN||url.origin!==env.APP_ORIGIN)return reply({error:'Dashboard is not available on this address.'},503);
 // Only the session owner can query orders. No customer ID is accepted from the client.
 try{
  const customer=await getCustomer(env,request);if(!customer)return reply({error:'Please sign in.'},401);
  const raw=url.searchParams.get('offset')??'0';
  if(!/^\d{1,5}$/.test(raw)||Number(raw)>10000)return reply({error:'Invalid page.'},400);
  const offset=Number(raw);
  const summary=await env.DB.prepare(`
   SELECT COUNT(*) AS order_count,
    COALESCE(SUM(CASE WHEN o.status='paid' THEN 1 ELSE 0 END),0) AS paid_orders,
    COALESCE(SUM(CASE WHEN o.status='pending' THEN 1 ELSE 0 END),0) AS pending_orders,
    (SELECT COUNT(*) FROM order_items i JOIN orders po ON po.id=i.order_id JOIN checkout_requests pc ON pc.order_id=po.id WHERE po.customer_id=? AND po.status='paid' AND pc.mode IN ('test','live')) AS invitation_count
   FROM orders o JOIN checkout_requests c ON c.order_id=o.id WHERE o.customer_id=? AND c.mode IN ('test','live')
  `).bind(customer.id,customer.id).first();
  const page=await env.DB.prepare(`
   SELECT o.id,o.total_paise,o.currency,o.status,o.created_at,o.paid_at,c.mode,
     (SELECT p.provider_payment_id FROM payments p WHERE p.order_id=o.id AND p.status IN ('captured','partially_refunded','refunded') ORDER BY p.created_at DESC,p.id DESC LIMIT 1) AS payment_reference,
     (SELECT p.status FROM payments p WHERE p.order_id=o.id ORDER BY CASE p.status WHEN 'refunded' THEN 0 WHEN 'partially_refunded' THEN 1 WHEN 'captured' THEN 2 WHEN 'authorized' THEN 3 ELSE 4 END,p.created_at DESC,p.id DESC LIMIT 1) AS payment_status
   FROM orders o JOIN checkout_requests c ON c.order_id=o.id
   WHERE o.customer_id=? AND c.mode IN ('test','live') ORDER BY o.created_at DESC,o.id DESC LIMIT ? OFFSET ?
  `).bind(customer.id,PAGE+1,offset).all();
  const rows=page.results??[],orders=rows.slice(0,PAGE).map(o=>({...o,items:[]}));
  if(orders.length){
   const placeholders=orders.map(()=>'?').join(',');
   const {results}=await env.DB.prepare(`
    SELECT i.id,i.order_id,i.template_id,i.template_version,i.title_snapshot AS title,i.unit_price_paise,
      h.base_days,h.extra_days,h.addon_id,h.addon_price_paise,t.category,t.thumbnail_path,t.status AS template_status,
      CASE WHEN o.status='paid' THEN v.status ELSE NULL END AS invitation_status,
      CASE WHEN o.status='paid' THEN v.published_at ELSE NULL END AS published_at,
      CASE WHEN o.status='paid' THEN v.expires_at ELSE NULL END AS expires_at,
      CASE WHEN o.status='paid' AND v.status='published' AND datetime(v.expires_at)>CURRENT_TIMESTAMP THEN '/invites/'||c.mode||'/'||v.slug||'/' ELSE NULL END AS invitation_link
    FROM order_items i JOIN orders o ON o.id=i.order_id
    JOIN checkout_requests c ON c.order_id=o.id
    LEFT JOIN order_item_hosting h ON h.order_item_id=i.id
    LEFT JOIN templates t ON t.id=i.template_id
    LEFT JOIN invitations v ON v.order_item_id=i.id
    WHERE o.customer_id=? AND c.mode IN ('test','live') AND i.order_id IN (`+placeholders+`) ORDER BY i.title_snapshot,i.id
   `).bind(customer.id,...orders.map(o=>o.id)).all();
   const byId=new Map(orders.map(o=>[o.id,o]));
   for(const i of results??[])byId.get(i.order_id)?.items.push(i);
  }
  return reply({customer:{name:customer.display_name||'',email:customer.email},summary,orders,next_offset:rows.length>PAGE?offset+PAGE:null,test_mode:checkoutMode(env)==='test'});
 }catch{return reply({error:'Your account could not be loaded. Please try again.'},503);}
}

