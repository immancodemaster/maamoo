// A room for two in the Game Zone, for anyone with the code. The host picks the games and the guest follows.
// The link stays open between games. Messages of a game carry its number, so a late one never reaches the next game.
export class PlayRoom {
  // open(handlers) makes the link (see openRoomLink); changed() runs when something to show has changed.
  constructor({ host, name, open, changed }) {
    Object.assign(this, { host, name, changed, link: 'joining', both: false, rival: '', game: null, mine: 0, theirs: 0, closed: false, sub: null, wins: [0, 0] });
    this.connect = this.connect.bind(this);
    this.wire = open({
      state: (s) => { this.link = s; if (s !== 'open') this.both = false; this.sub?.state(s); this.tell(); },
      room: (on) => {
        this.both = on[0] && on[1];
        if (this.both) this.hello(); else this.theirs = 0;
        this.tell();
      },
      message: (m) => this.receive(m)
    });
  }
  hello() { this.wire.send({ t: 'hi', name: this.name, in: this.mine, ...(this.host ? { game: this.game } : {}) }); }
  receive(m) {
    if (m.t === 'hi') {
      this.rival = String(m.name || '').slice(0, 24) || 'Friend';
      this.theirs = Number(m.in) || 0;
      if (!this.host) this.follow(m.game);
      this.tell();
    } else if (m.t === 'bye') { this.closed = true; this.tell(); } else if (m.n && m.n === this.mine) this.sub?.message(m);
  }
  follow(game) {
    const ok = game && typeof game.id === 'string' && Number.isInteger(game.n);
    if (ok ? this.game?.n !== game.n : this.game) this.game = ok ? { id: game.id, n: game.n } : null;
  }
  // the host starts a game (null: back to the list)
  pick(id) {
    this.last = id ? (this.last || 0) + 1 : this.last;
    this.game = id ? { id, n: this.last } : null;
    this.hello();
    this.changed();
  }
  // who has won how many games here; a finished game that is opened again is not counted twice
  count(w, side) {
    if (this.counted === this.game?.n) return;
    this.counted = this.game?.n;
    if (w !== 'draw') this.wins[w === side ? 0 : 1] += 1;
  }
  // What a game screen uses in place of its own link. It counts as 'here' when both are in the same game.
  connect(handlers) {
    this.sub = handlers;
    this.mine = this.game?.n || 0;
    this.seen = null;
    handlers.state(this.link);
    this.hello();
    this.tell();
    const n = this.mine;
    return {
      send: (m) => this.wire.send({ ...m, n }),
      close: () => { if (this.sub !== handlers) return; this.sub = null; this.mine = 0; this.hello(); }
    };
  }
  tell() {
    const here = this.both && this.theirs === this.mine;
    if (this.sub && this.link === 'open' && here !== this.seen) { this.seen = here; this.sub.room([here, here]); }
    if (this.link !== 'open') this.seen = null;
    this.changed();
  }
  leave() { this.wire.send({ t: 'bye' }); this.wire.close(); }
}
