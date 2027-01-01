import { day, el, mark, written } from './dom.js';

const two = (n) => String(n).padStart(2, '0');
const stamp = (d, h, m) => `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}T${two(h)}${two(m)}00`;
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const SAFARI = IOS && !/CriOS|FxiOS|EdgiOS|GSA|FBAN|FBAV|Instagram|WhatsApp/.test(navigator.userAgent);

export function buildTicket(data, { ART }) {
  const t = data.ticket, c = data.copy, d = day(t.date), [h, m] = t.time.split(':').map(Number), end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h + 2, m), when = written(d, false);
  const from = stamp(d, h, m), to = stamp(end, end.getHours(), end.getMinutes()), title = `${t.what}: ${data.her} and ${data.him}`, clean = (s) => String(s).replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  const google = `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${from}/${to}`, location: t.place, details: t.note || '' })}`;
  const calendar = el('a.leaf', { href: google, target: '_blank', rel: 'noopener' }, c.calendar);
  if (SAFARI) {
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Petal Globe//EN', 'BEGIN:VEVENT', `UID:${from}-petal`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${from}`, `DTEND:${to}`, `SUMMARY:${clean(title)}`, `LOCATION:${clean(t.place)}`, t.note && `DESCRIPTION:${clean(t.note)}`, 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
    calendar.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' })); calendar.download = 'our-date.ics'; calendar.removeAttribute('target');
  }
  const names = data.her.length + data.him.length > 24 ? [data.her, el('br'), `and ${data.him}`] : [`${data.her} and ${data.him}`];
  const ticket = el('div.ticket',
    el('div.main', el('img.corner', { src: ART['blossom-2'], alt: '' }), el('h3', c.admit), el('p.what', mark(data, 'ticket.what'), t.what),
      el('dl', el('div.two', el('div', el('dt', c.when), el('dd', mark(data, 'ticket.date'), when)), el('div', el('dt', c.at), el('dd', mark(data, 'ticket.time'), t.time))), el('div', el('dt', c.where), el('dd', mark(data, 'ticket.place'), t.place))), t.note && el('p.note', t.note)),
    el('div.stub', el('p.names', names), el('img', { src: ART.seal, alt: '' })));
  const deeds = el('div.deeds', calendar, el('a.leaf.soft', { href: `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: t.place })}`, target: '_blank', rel: 'noopener' }, c.maps),
    data.whatsapp && el('a.leaf.soft', { href: `https://wa.me/${data.whatsapp}?${new URLSearchParams({ text: c.reply.replace('{when}', `${when}, ${t.time}`) })}`, target: '_blank', rel: 'noopener' }, c.whatsapp));
  return el('div.rise', ticket, deeds);
}
