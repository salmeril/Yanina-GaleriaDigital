import test from 'node:test';
import assert from 'node:assert/strict';
import { expectedItems,actionsFor,orderError } from '../src/orders.js';
import { groupCart } from '../src/collections.js';

test('la revisión compara versiones y centavos con el servidor, independientemente del orden del carrito',()=>{
  const works=[
    {id:'b',artistId:'v',price:33.21,version:4},
    {id:'a',artistId:'w',price:10.01,version:1},
    {id:'c',artistId:'v',price:199.99,version:2}
  ];
  const payload=ids=>expectedItems(groupCart(ids,works,'persona').groups);
  const expected=payload(['b','a','c']);
  assert.deepEqual(expected,payload(['c','b','a']));
  assert.deepEqual(expected[0],{id:'a',version:1,cents:1001});
  works[0].version=5;
  assert.notDeepEqual(payload(['a','b','c']),expected);
});
test('los controles diferencian aceptación, recepción y estados finales',()=>{
  const actions=(view,status)=>actionsFor(view,status).map(([id])=>id);
  assert.deepEqual(actions('ventas','pendiente'),['preparando','cancelado']);
  assert.deepEqual(actions('compras','pendiente'),['cancelado']);
  assert.deepEqual(actions('ventas','entregado'),[]);
  assert.deepEqual(actions('compras','entregado'),['completado']);
  assert.deepEqual(actions('admin','entregado'),['cancelado']);
  for(const role of ['compras','ventas','admin']) for(const end of ['cancelado','completado'])
    assert.deepEqual(actions(role,end),[]);
});
test('una respuesta perdida no indica que se puede repetir el pedido sin revisar',()=>{
  assert.match(orderError(new Error('timeout'),'checkout'),/Revisá los pedidos/);
  assert.match(orderError({code:'PT409'},'checkout'),/precios/);
  assert.match(orderError({code:'PGRST202'},'read'),/todavía no/);
});
