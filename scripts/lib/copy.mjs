// Every line she reads after the gate. It is sealed together with the letter,
// so none of it can be read in the page’s source.
export const copy = (her, him) => ({
  letterLabel: 'Four cards to swipe through', before: 'Previous card', next: 'Next', goOn: 'Go on', straight: 'Straight to your ticket',
  daysLabel: 'A few days', day: 'Day {n}', today: 'Today, day {n}', noPhoto: 'There’s no photo of today yet.', clip: 'Play a sound from that day, {s} seconds',
  globeLabel: 'A snow globe with a cherry tree and a bench. Drag sideways, or press space, to shake it.', plate: 'Shake gently',
  captions: ['Give it a shake.', 'He’s noticed her. Shake it again.', 'Now he’s being very casual about it. Again.', 'Nobody’s checking the time. Once more.'],
  how: { swipe: 'Swipe across the globe.', both: 'Shake your phone, or swipe across the globe.', mouse: 'Drag the globe from side to side.', now: 'Now shake your phone.', off: 'This phone won’t allow that. Swipe across the globe.' },
  shake: 'Shake it for me', motion: 'Shake it with my phone',
  yes: 'Yes', no: 'No', toast: 'Bold choice. Try again?', sure: 'Are you sure? I already ordered your favorite food.', loose: 'Look, now it’s coming loose.', fine: 'Okay fine, Yes',
  good: 'Good. Nobody move from this bench.', knows: `${him} already knows. His phone just buzzed.`, tell: `Now go and tell ${him}.`,
  admit: 'Admit two', when: 'When', at: 'At', where: 'Where', calendar: 'Add to calendar', maps: 'Open in Maps', whatsapp: `Tell ${him} on WhatsApp`, reply: 'Yes. See you {when}.',
  pings: { yes: `${her} said yes!` },
});
