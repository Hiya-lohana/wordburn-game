const wordLengthSelect = document.getElementById('wordLength');
const startButton = document.getElementById('startButton');
const board = document.getElementById('board');
const keyboard = document.getElementById('keyboard');
const statusMessage = document.getElementById('statusMessage');
const sessionBadge = document.getElementById('sessionBadge');
const attemptBadge = document.getElementById('attemptBadge');
const resultModal = document.getElementById('resultModal');
const resultTitle = document.getElementById('resultTitle');
const resultMessage = document.getElementById('resultMessage');
const playAgainButton = document.getElementById('playAgainButton');
const splashScreen = document.getElementById('splashScreen');
const enterGameButton = document.getElementById('enterGameButton');
const hiddenInput = document.getElementById('hiddenInput');

const state = {
  wordLength: 5,
  rows: 6,
  currentRow: 0,
  currentCol: 0,
  boardLetters: [],
  sessionId: null,
  gameActive: false,
  gameOver: false
};

const KEYBOARD_LAYOUT = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

function createBoard() {
  state.currentRow = 0;
  state.currentCol = 0;
  board.innerHTML = '';
  board.style.gridTemplateColumns = `repeat(${state.wordLength}, minmax(0, 1fr))`;

  state.boardLetters = Array.from({ length: state.rows }, () => Array(state.wordLength).fill(''));

  for (let row = 0; row < state.rows; row += 1) {
    for (let col = 0; col < state.wordLength; col += 1) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.dataset.row = row;
      tile.dataset.col = col;
      board.appendChild(tile);
    }
  }
}

function renderBoard() {
  const tiles = Array.from(board.children);
  tiles.forEach((tile) => {
    const row = Number(tile.dataset.row);
    const col = Number(tile.dataset.col);
    const letter = state.boardLetters[row][col];
    tile.textContent = letter;

    if (letter) {
      tile.classList.add('filled');
    } else {
      tile.classList.remove('filled', 'revealed');
      tile.removeAttribute('data-color');
    }
  });
}

function createKeyboard() {
  keyboard.innerHTML = '';

  KEYBOARD_LAYOUT.forEach((row, rowIndex) => {
    const rowEl = document.createElement('div');
    rowEl.className = 'keyboard-row';

    const letters = row.split('');
    letters.forEach((letter) => {
      const button = document.createElement('button');
      button.className = 'key';
      button.textContent = letter;
      button.addEventListener('click', () => handleInput(letter));
      rowEl.appendChild(button);
    });

    if (rowIndex === 2) {
      const enterKey = document.createElement('button');
      enterKey.className = 'key wide';
      enterKey.textContent = 'Enter';
      enterKey.addEventListener('click', submitGuess);
      rowEl.appendChild(enterKey);

      const backKey = document.createElement('button');
      backKey.className = 'key wide';
      backKey.textContent = 'Back';
      backKey.addEventListener('click', () => handleInput('Backspace'));
      rowEl.appendChild(backKey);
    }

    keyboard.appendChild(rowEl);
  });
}

function resetGame() {
  state.boardLetters = [];
  state.sessionId = null;
  hideResultModal();
  statusMessage.textContent = 'Starting a fresh round...';
  sessionBadge.textContent = 'Session: idle';
  attemptBadge.textContent = 'Row: 0';
  createBoard();
  renderBoard();
}

function updateStatus(message) {
  statusMessage.textContent = message;
}

function updateAttemptBadge() {
  attemptBadge.textContent = `Row: ${state.currentRow + 1}`;
}

function showResultModal(title, message) {
  resultTitle.textContent = title;
  resultMessage.textContent = message;
  resultModal.classList.remove('hidden');
}

function hideResultModal() {
  resultModal.classList.add('hidden');
}

function hideSplashScreen() {
  splashScreen.classList.add('hidden');
}

