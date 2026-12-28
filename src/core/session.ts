import { createExercises } from './exercises.ts';
import type { Answer, Exercise, Lesson, SessionState } from './types.ts';

export function startSession(lesson: Lesson, random?: () => number): SessionState {
  const queue = createExercises(lesson, random);
  return {
    lessonId: lesson.id,
    queue,
    total: queue.length,
    solved: 0,
    mistakes: 0,
    finished: queue.length === 0,
  };
}

function isCorrect(exercise: Exercise, answer: Answer): boolean {
  if (exercise.kind === 'choice' && answer.kind === 'choice') {
    if (!exercise.options.some((option) => option.id === answer.optionId)) {
      throw new Error(`Unknown option: ${answer.optionId}`);
    }
    return answer.optionId === exercise.correctOptionId;
  }
  if (exercise.kind === 'pairs' && answer.kind === 'pairs') return true;
  if (exercise.kind === 'build' && answer.kind === 'build') {
    if (new Set(answer.bankIds).size !== answer.bankIds.length) throw new Error('Bank token used twice');
    const chosen = answer.bankIds.map((id) => {
      const entry = exercise.bank.find((candidate) => candidate.id === id);
      if (!entry) throw new Error(`Unknown bank token: ${id}`);
      return entry.token.lao;
    });
    return [exercise.solution, ...exercise.alternatives].some(
      (accepted) => chosen.length === accepted.length && chosen.every((lao, i) => lao === accepted[i]),
    );
  }
  throw new Error(`Answer kind "${answer.kind}" does not fit exercise kind "${exercise.kind}"`);
}

export function submitAnswer(
  state: SessionState,
  answer: Answer,
): { state: SessionState; correct: boolean; solution: Exercise } {
  const current = state.queue[0];
  if (state.finished || !current) throw new Error('Session is already finished');
  const correct = isCorrect(current, answer);
  const rest = state.queue.slice(1);
  const queue = correct ? rest : [...rest, current];
  const mistakes =
    answer.kind === 'pairs' ? Math.max(0, Math.trunc(answer.mistakes) || 0) : correct ? 0 : 1;
  return {
    state: {
      ...state,
      queue,
      solved: state.solved + (correct ? 1 : 0),
      mistakes: state.mistakes + mistakes,
      finished: queue.length === 0,
    },
    correct,
    solution: current,
  };
}
