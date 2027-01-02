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
});