async function startGame() {
  hideSplashScreen();
  state.wordLength = Number(wordLengthSelect.value);
  state.gameActive = true;
  state.gameOver = false;
  resetGame();
  hiddenInput.value = '';
  hiddenInput.focus({ preventScroll: true });
  updateStatus('Game ready. Enter your first guess.');
  updateAttemptBadge();

  try {
    const response = await fetch('/api/start-game', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wordLength: state.wordLength })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Unable to start a new game.');
    }

    state.sessionId = data.sessionId;
    sessionBadge.textContent = `Session: ${data.sessionId.slice(0, 8)}...`;
  } catch (error) {
    state.gameActive = false;
    updateStatus(error.message);
  }
}

async function handleInput(input) {
  if (!state.gameActive && !state.gameOver && /^[A-Z]$/i.test(input)) {
    await startGame();
  }

  if (!state.gameActive || state.gameOver) return;

  if (input === 'Backspace') {
    if (state.currentCol > 0) {
      state.currentCol -= 1;
      state.boardLetters[state.currentRow][state.currentCol] = '';
      renderBoard();
    }
    return;
  }

  if (/^[A-Z]$/i.test(input)) {
    if (state.currentCol < state.wordLength) {
      state.boardLetters[state.currentRow][state.currentCol] = input.toUpperCase();
      state.currentCol += 1;
      renderBoard();
    }
  }
}

async function submitGuess() {
  if (!state.gameActive || state.gameOver) return;

  if (state.currentCol !== state.wordLength) {
    updateStatus('Complete the row before submitting.');
    return;
  }

  const guess = state.boardLetters[state.currentRow].join('');

  try {
    const response = await fetch('/api/check-guess', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: state.sessionId, guess })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Guess could not be checked.');
    }

    const tiles = Array.from(board.children).filter((tile) => Number(tile.dataset.row) === state.currentRow);
    tiles.forEach((tile, index) => {
      const color = data.hints[index];
      tile.dataset.color = color;
      tile.classList.add('revealed');
      tile.classList.add('filled');
      tile.style.transitionDelay = `${index * 90}ms`;
    });

    state.currentRow += 1;
    state.currentCol = 0;
    updateAttemptBadge();

    if (data.solved) {
      state.gameOver = true;
      state.gameActive = false;
      updateStatus('You solved it. Start a new round when ready.');
      showResultModal('You won!', 'The thermal pattern cracked the secret word.');
      return;
    }

    if (state.currentRow >= state.rows) {
      state.gameOver = true;
      state.gameActive = false;
      updateStatus('Out of rows. Start again to try another word.');
      showResultModal('Round over', 'The board is full and the secret word remains hidden.');
      return;
    }

    updateStatus('Nice guess. Keep the heat going.');
  } catch (error) {
    updateStatus(error.message);
  }
}

function handleGlobalKeydown(event) {
  const key = event.key;
  if (key === 'Enter') {
    event.preventDefault();
    submitGuess();
    return;
  }

  if (key === 'Backspace') {
    event.preventDefault();
    handleInput('Backspace');
    return;
  }

  if (/^[A-Za-z]$/.test(key)) {
    event.preventDefault();
    handleInput(key.toUpperCase());
  }
}

hiddenInput.addEventListener('input', (event) => {
  const value = event.target.value;
  if (!value) return;

  const letter = value.slice(-1).toUpperCase();
  handleInput(letter);
  hiddenInput.value = '';
});

hiddenInput.addEventListener('keydown', (event) => {
  if (event.key === 'Backspace') {
    event.preventDefault();
    handleInput('Backspace');
  }
});

document.addEventListener('keydown', handleGlobalKeydown);
window.addEventListener('keydown', handleGlobalKeydown);

startButton.addEventListener('click', () => {
  hideSplashScreen();
  startGame();
});
enterGameButton.addEventListener('click', () => {
  hideSplashScreen();
  startGame();
});
playAgainButton.addEventListener('click', () => {
  hideResultModal();
  startGame();
});
wordLengthSelect.addEventListener('change', () => {
  state.wordLength = Number(wordLengthSelect.value);
  state.gameActive = false;
  state.gameOver = false;
  state.sessionId = null;
  createBoard();
  renderBoard();
  updateStatus('Choose a length and start a new round.');
});

createBoard();
createKeyboard();
renderBoard();
