import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matches, discover } from '../src/discovery.js';

const people = [{id:'one', name:'María Sol', discipline:'Ilustración', email:'privado@example.test'}, {id:'two', name:'Luz'}];
const works = [
  {title:'Río',artistId:'one',price:4500,type:'fisica',medium:'Óleo'},
  {title:'Río II',artistId:'two',price:3200,type:'digital',medium:'Archivo'},
  {title:'Mar',artistId:'one',price:2200,type:'digital',medium:'Archivo'},
];
test('combina apellido, técnica y título sin acentos ni orden obligatorio',()=>{
  assert.deepEqual(discover(works,people,{query:' oleo  RIO maria '}), [works[0]]);
  assert.deepEqual(discover(works,people,{query:'ilustracion',type:'digital'}),[works[2]]);
});
test('los filtros y el precio no reordenan el catálogo original',()=>{
  assert.deepEqual(discover(works,people,{sort:'asc',type:'digital'}).map(w=>w.title),['Mar','Río II']);
  assert.equal(works[0].title,'Río');
  assert.deepEqual(discover(works,people,{query:'óleo',type:'digital'}),[]);
});
test('los correos quedan fuera de la búsqueda pública',()=>{
  assert.deepEqual(discover(works,people,{query:'privado'}),[]);
  assert.equal(matches('privado',people[0].email),true);
});
