// Phone reminders for accepted Movie Nights and planned Date Quests (Android app only; a closed website can't do this).
// They are set on the phone itself, so a phone gets them once it has opened maamOo after the "yes".
import { Capacitor } from '@capacitor/core';
import { hashString } from './snaps.js';
import { quietIf } from './quiet.js';

export function remindersFor(movies, now = Date.now(), type = 'movie') {
  // A Watch together plan already has its play time set, so "not started yet" is what counts here.
  const quest = type === 'quest';
  return movies.filter((m) => m.status === 'accepted' && m.startAt && !(m.play && m.play.at <= now)).flatMap((m) => {
    const id = (hashString(m.id) % 1000000000) * 2;
    return [
      { id, at: m.startAt - (quest ? 60 : 10) * 60000, title: quest ? 'Date Quest 🗺️' : 'Movie Night 🍿', body: `"${m.title}" innum ${quest ? '1 mani nerathula' : '10 nimishathula'} start` },
      { id: id + 1, at: m.startAt, title: quest ? 'Date time! 🗺️' : 'Movie Night start! 🎬', body: quest ? `"${m.title}" neram vandhaachu` : `"${m.title}" ippo start aaguthu. Ulla vaanga!` }
    ];
  }).filter((r) => r.at > now + 5000);
}

let queue = Promise.resolve();
// ask = true only right after the person planned something, so the permission popup makes sense.
export function syncReminders(movies, { ask = false, type = 'movie' } = {}) {
  if (!Capacitor.isNativePlatform()) return queue;
  queue = queue.then(async () => {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const wanted = remindersFor(movies, Date.now(), type);
    let { display } = await LocalNotifications.checkPermissions();
    if (display !== 'granted' && ask) ({ display } = await LocalNotifications.requestPermissions());
    if (display !== 'granted') return;
    const { notifications: old } = await LocalNotifications.getPending();
    const mine = old.filter((n) => n.extra?.type === type);
    if (mine.length) await LocalNotifications.cancel({ notifications: mine.map((n) => ({ id: n.id })) });
    if (!wanted.length) return;
    await LocalNotifications.schedule({
      notifications: wanted.map(quietIf).map((r) => ({
        id: r.id, title: r.title, body: r.body, extra: { type }, isExactNotification: false,
        schedule: { at: new Date(r.at), allowWhileIdle: true }
      }))
    });
  }).catch((e) => console.warn('movie reminders', e));
  return queue;
}
