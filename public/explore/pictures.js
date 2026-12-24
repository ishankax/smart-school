// Picture quiz rules for #/pictures. `rand` returns numbers in [0, 1), like Math.random.

/** One round: an answer (not `prev` when the set allows it) and up to three shuffled choices including it. */
export function quizRound(items, rand = Math.random, prev = null) {
  let i = Math.floor(rand() * items.length);
  if (items.length > 1 && items[i] === prev) i = (i + 1) % items.length;
  const answer = items[i];
  const rest = items.filter((x) => x !== answer);
  for (let j = rest.length - 1; j > 0; j--) {
    const k = Math.floor(rand() * (j + 1));
    [rest[j], rest[k]] = [rest[k], rest[j]];
  }
  const choices = [answer, ...rest.slice(0, 2)];
  for (let j = choices.length - 1; j > 0; j--) {
    const k = Math.floor(rand() * (j + 1));
    [choices[j], choices[k]] = [choices[k], choices[j]];
  }
  return { answer, choices };
}
