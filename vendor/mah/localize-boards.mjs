import { readFileSync, writeFileSync } from 'node:fs';

const [boardPath, translationPath] = process.argv.slice(2);
const boards = JSON.parse(readFileSync(boardPath, 'utf8'));
const translation = JSON.parse(readFileSync(translationPath, 'utf8'));

const localized = boards.flatMap(board => {
  if (!Object.hasOwn(translation, board.name)) throw new Error('Missing board translation: ' + board.name);
  const name = translation[board.name];
  return name === null ? [] : [{ ...board, name }];
});

writeFileSync(boardPath, JSON.stringify(localized) + '\n');
