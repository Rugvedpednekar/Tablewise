import { test, expect } from 'bun:test';
import { validateBridgePayload } from '../src/bridge-contract';
const settings={name:'Test restaurant',address:'Owner confirmed address',phone:'02229270046',active:true,preparation_minutes:25,schedule_days:7,slot_capacity:8,delivery_paise:4000,gst_basis_points:500,grace_hours:24,hours:Array.from({length:7},(_,weekday)=>({weekday,opens:'08:00',closes:'24:00',closed:false})),zones:[{pin_code:'400063',radius_km:2,latitude:19.166096,longitude:72.852022}]};
test('The confirmed Goregaon contact retains both restaurant phone numbers',()=>{
 const phone='+91 22 2927 0046 / +91 22 2927 0045';
 const result=validateBridgePayload('catalog',{pos_id:'r1',version:1,active:true,settings:{...settings,phone},items:[]});
 expect((result.settings as any).phone).toBe(phone);
});
test('Order requests retain only the permanent branch ID, never payroll or internal bills', () => {
  expect(validateBridgePayload('orders', { pos_id: 'real-branch-123', payroll: [{ salary: 123 }], bills: ['private'] })).toEqual({ pos_id: 'real-branch-123' });
});
test('Unknown integration actions cannot access full POS state', () => {
  expect(() => validateBridgePayload('state', { pos_id: 'real-branch-123' })).toThrow();
});
test('Saved catalog preserves stable IDs and integer paise without forwarding private fields', () => {
  expect(validateBridgePayload('catalog', { pos_id: 'real-branch-123', version: 8, active: true, settings, employees: ['private'], items: [{ id: 'item-42', name: 'Dosa', category: 'South Indian', price: 9500, active: true, payroll: 'private' }] })).toEqual({ pos_id: 'real-branch-123', version: 8, active: true, settings, items: [{ id: 'item-42', name: 'Dosa', category: 'South Indian', price: 9500, active: true }] });
});
test('Duplicate permanent menu IDs are rejected', () => {
  const item = { id: 'item-42', name: 'Dosa', category: 'South Indian', price: 9500, active: true };
  expect(() => validateBridgePayload('catalog', { pos_id: 'real-branch-123', version: 8, active: true, settings, items: [item, item] })).toThrow();
});
test('Paid status cannot be set through the website integration', () => {
  expect(() => validateBridgePayload('status', { pos_id: 'real-branch-123', id: '12345678-abcd-abcd-abcd-123456789abc', status: 'paid', prep: 25 })).toThrow();
});
test('Valid preparation status carries only its whitelisted order fields', () => {
  expect(validateBridgePayload('status', { pos_id: 'real-branch-123', id: '12345678-abcd-abcd-abcd-123456789abc', status: 'preparing', prep: 25, token: 'private' })).toEqual({ pos_id: 'real-branch-123', id: '12345678-abcd-abcd-abcd-123456789abc', status: 'preparing', prep: 25 });
});
