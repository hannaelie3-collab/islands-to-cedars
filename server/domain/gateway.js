import {fail} from './commerce.js';
import {cents,depositFor} from './payments.js';

// A payment attempt reserves the same balance as a pending manual submission.
export function gatewayAmount(record, summary, choice) {
  if (!summary || record.data.status === 'Cancelled' || summary.pendingCents || !summary.outstandingCents) fail('Payment unavailable or already pending',409);
  if (record.kind === 'orders' && record.data.status !== 'Delivered') fail('Online collection is available after delivery',409);
  if (record.kind === 'bookings' && record.data.quote?.status !== 'Accepted') fail('Accept a quotation first',409);
  const initial = record.kind === 'bookings' && record.data.status === 'Awaiting deposit' && summary.netCents === 0;
  if (choice !== 'due' && !(choice === 'full' && initial)) fail('Invalid payment choice');
  const amount = choice === 'full' ? summary.totalCents : summary.availableCents;
  if (!amount || amount > summary.outstandingCents || (initial && choice === 'due' && amount !== depositFor(summary.totalCents))) fail('No payable balance',409);
  return cents(amount,{zero:false});
}
export function gatewayTransition(current, outcome) {
  if (!['settled','decline','pending','review'].includes(outcome)) fail('Unknown gateway outcome');
  if (current === 'Verified' || current === 'Rejected') {
    if (current === 'Rejected' && outcome === 'settled') return 'conflict';
    return 'unchanged';
  }
  if (current !== 'Pending') fail('Invalid gateway state',409);
  return ({settled:'verify',decline:'reject',pending:'unchanged',review:'review'})[outcome];
}
export function gatewayMatches(payment,event) {
  if (payment.id !== event.orderId || payment.data.amountCents !== event.amountCents || event.currency !== 'USD' || payment.data.gateway?.description !== event.description) fail('Gateway payment does not match request',409);
}
export function gatewayRefundAmount(payment,refunds,requested) {
  const amount=cents(requested,{zero:false});
  const already=refunds.filter(r=>r.data.status==='Refunded'&&r.data.originalPaymentId===payment.id).reduce((n,r)=>n+r.data.amountCents,0);
  if(payment.data.status!=='Verified'||!payment.data.gateway||amount>payment.data.amountCents-already)fail('Refund exceeds original payment',409);
  return amount;
}
