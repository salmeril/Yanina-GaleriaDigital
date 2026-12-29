import {test} from 'node:test';
import assert from 'node:assert/strict';
import {labOrigin,labServer} from '../lab-isolation.mjs';

const current = 'https://abcdefghijklmnopqrst.supabase.co';
const sandbox = 'https://tsrqponmlkjihgfedcba.supabase.co';
const standard = {SUPABASE_URL:current,SUPABASE_SERVICE_ROLE_KEY:'normal',MP_MODE:'production',MP_CLIENT_SECRET:'normal'};
test('el laboratorio ignora credenciales heredadas',()=>{
  assert.equal(labOrigin(undefined,current),'');
  assert.deepEqual(labServer(standard),{});
});
test('no se permite reutilizar la base habitual o apuntar a otro dominio',()=>{
  assert.throws(()=>labOrigin(current+'/',current));
  assert.throws(()=>labOrigin(current+'.example.com'));
  assert.equal(labOrigin(sandbox,current),sandbox);
});
test('las funciones solo reciben las credenciales del laboratorio y no admiten modo real',()=>{
  const config = {...standard,LAB_SITE_URL:'https://lab.example',LAB_SUPABASE_URL:sandbox, LAB_SUPABASE_SERVICE_ROLE_KEY:'lab'};
  const lab=labServer(config);
  assert.equal(lab.MP_MODE,'sandbox');
  assert.equal(lab.MP_CLIENT_SECRET,undefined);
  assert.equal(lab.SUPABASE_SERVICE_ROLE_KEY,'lab');
  assert.deepEqual(labServer({...config,LAB_MP_MODE:'production'}),{});
  assert.deepEqual(labServer({...config,VITE_LAB_SUPABASE_URL:current}),{});
  assert.deepEqual(labServer({...config,LAB_SITE_URL:'https://monumental-frangollo-5a2461.netlify.app'}),{});
});
