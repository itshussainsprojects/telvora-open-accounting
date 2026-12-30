import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCSV,rowsFromMatrix,reconcile,cents,money,csv,totals} from '../../docs/engine.js';
const inv=(x={})=>({party:'Demo',invoice_id:'I1',currency:'AED',net:'100',vat:'5',vat_rate:'5',gross:'105',...x});
const pay=(x={})=>({party:'Demo',invoice_id:'I1',payment_id:'P1',currency:'AED',amount:'105',allocation_id:'',...x});
const bank=(x={})=>({party:'Demo',payment_id:'P1',currency:'AED',amount:'105',...x});
test('CSV quoting, BOM and multiline',()=>assert.deepEqual(parseCSV('\uFEFFa,b\r\n"x,y","one\n""two"""\r\n'),[['a','b'],['x,y','one\n"two"']]));
test('malformed CSV rejected',()=>assert.throws(()=>parseCSV('a,b\n"x')));
test('headers required',()=>assert.throws(()=>rowsFromMatrix([['party']], 'payments')));
test('integer cents and large amounts',()=>{assert.equal(money(cents('999999999999999.99')),'999999999999999.99');assert.throws(()=>cents('1.005'))});
test('one invoice multiple payments',()=>assert.equal(reconcile([inv()],[pay({amount:'50'}),pay({payment_id:'P2',amount:'55'})]).invoices[0].status,'PAID'));
test('one payment multiple allocated invoices',()=>{const r=reconcile([inv(),inv({invoice_id:'I2'})],[pay({allocation_id:'A1'}),pay({allocation_id:'A2',invoice_id:'I2'})],[bank({amount:'210'})]);assert.deepEqual(r.invoices.map(x=>x.status),['PAID','PAID']);assert.equal(r.bank[0].status,'MATCHED')});
test('duplicate payment group excluded',()=>{const r=reconcile([inv()],[pay(),pay()]);assert.equal(r.invoices[0].paid,'0.00');assert.equal(r.findings.length,2)});
test('duplicate allocation ID group excluded',()=>assert.equal(reconcile([inv()],[pay({allocation_id:'A'}),pay({allocation_id:'A'})]).invoices[0].paid,'0.00'));
test('duplicate invoices excluded',()=>assert.equal(reconcile([inv(),inv()],[pay()]).invoices.length,0));
test('currency isolation',()=>assert.equal(reconcile([inv()],[pay({currency:'USD'})]).invoices[0].status,'UNPAID'));
test('bank mismatch and unmatched references',()=>{const r=reconcile([inv()],[pay()],[bank({amount:'101'}),bank({payment_id:'P2'})]);assert.deepEqual(r.bank.map(x=>x.status),['AMOUNT_MISMATCH','UNMATCHED_BANK'])});
test('missing bank record flagged',()=>assert.equal(reconcile([inv()],[pay()],[]).bank[0].status,'MISSING_BANK'));
test('VAT rounding exact and mismatch',()=>{const r=reconcile([inv({net:'0.10',vat:'0.01',gross:'0.11'})],[]);assert.equal(r.findings.length,0);assert.equal(reconcile([inv({vat:'4'})],[]).findings[0].code,'VAT_MISMATCH')});
test('negative balance and totals',()=>{const r=reconcile([inv()],[pay({amount:'110'})]);assert.equal(totals(r.invoices,'AED').balance,'-5.00')});
test('CSV injection mitigated',()=>assert.match(csv([{party:'=1+2'}],['party']),/"'=1\+2"/));

test('import accepts reordered, normalized invoice headers',()=>{
  const rows=rowsFromMatrix(parseCSV(' GROSS , VAT , invoice_id , CURRENCY , NET , vat_rate , PARTY\r\n105,5,I1,AED,100,5,Demo'), 'invoices');
  assert.deepEqual(rows,[inv()]);
});
test('duplicate normalized column names rejected',()=>{
  assert.throws(()=>rowsFromMatrix([['party',' PARTY ','invoice_id','currency','net','vat_rate','vat','gross']], 'invoices'),/Duplicate column names/);
});
test('unexpected data beyond header rejected',()=>{
  assert.throws(()=>rowsFromMatrix([['payment_id','party','invoice_id','currency','amount'],['P1','Demo','I1','AED','105','extra']], 'payments'),/Unexpected extra column/);
});
test('imported CSV records reconcile with split allocations',()=>{
  const invoices=rowsFromMatrix(parseCSV('party,invoice_id,currency,net,vat_rate,vat,gross\nDemo,I1,AED,100,5,5,105\nDemo,I2,AED,50,5,2.50,52.50'), 'invoices');
  const payments=rowsFromMatrix(parseCSV('payment_id,party,invoice_id,currency,amount,allocation_id\nP1,Demo,I1,AED,105,A1\nP1,Demo,I2,AED,52.50,A2'), 'payments');
  const bankRows=rowsFromMatrix(parseCSV('payment_id,party,currency,amount\nP1,Demo,AED,157.50'), 'bank');
  const result=reconcile(invoices,payments,bankRows);
  assert.deepEqual(result.invoices.map(x=>x.status),['PAID','PAID']);
  assert.equal(result.bank[0].status,'MATCHED');
  assert.equal(result.findings.length,0);
});
