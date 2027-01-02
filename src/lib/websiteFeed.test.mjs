import {test,expect} from 'bun:test';
import {normalizeFeed,waitingTotal,websiteLink,visibleBookings,visibleEnquiries,visibleRefunds,randLabel,dayLabel,momentLabel,normalizeBooking,WEBSITE_ADMIN_URL} from './websiteFeed.ts';

const booking=(over={})=>({id:'b1',reference:'TLDV-Q-000123',status:'date_requested',reasons:[{code:'date_to_confirm',label:'New request'}],contactName:'Thandi Example',contactEmail:'thandi@example.com',contactPhone:'0820000000',companyName:null,testType:'standard',numberOfTests:2,location:'office',preferredDates:['2027-01-06'],alternativeDates:[],appointmentStart:null,proofOfPayment:'none',totalCents:199500,submittedAt:'2027-01-02T08:00:00Z',adminUrl:'https://www.tldv.co.za/admin/bookings/b1/',...over});
const feed=(over={})=>normalizeFeed({generatedAt:'2027-01-02T09:00:00Z',total:99,counts:{bookings:2,datesToConfirm:2,proofsToCheck:1,travelToConfirm:0,readyToConfirm:0,enquiries:1,refunds:1},adminUrl:'https://www.tldv.co.za/admin/',
 bookings:[booking(),booking({id:'b2',reference:'TLDV-Q-000124',contactName:'Sipho Dube',contactEmail:'sipho@example.com',companyName:'Acme Freight',reasons:[{code:'date_to_confirm',label:'New request'},{code:'proof_to_check',label:'Proof'}]})],
 enquiries:[{id:'e1',kind:'six_plus_tests',contactName:'Lerato M',contactEmail:'l@example.com',contactPhone:null,companyName:'Acme Freight',receivedAt:'2027-01-01T10:00:00Z',adminUrl:'https://www.tldv.co.za/admin/enquiries/'}],
 refunds:[{id:'r1',bookingId:'b2',submittedAt:'2027-01-01T10:00:00Z',adminUrl:'https://www.tldv.co.za/admin/refunds/'}],...over});

test('the badge counts each waiting booking once plus enquiries and refunds',()=>{
 const f=feed();
 // Two bookings (one with two reasons) + one enquiry + one refund; the website's own total is not trusted.
 expect(f.total).toBe(4);expect(waitingTotal(f.counts)).toBe(4);
});
test('a missing or broken answer counts as nothing waiting',()=>{
 for(const bad of [null,undefined,'x',{counts:{bookings:-3,enquiries:'7',refunds:NaN}}]){const f=normalizeFeed(bad);expect(f.total).toBe(0);expect(f.bookings).toEqual([]);}
});
test('links only ever open the website itself',()=>{
 expect(websiteLink('https://www.tldv.co.za/admin/bookings/b1/')).toBe('https://www.tldv.co.za/admin/bookings/b1/');
 for(const bad of ['https://evil.example/admin/','javascript:alert(1)','https://www.tldv.co.za.evil.example/admin/','http://www.tldv.co.za/admin/','',null])expect(websiteLink(bad)).toBe(WEBSITE_ADMIN_URL);
 expect(normalizeBooking(booking({adminUrl:'https://evil.example/x'})).adminUrl).toBe(WEBSITE_ADMIN_URL);
});
test('narrowing to one reason shows only bookings waiting for it',()=>{
 const f=feed();
 expect(visibleBookings(f,'all','').map(b=>b.id)).toEqual(['b1','b2']);
 expect(visibleBookings(f,'proof_to_check','').map(b=>b.id)).toEqual(['b2']);
 expect(visibleBookings(f,'enquiries','')).toEqual([]);
 expect(visibleEnquiries(f,'proof_to_check','')).toEqual([]);
 expect(visibleEnquiries(f,'enquiries','').length).toBe(1);
 expect(visibleRefunds(f,'all','').length).toBe(1);
 expect(visibleRefunds(f,'enquiries','')).toEqual([]);
});
test('search matches reference, name, company, email and phone',()=>{
 const f=feed();
 expect(visibleBookings(f,'all','000124').map(b=>b.id)).toEqual(['b2']);
 expect(visibleBookings(f,'all','  acme ').map(b=>b.id)).toEqual(['b2']);
 expect(visibleBookings(f,'all','THANDI@').map(b=>b.id)).toEqual(['b1']);
 expect(visibleBookings(f,'all','nobody')).toEqual([]);
 expect(visibleEnquiries(f,'all','acme').length).toBe(1);
 // A refund is found by its booking's reference.
 expect(visibleRefunds(f,'all','000124').length).toBe(1);
 expect(visibleRefunds(f,'all','000123')).toEqual([]);
});
test('sent emails are unknown until the website shares them, and empty when none were sent',()=>{
 expect(normalizeBooking(booking()).emails).toBeNull();
 expect(normalizeBooking(booking({emails:[]})).emails).toEqual([]);
 const [mail]=normalizeBooking(booking({emails:[{id:'m1',template:'date-confirmed',subject:'Your date',to:'thandi@example.com',status:'sent',sentAt:'2027-01-02T08:05:00Z'}]})).emails;
 expect(mail).toEqual({id:'m1',label:'Date confirmed',subject:'Your date',to:'thandi@example.com',status:'sent',sentAt:'2027-01-02T08:05:00Z',scheduledFor:null,body:null});
});
test('amounts show rand with cents, or that travel is still to be confirmed',()=>{
 expect(randLabel(199500)).toBe('R 1 995.00');expect(randLabel(99500)).toBe('R 995.00');expect(randLabel(123456789)).toBe('R 1 234 567.89');expect(randLabel(null)).toBe('To be confirmed');
});
test('dates read in South African time and calendar days never shift',()=>{
 expect(dayLabel('2027-01-06')).toContain('6 Jan 2027');
 // 22:30 UTC on 5 Jan is 00:30 on 6 Jan in South Africa.
 expect(momentLabel('2027-01-05T22:30:00Z')).toContain('6 Jan 2027');expect(momentLabel('2027-01-05T22:30:00Z')).toContain('00:30');
 expect(momentLabel(null)).toBe('');expect(momentLabel('nonsense')).toBe('');
});
