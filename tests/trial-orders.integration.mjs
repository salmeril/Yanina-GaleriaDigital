// Opcional: npm install --no-save --package-lock=false @electric-sql/pglite@0.6.4
// node tests/trial-orders.integration.mjs · PostgreSQL en memoria; nunca accede a Supabase.
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const root = new URL('../', import.meta.url);
const db = new PGlite();
await db.exec(`
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema storage;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,owner uuid);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name,'/') $$;
grant usage on schema public,auth,storage to anon,authenticated,service_role;
grant select,insert,update,delete on storage.objects to anon,authenticated,service_role;
`);
const schema=await fs.readFile(new URL('supabase/schema.sql',root),'utf8');
await db.exec(schema);
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',admin='33333333-3333-4333-8333-333333333333';
for(const [id,name] of [[a,'Artista A'],[b,'Artista B'],[admin,'Admin']]) await db.query(`insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3)`,[id,name+'@example.test',JSON.stringify({name})]);
await db.query('insert into public.gallery_admins(user_id) values($1)',[admin]);
await db.query("update public.gallery_memberships set status='habilitada' where artist_id=$1",[a]);
async function role(who,id,sql,params=[]){
  await db.exec(`set role ${who}`); await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id||'']);
  try{return await db.query(sql,params);}finally{await db.exec('reset role');}
}
let count=0;
async function check(label,fn){await fn();count++;console.log('PASS',label);}

const sql=await fs.readFile(new URL('supabase/actualizar-v0.8.sql',root),'utf8');
await db.exec(sql); await db.exec(sql);
console.log('PASS migración repetida');
const work='44444444-4444-4444-8444-444444444444';
await db.query("update gallery_profiles set is_public=true where id=$1",[a]);
await db.query("insert into storage.objects(bucket_id,name) values('gallery-previews',$1)",[a+'/cover.webp']);
await db.query("insert into gallery_works (id,artist_id,type,title,medium,details,price,cover_path,alt,status) values ($1,$2,'fisica','Paisaje','Acrílico','Paisaje de campo',1200,$3,'Campo','publicada')",[work,a,a+'/cover.webp']);
const save=async(user,changes=[],owner=user,restore=false)=>(await role('authenticated',user,'select gallery_collection($1,$2,$3) as state',[owner,JSON.stringify(changes),restore])).rows[0].state;
const all=[{kind:'cart',id:work,keep:true},{kind:'favorites',id:work,keep:true},{kind:'following',id:a,keep:true}];
const migration=await fs.readFile(new URL('supabase/actualizar-v0.9.sql',root),'utf8');
await db.exec(migration);await db.exec(migration);
const c='55555555-5555-4555-8555-555555555555',art2='66666666-6666-4666-8666-666666666666';
const batch='77777777-7777-4777-8777-777777777777', batch2='88888888-8888-4888-8888-888888888888';
await db.query("insert into auth.users(id,email,raw_user_meta_data) values($1,'otra@example.test',$2)",[c,JSON.stringify({name:'Artista C'})]);
await db.query("update public.gallery_memberships set status='habilitada' where artist_id=$1",[c]);
await db.query("update gallery_profiles set is_public=true where id=$1",[c]);
await db.query("insert into storage.objects(bucket_id,name) values('gallery-previews',$1)",[c+'/cover.webp']);
await db.query("insert into gallery_works (id,artist_id,type,title,medium,details,price,cover_path,alt,status) values ($1,$2,'digital','Montaña','Foto','Foto de montaña',100.25,$3,'Bosque','publicada')",[art2,c,c+'/cover.webp']);
const call=async(id,expr,params)=>(await role('authenticated',id,'select '+expr+' as result',params)).rows[0].result;
const expected=[{id:work,version:1,cents:120000},{id:art2,version:1,cents:10025}];
const buy=(list=expected,key=batch,who=b)=>call(who,"gallery_trial_checkout($1,$2,$3)",[b,key,JSON.stringify(list)]);
const list=(id,view='compras',filter='todos')=>call(id,"gallery_trial_inbox($1,$2,$3)",[id,view,filter]);
const move=(id,order,view,from,to)=>call(id,"gallery_trial_move($1,$2,$3,$4,$5)",[id,order,view,from,to]);
const fails=async(promise,code='42501')=>assert.rejects(promise,e=>e.code===code);
await save(b,[...all,{kind:'cart',id:art2,keep:true}]);
await check('aislamiento de cuentas y solo RPC',async()=>{
 await fails(buy(expected,batch,a));await fails(list(a,'admin'));
 await fails(role('anon',null,"select gallery_trial_inbox($1,'compras')",[b]));
 await fails(role('authenticated',admin,"select * from gallery_trial_orders"));
});
await check('si cambia el precio o falta una obra no se procesa parte del pedido',async()=>{
 await fails(buy([{...expected[0],cents:1},expected[1]]),'PT409');
 await fails(buy(expected.slice(1)),'PT409');
 await db.query("update gallery_profiles set is_public=false where id=$1",[c]);
 await fails(buy(),'PT409'); assert.equal((await list(b)).total,0);
 await db.query("update gallery_profiles set is_public=true where id=$1",[c]);
 assert.equal((await save(b)).cart.length,2);
});
await check('dos artistas, centavos exactos, sólo consume el carrito y una vez',async()=>{
 assert.equal(await buy(),2);assert.equal(await buy(),2);
 const orders=await list(b);assert.equal(orders.total,2);assert.equal(orders.orders.reduce((s,o)=>s+o.cents,0),130025);
 const state=await save(b);assert.ok(!state.cart);assert.equal(state.following.length,1);assert.equal(state.favorites.length,1);
 assert.equal((await list(a,'ventas')).total,1);assert.equal((await list(c,'ventas')).total,1);
 assert.equal((await list(admin,'admin')).total,2);assert.equal((await list(admin)).total,0);
 assert.ok(!JSON.stringify(orders).includes('@'));assert.ok(!JSON.stringify(orders).includes(b));
 await save(b,[all[0]]);await buy();assert.equal((await save(b)).cart.length,1);
});
const order=(await list(a,'ventas')).orders[0].id;
const other=(await list(c,'ventas')).orders[0].id;
await check('el comprador no prepara, el vendedor no confirma ni toca otras ventas',async()=>{
 await fails(move(b,order,'ventas','pendiente','preparando'));
 await fails(move(c,order,'ventas','pendiente','cancelado'));
 await fails(move(a,order,'ventas','pendiente','entregado'));
 await move(a,order,'ventas','pendiente','preparando');
 await fails(move(b,order,'compras','pendiente','cancelado'),'PT409');
 await move(a,order,'ventas','preparando','entregado');
 await fails(move(a,order,'ventas','entregado','completado'));
 await move(b,order,'compras','entregado','completado');
 await fails(move(admin,order,'admin','completado','cancelado'));
 const inbox=await list(a,'ventas','completado');assert.equal(inbox.amount,120000);assert.equal(inbox.orders[0].history.length,4);
});
await check('cancelaciones, estadísticas y catálogo sin reservas',async()=>{
 await move(admin,other,'admin','pendiente','cancelado');
 assert.equal((await list(b,'compras','activos')).matches,0);
 assert.equal((await list(b,'compras','cancelado')).matches,1);
 await buy(expected.slice(0,1),batch2);
 const pending=(await list(b,'compras','activos')).orders[0];await move(b,pending.id,'compras','pendiente','cancelado');
 assert.equal((await db.query("select count(*) as n from gallery_works where availability='disponible' and status='publicada'")).rows[0].n,2);
 await db.exec(migration);assert.equal((await list(b)).total,3);
});
await db.close();
