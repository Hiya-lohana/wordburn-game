const express = require('express');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'frontend')));

const WORD_BANK = {
  4: ['MIST', 'LION', 'BOLT', 'WAVE', 'DUNE', 'MINT', 'GLOW', 'RUST', 'CLOUD', 'BRICK'],
  5: ['SHINE', 'CRANE', 'FLAME', 'RHYME', 'VIVID', 'GHOST', 'SILKY', 'THORN', 'SMOKE', 'PLUMB'],
  6: ['EMBERS', 'CLOUDS', 'RADIUM', 'SILVER', 'BREEZE', 'GARDEN', 'MIRROR', 'HUNTER', 'GLASSY', 'FLORAL']
};

const sessions = new Map();

function pickSecretWord(length) {
  const pool = WORD_BANK[length];
  if (!pool || pool.length === 0) {
    throw new Error(`No words available for length ${length}`);
  }

  return pool[Math.floor(Math.random() * pool.length)].toUpperCase();
}

function createSession(wordLength) {
  const sessionId = crypto.randomUUID();
  const secretWord = pickSecretWord(wordLength);

  sessions.set(sessionId, {
    secretWord,
    wordLength,
    attempts: 0,
    completed: false,
    solved: false
  });

  return { sessionId, wordLength, secretWordPreview: secretWord.slice(0, 1) };
}

function getColorFromDistance(distance) {
  if (distance <= 2) return 'orange';
  if (distance <= 5) return 'yellow';
  return 'blue';
}

function evaluateGuess(secretWord, guess) {
  const secretChars = secretWord.split('');
  const guessChars = guess.split('');
  const hints = Array.from({ length: guessChars.length }, () => 'blue');

  const matchedSecretIndices = new Set();

  guessChars.forEach((char, index) => {
    if (char === secretChars[index]) {
      hints[index] = 'green';
      matchedSecretIndices.add(index);
    }
  });

  guessChars.forEach((char, index) => {
    if (hints[index] === 'green') return;

    const targetChar = secretChars[index];
    const alphabeticalDistance = Math.abs(char.charCodeAt(0) - targetChar.charCodeAt(0));
    hints[index] = getColorFromDistance(alphabeticalDistance);
  });

  return hints;
}

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

app.post('/api/start-game', (req, res) => {
  const { wordLength } = req.body || {};
  const length = Number(wordLength);

  if (![4, 5, 6].includes(length)) {
    return res.status(400).json({ error: 'Please choose a valid word length of 4, 5, or 6.' });
  }

  try {
    const session = createSession(length);
    return res.json({
      success: true,
      ...session,
      message: 'New game started. Good luck.'
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.post('/api/check-guess', (req, res) => {
  const { sessionId, guess } = req.body || {};

  if (!sessionId || typeof guess !== 'string') {
    return res.status(400).json({ error: 'A session ID and a guess are required.' });
  }

  const session = sessions.get(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found. Please start a new game.' });
  }

  const normalizedGuess = guess.trim().toUpperCase();
  if (normalizedGuess.length !== session.wordLength) {
    return res.status(400).json({ error: `Guess must be ${session.wordLength} letters long.` });
  }

  session.attempts += 1;
  const rowNumber = session.attempts;
  const hints = evaluateGuess(session.secretWord, normalizedGuess);
  const finalHints = hints;

  if (normalizedGuess === session.secretWord) {
    session.completed = true;
    session.solved = true;
  }

  return res.json({
    success: true,
    hints: finalHints,
    row: rowNumber,
    solved: session.solved,
    completed: session.completed,
    message: session.solved ? 'You cracked the code.' : 'Guess checked.'
  });
});

app.get('/how-to-play', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'how-to-play.html'));
});

app.listen(PORT, () => {
  console.log(`Wordburn server running at http://localhost:${PORT}`);
});
