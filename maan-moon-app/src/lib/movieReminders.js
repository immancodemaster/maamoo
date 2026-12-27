// Phone reminders for accepted Movie Nights (Android app only; a closed website can't do this).
// They are set on the phone itself, so a phone gets them once it has opened maamOo after the "yes".
import { Capacitor } from '@capacitor/core';
import { hashString } from './snaps.js';

const EARLY_MS = 10 * 60000;

export function remindersFor(movies, now = Date.now()) {
  // A Watch together plan already has its play time set, so "not started yet" is what counts here.
  return movies.filter((m) => m.status === 'accepted' && m.startAt && !(m.play && m.play.at <= now)).flatMap((m) => {
    const id = (hashString(m.id) % 1000000000) * 2;
    return [
      { id, at: m.startAt - EARLY_MS, title: 'Movie Night 🍿', body: `"${m.title}" innum 10 nimishathula start` },
      { id: id + 1, at: m.startAt, title: 'Movie Night start! 🎬', body: `"${m.title}" ippo start aaguthu. Ulla vaanga!` }
    ];
  }).filter((r) => r.at > now + 5000);
}

let queue = Promise.resolve();
// ask = true only right after the person planned something, so the permission popup makes sense.
export function syncReminders(movies, { ask = false } = {}) {
  if (!Capacitor.isNativePlatform()) return queue;
  queue = queue.then(async () => {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const wanted = remindersFor(movies);
    let { display } = await LocalNotifications.checkPermissions();
    if (display !== 'granted' && ask) ({ display } = await LocalNotifications.requestPermissions());
    if (display !== 'granted') return;
    const { notifications: old } = await LocalNotifications.getPending();
    const mine = old.filter((n) => n.extra?.type === 'movie');
    if (mine.length) await LocalNotifications.cancel({ notifications: mine.map((n) => ({ id: n.id })) });
    if (!wanted.length) return;
    await LocalNotifications.schedule({
      notifications: wanted.map((r) => ({
        id: r.id, title: r.title, body: r.body, extra: { type: 'movie' }, isExactNotification: false,
        schedule: { at: new Date(r.at), allowWhileIdle: true }
      }))
    });
  }).catch((e) => console.warn('movie reminders', e));
  return queue;
}
