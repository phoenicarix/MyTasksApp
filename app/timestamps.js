function stampTasks(state, previous, now) {
  const fields = ['title','g','need','sub','res','flags','done'];
  const collect = board => [...board.tasks, ...(board.trash || []).map(entry => entry.task)];
  const idOf = task => task.recordKey || String(task.id).replace(/^P/, '');
  const oldTasks = new Map(collect(previous).map(task => [idOf(task), task]));
  const activeGroups = board => new Map(board.tasks.map(task => [idOf(task), task.g]));
  const oldGroups = activeGroups(previous), newGroups = activeGroups(state);
  // Compare only surviving peers so insertion or deletion does not date unrelated tasks.
  const ranks = (board, other) => {
    const counts = new Map(), result = new Map();
    for (const task of board.tasks) {
      const id = idOf(task);
      if (other.get(id) !== task.g) continue;
      const index = counts.get(task.g) || 0;
      result.set(id, index);
      counts.set(task.g, index + 1);
    }
    return result;
  };
  const before = ranks(previous, newGroups), after = ranks(state, oldGroups);
  for (const task of collect(state)) {
    const id = idOf(task), old = oldTasks.get(id);
    const changed = !old || fields.some(key => JSON.stringify(task[key]) !== JSON.stringify(old[key])) ||
      (task.color || '') !== (old.color || '') || oldGroups.has(id) !== newGroups.has(id) || before.get(id) !== after.get(id);
    task.createdAt = old ? old.createdAt || null : now;
    task.modifiedAt = changed ? now : old.modifiedAt || null;
  }
}
