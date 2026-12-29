import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanLists, editLists, groupCart, storageKey } from '../src/collections.js';

test('carrito separa por artista, deduplica y suma en centavos',()=>{
  const works = [['a','uno',100.10],['b','dos',30],['c','uno',0.20]].map(([id,artistId,price])=>({id,artistId,price,status:'publicada'}));
  const {groups,cents}=groupCart(['a','b','a','c'],works,'comprador');
  assert.deepEqual(groups.map(g=>g.cents),[10030,3000]);
  assert.equal(cents,13030);
});
test('recalcula según catálogo actual y excluye obras propias, no publicadas o retiradas',()=>{
  const works=['reservada','vendida','exposicion','disponible'].map((availability,i)=>({id:'w'+i,availability,artistId:'otra',price:100}));
  works.push({id:'propia',artistId:'yo',price:320},{id:'privada',artistId:'otra',price:100,status:'borrador'});
  const order=groupCart(['w0','w1','w2','w3','propia','privada','eliminada'],works,'yo');
  assert.equal(order.cents,10000);
  assert.deepEqual(order.unavailable,['w0','w1','w2','propia','privada','eliminada']);
});
test('las listas de dos cuentas y un visitante tienen claves independientes',()=>{
  assert.equal(new Set([storageKey(null),storageKey('a'),storageKey('b')]).size,3);
  const id='44444444-4444-4444-8444-444444444444';
  assert.deepEqual(cleanLists({cart:[id,id,{},1,'demo'],favorites:null,following:5},true),{cart:[id],favorites:[],following:[]});
});
test('quitar de favoritos no quita del carrito ni modifica las otras listas',()=>{
  const original=cleanLists({favorites:['a','b'],cart:['a'],following:['p']});
  const next=editLists(original,{kind:'favorites',id:'a',keep:false});
  assert.deepEqual(next,{favorites:['b'],cart:['a'],following:['p']});
  assert.deepEqual(original.favorites,['a','b']);
});
