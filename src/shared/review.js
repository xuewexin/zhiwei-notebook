export const EBBINGHAUS_DAYS = [1, 2, 4, 7, 15, 30];

export function dayKey(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return [date.getFullYear(), month, String(date.getDate()).padStart(2, '0')].join('-');
}

export function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

// Compare local calendar dates, even across 23/25-hour days.
function dayNumber(date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

export function dueInDays(question, now = new Date()) {
  const value = question.nextReviewDate;
  if (!value) return 0;
  const due = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + 'T00:00:00' : value);
  return Number.isFinite(due.getTime()) ? dayNumber(due) - dayNumber(now) : 0;
}

export function nextReview(stage, result, now = new Date()) {
  const last = EBBINGHAUS_DAYS.length - 1;
  const current = Number.isInteger(stage) ? Math.min(last, Math.max(0, stage)) : 0;
  let reviewStage = 0;
  let nextDays = 1;
  let mastery = 'unmastered';
  if (result === 'correct') {
    reviewStage = Math.min(current + 1, last);
    nextDays = EBBINGHAUS_DAYS[reviewStage];
    mastery = reviewStage >= 4 ? 'mastered' : 'reviewing';
  } else if (result === 'partial') {
    reviewStage = current;
    nextDays = Math.max(2, Math.round(EBBINGHAUS_DAYS[current] * 0.75));
    mastery = 'reviewing';
  }
  return {
    reviewStage, nextDays, mastery,
    lastReviewDate: now.toISOString(),
    nextReviewDate: addDays(now, nextDays).toISOString()
  };
}

const masteryRank = { unmastered: 0, reviewing: 1, mastered: 2 };

export function byWeakness(a, b) {
  return (masteryRank[a.mastery] ?? 1) - (masteryRank[b.mastery] ?? 1)
    || (a.reviewStage ?? 0) - (b.reviewStage ?? 0)
    || (b.difficulty ?? 3) - (a.difficulty ?? 3)
    || a.id.localeCompare(b.id);
}

export function orderedDue(questions, now) {
  return questions.map(question => ({ question, offset: dueInDays(question, now) }))
    .sort((a,b) => a.offset - b.offset || byWeakness(a.question, b.question));
}

// Forecast currently scheduled reviews only. Future ratings are unknown.
export function weekPlan(questions, quota, now = new Date(), completed = 0) {
  const queue = orderedDue(questions, now);
  let index = 0;
  return Array.from({ length: 7 }, (_, day) => {
    const limit = day === 0 ? quota - completed : quota;
    const items = [];
    while (items.length < limit && index < queue.length && queue[index].offset <= day) {
      items.push(queue[index++].question);
    }
    return { date: dayKey(addDays(now, day)), questions: items };
  });
}
