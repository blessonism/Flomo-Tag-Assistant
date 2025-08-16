/**
 * 标签治理队列（MVP）
 * 面向用户标签库（本地库）的合并/重命名等操作，支持预览/应用/撤销。
 */

class GovernanceQueue { // eslint-disable-line no-unused-vars
  // 队列项：{ id, type: 'merge'|'rename'|'alias'|'prune'|'protect', payload, createdAt }
  static queue = [];
  static nextId = 1;
  static baselineSnapshot = null; // { tags: string[], createdAt }
  static lastApplied = null;      // { tags: string[], appliedAt }

  static getQueue() {
    return { items: this.queue.slice(), length: this.queue.length };
  }

  static clear() {
    this.queue = [];
    return { cleared: true };
  }

  static enqueue(op) {
    const id = this.nextId++;
    const item = { id, createdAt: Date.now(), ...op };
    this.queue.push(item);
    return { id, length: this.queue.length };
  }

  static async preview() {
    const current = await StorageManager.getUserTags();
    if (!Array.isArray(current)) return { error: 'no_user_tags' };
    // 初次预览时记录基线
    if (!this.baselineSnapshot) this.baselineSnapshot = { tags: current.slice(), createdAt: Date.now() };

    const simulated = this.applyOps(current.slice(), this.queue);
    const summary = this.diffSummary(current, simulated);
    return { before: current, after: simulated, summary };
  }

  static async apply() {
    const current = await StorageManager.getUserTags();
    if (!Array.isArray(current)) return { error: 'no_user_tags' };
    if (!this.baselineSnapshot) this.baselineSnapshot = { tags: current.slice(), createdAt: Date.now() };

    const result = this.applyOps(current.slice(), this.queue);
    await StorageManager.storeUserTags(result);

    this.lastApplied = { tags: current.slice(), appliedAt: Date.now() };
    await StorageManager.recordUsage('govern_apply', { ops: this.queue.length, removed: this.diffSummary(current, result).removedCount });

    return { ok: true, newCount: result.length };
  }

  static async undo() {
    if (!this.baselineSnapshot) return { ok: false, error: 'no_snapshot' };
    await StorageManager.storeUserTags(this.baselineSnapshot.tags.slice());
    const restored = this.baselineSnapshot.tags.length;
    this.baselineSnapshot = null;
    this.lastApplied = null;
    return { ok: true, restoredCount: restored };
  }

  // ---- helpers ----
  static applyOps(tags, ops) {
    const set = new Set(tags);
    for (const op of ops) {
      if (!op || !op.type) continue;
      if (op.type === 'merge') {
        const primary = (op.payload?.primary || '').trim();
        const others = Array.from(new Set((op.payload?.others || []).map(t => (t||'').trim()).filter(Boolean)));
        if (!primary) continue;
        // 确保主标签存在
        set.add(primary);
        // 移除其它标签
        for (const t of others) set.delete(t);
      } else if (op.type === 'rename') {
        const from = (op.payload?.from || '').trim();
        const to = (op.payload?.to || '').trim();
        if (!from || !to || from === to) continue;
        if (set.has(from)) set.delete(from);
        set.add(to);
      }
      // 其它类型（alias/prune/protect）MVP 暂不落库
    }
    return Array.from(set).sort();
  }

  static diffSummary(before, after) {
    const b = new Set(before);
    const a = new Set(after);
    let removed = 0, added = 0;
    for (const x of b) if (!a.has(x)) removed++;
    for (const x of a) if (!b.has(x)) added++;
    return { before: before.length, after: after.length, removedCount: removed, addedCount: added };
  }
}

console.log('GovernanceQueue 已加载');

