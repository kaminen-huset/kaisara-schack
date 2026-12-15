export const BOARDS = {
  1: { id: 1, white: 'Kaijsa', black: 'Master', title: 'Kaijsa mot Master' },
  2: { id: 2, white: 'Kaijsa', black: 'Kajsa', title: 'Kaijsa mot Kajsa' },
  3: { id: 3, white: 'Master', black: 'Kajsa', title: 'Master mot Kajsa' },
};
export const PLAYERS = ['Kaijsa', 'Master', 'Kajsa'];
export function seatFor(boardId, color) {
  const b = BOARDS[boardId];
  return color === 'w' ? b.white : b.black;
}
export function boardSummary(boards) {
  return Object.values(boards).map((b) => ({
    id: b.id, title: BOARDS[b.id].title,
    white: BOARDS[b.id].white, black: BOARDS[b.id].black,
    moves: b.moves.length,
    lastMove: b.moves.length ? b.moves[b.moves.length - 1] : null,
  }));
}
