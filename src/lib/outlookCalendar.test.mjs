import { test, expect } from 'bun:test';
import { outlookOnDay, outlookLocal, isPortalDuplicate } from './outlookCalendar.ts';
const event = (over = {}) => ({id:'o1',subject:'Meeting',start:{dateTime:'2027-01-02T09:00:00',timeZone:'South Africa Standard Time'},end:{dateTime:'2027-01-02T10:00:00',timeZone:'South Africa Standard Time'},isAllDay:false,...over});
test('all events, including personal events, appear on their date', () => {
  expect(outlookOnDay(event({subject:'Personal appointment'}),'2027-01-02')).toBe(true);
  expect(outlookOnDay(event(),'2027-01-03')).toBe(false);
});
test('all-day and multi-day events use an exclusive end', () => {
  const e=event({isAllDay:true,start:{dateTime:'2027-01-02T00:00:00'},end:{dateTime:'2027-01-04T00:00:00'}});
  expect(outlookOnDay(e,'2027-01-02')).toBe(true);
  expect(outlookOnDay(e,'2027-01-03')).toBe(true);
  expect(outlookOnDay(e,'2027-01-04')).toBe(false);
});
test('UTC event times convert to South African time, not device time', () => {
  expect(outlookLocal('2027-01-01T23:30:00Z')).toBe('2027-01-02T01:30:00');
  expect(outlookLocal('2027-01-02T09:00:00.0000000')).toBe('2027-01-02T09:00:00');
});
test('only a matching sent invitation at the same time is hidden', () => {
  const b={reference:'BC-123',date:'2027-01-02',time:'09:00',sent:true};
  expect(isPortalDuplicate(event({iCalUId:'BC-123@tldv.co.za'}),[b])).toBe(true);
  expect(isPortalDuplicate(event({subject:'Booking BC-123'}),[b])).toBe(true);
  expect(isPortalDuplicate(event({subject:'Booking BC-1234'}),[b])).toBe(false);
  expect(isPortalDuplicate(event(),[b])).toBe(false);
  expect(isPortalDuplicate(event({iCalUId:'BC-123@tldv.co.za'}),[{...b,sent:false}])).toBe(false);
  expect(isPortalDuplicate(event({iCalUId:'BC-123@tldv.co.za'}),[{...b,time:'10:00'}])).toBe(false);
  expect(isPortalDuplicate(event(),[{...b,outlookEventId:'o1'}])).toBe(true);
});
import { categoryHex, examinerCategory, eventTags, primaryHex, weekDays, monthGrid, shiftDay, isDay } from './outlookCalendar.ts';
const cats = [
  {name:'Chris & Cathy',color:'preset4'},{name:'Ruan',color:'preset0'},{name:'William De La Rosa',color:'preset3'},
  {name:'Ingrid',color:'preset21'},{name:'Johan Vermaak',color:'preset22'},{name:'Shane van der Merwe',color:'preset9'},{name:'Jaques',color:'preset7'},
];
test('an Outlook event takes the colour of its Outlook category', () => {
  expect(categoryHex('Ruan', cats)).toBe('#E74856');
  expect(categoryHex('jaques', cats)).toBe('#00BCF2');
  // A category no longer in the Outlook list has no colour.
  expect(categoryHex('Alwyn De Jager', cats)).toBe(null);
  expect(primaryHex(eventTags({outlook: event({categories:['Alwyn De Jager','Chris & Cathy']})}, cats))).toBe('#47D041');
  expect(primaryHex(eventTags({outlook: event()}, cats))).toBe(null);
});
test('a booking confirmation takes its examiner\'s Outlook colour automatically', () => {
  expect(examinerCategory('Ruan van Deventer', cats).name).toBe('Ruan');
  expect(examinerCategory('Ingrid Sabatier', cats).name).toBe('Ingrid');
  expect(examinerCategory('Chris Sonnekus', cats).name).toBe('Chris & Cathy');
  expect(examinerCategory('Cathy Sonnekus', cats).name).toBe('Chris & Cathy');
  expect(examinerCategory('Johan Vermaak', cats).name).toBe('Johan Vermaak');
  expect(examinerCategory('William De La Rosa', cats).name).toBe('William De La Rosa');
  // Sharing only a first name with another examiner's category is not a match.
  expect(examinerCategory('Johan De Lange', cats)).toBe(null);
  expect(primaryHex(eventTags({examiners:['Johan De Lange','Shane van der Merwe']}, cats))).toBe('#F495BF');
  expect(primaryHex(eventTags({examiners:['Jaques']}, cats))).toBe('#00BCF2');
});
test('week view runs Monday to Sunday and the month grid covers whole weeks', () => {
  expect(weekDays('2027-01-05')).toEqual(['2027-01-04','2027-01-05','2027-01-06','2027-01-07','2027-01-08','2027-01-09','2027-01-10']);
  expect(weekDays('2027-01-03')[0]).toBe('2026-12-28');
  const grid = monthGrid('2027-01-05');
  expect(grid[0]).toBe('2026-12-28');
  expect(grid[grid.length - 1]).toBe('2027-01-31');
  expect(grid.length % 7).toBe(0);
});
test('previous and next move by one month, week or day', () => {
  expect(shiftDay('day','2027-01-31',1)).toBe('2027-02-01');
  expect(shiftDay('week','2027-01-05',-1)).toBe('2026-12-29');
  expect(shiftDay('month','2027-01-31',1)).toBe('2027-02-28');
  expect(shiftDay('month','2027-01-05',-1)).toBe('2026-12-05');
  expect(isDay('2027-02-30')).toBe(false);
  expect(isDay('2027-02-28')).toBe(true);
});
