export const isDone = (issue) => issue?.statusCategory === 'done';

export const link = (label, url) => ({ label, url });

export const personKey = (person) => person?.accountId || person?.displayName || null;
