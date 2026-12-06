// One private Durable Object accounts for every FOB R2 operation before it can occur.
const budgets = {
  issue: {total: 64, perMinute: 4, minimum: 1, maximum: 32},
  revoke: {total: 128, perMinute: 16, minimum: 1, maximum: 1},
  deliver: {total: 2000, perMinute: 16, minimum: 4, maximum: 4},
};

export class FobQuota {
  constructor(state, env) {
    this.storage = state.storage;
    this.env = env;
    this.storage.sql.exec('CREATE TABLE IF NOT EXISTS ledger (id INTEGER PRIMARY KEY CHECK (id = 1), value TEXT NOT NULL)');
  }

  async fetch(request) {
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/reserve') {
      return new Response(null, {status: 404});
    }
    const now = Date.now();
    const {JM_FOB_WINDOW_START: start, JM_FOB_WINDOW_END: end} = this.env;
    const from = Date.parse(start);
    const until = Date.parse(end);
    if (!Number.isFinite(from) || !Number.isFinite(until) ||
        from > now || now >= until || until - from > 31 * 86400000) {
      return new Response(null, {status: 503});
    }

    const {kind, operations} = await request.json();
    const budget = Object.hasOwn(budgets, kind) ? budgets[kind] : null;
    if (!budget || !Number.isInteger(operations) || operations < budget.minimum || operations > budget.maximum) {
      return new Response(null, {status: 400});
    }
    const minute = Math.floor(now / 60000);
    // Stable keys bound storage. Reject overlapping or backdated windows, even after configuration changes.
    const status = this.storage.transactionSync(() => {
      const [row] = this.storage.sql.exec('SELECT value FROM ledger WHERE id = 1');
      const ledger = row ? JSON.parse(row.value) : null;
      if (ledger && ledger.from !== from && from < ledger.until) return 503;
      const active = ledger?.from === from ? ledger : {from, until, counts: {}};
      if (active.until !== until) return 503;
      const usage = active.counts[kind] ?? {total: 0, minute, burst: 0};
      const burst = usage.minute === minute ? usage.burst : 0;
      if (usage.total + 1 > budget.total || burst + 1 > budget.perMinute) return 429;
      active.counts[kind] = {total: usage.total + 1, minute, burst: burst + 1};
      this.storage.sql.exec('INSERT OR REPLACE INTO ledger (id, value) VALUES (1, ?)', JSON.stringify(active));
      return 204;
    });
    return new Response(null, {status});
  }
}

export default {fetch: () => new Response(null, {status: 404})};
