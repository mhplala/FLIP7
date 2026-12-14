import { randomInt } from 'node:crypto'

export function shuffled(cards) {
  const a = [...cards]
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function deck() {
  const cards = [0]
  for (let n = 1; n <= 12; n++) for (let i = 0; i < n; i++) cards.push(n)
  for (let i = 0; i < 3; i++) cards.push('ice', 'three', 'life')
  return shuffled([...cards, '+2', '+4', '+6', '+8', '+10', 'x2'])
}

export function seat(id, name, face, bot = false) {
  return { id, name, face, bot, online: true, score: 0, hand: [], status: 'in' }
}

export const live = p => p.status === 'in'
import { numbers, points, holdFor } from './scoring.mjs'
export { numbers, points }

export class Table {
  constructor(code, host, solo = false) {
    this.code = code
    this.host = host.id
    this.players = [host]
    this.phase = 'lobby'
    this.solo = solo
    this.goal = 200
    this.turnSeconds = 30
    this.round = this.seq = 0
    this.events = []
    this.variant = false
    this.lucky = null
    this.queue = []
    this.pack = []
    this.discard = []
  }
  player(id) { return this.players.find(p => p.id === id) }
  emit(kind, p, data = {}) {
    const visible = p && kind !== 'begin' && kind !== 'finish'
      ? { hand:[...p.hand], status:p.status, left:this.pack.length } : {}
    this.events.push({ seq: ++this.seq, kind, id: p?.id, ...visible, ...data })
    if (this.events.length > 48) this.events.shift()
  }
  targets(action) {
    return this.players.filter(p => live(p) && (action !== 'life' || !p.hand.includes('life')))
  }
  get actor() { return this.pending?.owner ?? this.players[this.turn]?.id }
  get active() { return this.players.filter(live) }
  start() {
    if (this.players.length < 3 || this.players.length > 8) throw Error('需要 3 至 8 位玩家')
    this.round = 0
    this.events = []
    for (const p of this.players) p.score = 0
    this.nextRound()
  }
  nextRound() {
    this.round++
    this.phase = 'play'
    if (this.round === 1) {
      this.pack = deck()
      this.discard = []
    } else {
      for (const p of this.players) this.discard.push(...p.hand)
    }
    this.pending = null
    this.winner = null
    this.turn = (this.round - 1) % this.players.length
    this.lucky = this.variant ? randomInt(3, 13) : null
    this.queue = []
    this.emit('begin', this.players[this.turn])
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[(this.turn + i) % this.players.length]
      p.hand = []
      p.status = 'in'
      this.queue.push({ draw: p.id })
    }
    this.advance()
  }
  draw(p) {
    if (!this.pack.length) {
      this.pack = shuffled(this.discard)
      this.discard = []
    }
    if (!this.pack.length) return this.finish()
    const card = this.pack.pop()
    const hold = holdFor(numbers(p).length)
    if (typeof card === 'number' && p.hand.includes(card)) {
      this.discard.push(card)
      if (p.hand.includes('life')) {
        this.discard.push(...p.hand.splice(p.hand.indexOf('life'), 1))
        this.emit('save', p, { card, hold })
      } else {
        p.status = 'bust'
        this.emit('bust', p, { card, hold })
      }
    } else if (card === 'ice' || card === 'three' || (card === 'life' && p.hand.includes(card))) {
      // During a three-card run, finish that run before resolving its actions.
      this.emit('draw', p, { card, hold })
      let i = 0
      if (card !== 'life') {
        while (this.queue[i]?.run === p.id || this.queue[i]?.afterRun === p.id) i++
      }
      this.queue.splice(i, 0, { owner: p.id, card, afterRun: p.id })
    } else {
      p.hand.push(card)
      this.emit('draw', p, { card, hold })
      if (numbers(p).length === 7) {
        p.status = 'seven'
        this.emit('seven', p)
        this.finish()
      }
    }
  }
  resolve(target) {
    const { owner, card } = this.pending
    this.pending = null
    if (card !== 'life') this.discard.push(card)
    if (card === 'life') target.hand.push(card)
    if (card === 'ice') target.status = 'ice'
    this.emit(card, target, { from: owner })
    if (card === 'three') {
      this.queue.unshift(...Array.from({ length: 3 }, () => ({ draw: target.id, run: target.id })))
    }
  }
  advance() {
    while (this.phase === 'play') {
      if (!this.active.length) return this.finish()
      const task = this.queue.shift()
      if (!task) {
        while (!live(this.players[this.turn])) this.turn = (this.turn + 1) % this.players.length
        return
      }
      if (task.draw) {
        const p = this.player(task.draw)
        if (live(p)) this.draw(p)
      } else {
        if (this.player(task.owner).status === 'bust') {
          this.discard.push(task.card)
          continue
        }
        const choices = this.targets(task.card)
        if (!choices.length) { this.discard.push(task.card); continue }
        this.pending = task
        if (choices.length > 1) return
        this.resolve(choices[0])
      }
    }
  }
  act(id, action, target) {
    if (this.phase !== 'play' || this.actor !== id) throw Error('请等到你的回合')
    const p = this.player(id)
    if (this.pending) {
      const dest = this.targets(this.pending.card).find(v => v.id === target)
      if (action !== 'target' || !dest) throw Error('请选择有效的玩家')
      this.resolve(dest)
    } else {
      if (!['hit','stay'].includes(action)) throw Error('未知操作')
      if (action === 'stay' && !p.hand.length) throw Error('手上有牌才能收手')
      this.turn = (this.turn + 1) % this.players.length
      if (action === 'stay') {
        p.status = 'stay'
        this.emit('stay', p)
      } else this.draw(p)
    }
    this.advance()
  }
  auto(timeout = false) {
    const p = this.player(this.actor)
    if (this.pending) {
      const card = this.pending.card
      const rank = a => (a.id === p.id ? -100 : points(a, this.lucky)) + (card === 'three' ? numbers(a).length * 5 : 0)
      const candidates = this.targets(card).sort((a,b) => rank(b) - rank(a))
      return this.act(p.id, 'target', candidates[0].id)
    }
    const pts = points(p, this.lucky)
    const bank = pts + p.score >= this.goal || (pts >= 16 + p.face % 5 * 3 && !p.hand.includes('life') && numbers(p).length < 6)
    this.act(p.id, p.hand.length && (timeout || bank) ? 'stay' : 'hit')
  }
  finish() {
    for (const p of this.players) {
      if (live(p)) p.status = 'stay'
      p.score += points(p, this.lucky)
    }
    const [a,b] = [...this.players].sort((a,b) => b.score-a.score)
    this.winner = a.score >= this.goal && a.score > b.score ? a.id : null
    // A seven or the last bust can cancel actions held during a forced run.
    for (const task of this.queue) if (task.card) this.discard.push(task.card)
    this.phase = this.winner ? 'end' : 'between'
    this.pending = null
    this.queue = []
    this.emit('finish', a)
  }
  view() {
    const { code, phase, round, players, actor, pending, host, winner, events, seq, goal, solo, variant, lucky, readyAt, deadline } = this
    return { code, phase, round, players: players.map(p => ({ ...p, pts: points(p,lucky) })),
      actor, host, winner, events, seq, goal, solo, variant, lucky, readyAt, deadline, turnSeconds:this.turnSeconds,
      left: this.pack.length, pending: pending?.card,
      targets: pending ? this.targets(pending.card).map(p => p.id) : [] }
  }
}
