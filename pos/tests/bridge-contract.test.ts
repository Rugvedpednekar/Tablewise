import { test, expect } from 'bun:test';
import { validateBridgePayload } from '../src/bridge-contract';
test('Order requests retain only the permanent branch ID, never payroll or internal bills', () => {
  expect(validateBridgePayload('orders', { pos_id: 'real-branch-123', payroll: [{ salary: 123 }], bills: ['private'] })).toEqual({ pos_id: 'real-branch-123' });
});
test('Unknown integration actions cannot access full POS state', () => {
  expect(() => validateBridgePayload('state', { pos_id: 'real-branch-123' })).toThrow();
});
test('Saved catalog preserves stable IDs and integer paise without forwarding private fields', () => {
  expect(validateBridgePayload('catalog', { pos_id: 'real-branch-123', version: 8, active: true, employees: ['private'], items: [{ id: 'item-42', name: 'Dosa', category: 'South Indian', price: 9500, active: true, payroll: 'private' }] })).toEqual({ pos_id: 'real-branch-123', version: 8, active: true, items: [{ id: 'item-42', name: 'Dosa', category: 'South Indian', price: 9500, active: true }] });
});
test('Duplicate permanent menu IDs are rejected', () => {
  const item = { id: 'item-42', name: 'Dosa', category: 'South Indian', price: 9500, active: true };
  expect(() => validateBridgePayload('catalog', { pos_id: 'real-branch-123', version: 8, active: true, items: [item, item] })).toThrow();
});
test('Paid status cannot be set through the website integration', () => {
  expect(() => validateBridgePayload('status', { pos_id: 'real-branch-123', id: '12345678-abcd-abcd-abcd-123456789abc', status: 'paid', prep: 25 })).toThrow();
});
test('Valid preparation status carries only its whitelisted order fields', () => {
  expect(validateBridgePayload('status', { pos_id: 'real-branch-123', id: '12345678-abcd-abcd-abcd-123456789abc', status: 'preparing', prep: 25, token: 'private' })).toEqual({ pos_id: 'real-branch-123', id: '12345678-abcd-abcd-abcd-123456789abc', status: 'preparing', prep: 25 });
});
