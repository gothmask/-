import { Chess } from
    "https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm";

"use strict";

// =====================================
// GOTH MASK — CHESS SYSTEM
// =====================================

const modal = document.getElementById("chessModal");
const openButton = document.getElementById("openChess");
const closeButton = document.getElementById("closeChess");

const options = document.getElementById("gameOptions");
const gameArea = document.getElementById("gameArea");

const boardElement = document.getElementById("chessBoard");

const playerColor = document.getElementById("playerColor");
const difficulty = document.getElementById("difficulty");

const startButton = document.getElementById("startGame");
const newGameButton = document.getElementById("newGame");
const backButton = document.getElementById("backOptions");

const turnInfo = document.getElementById("turnInfo");
const gameStatus = document.getElementById("gameStatus");
const gameMessage = document.getElementById("gameMessage");

let game = new Chess();

let humanColor = "w";
let aiColor = "b";

let selectedSquare = null;
let legalMoves = [];

let thinking = false;
let gameActive = false;

let lastMove = null;

// PEÇAS

const pieces = {
    wk: "♔",
    wq: "♕",
    wr: "♖",
    wb: "♗",
    wn: "♘",
    wp: "♙",

    bk: "♚",
    bq: "♛",
    br: "♜",
    bb: "♝",
    bn: "♞",
    bp: "♟"
};

const files = ["a", "b", "c", "d", "e", "f", "g", "h"];
const ranks = [8, 7, 6, 5, 4, 3, 2, 1];

// =====================================
// OPEN AND CLOSE
// =====================================

function openChess() {

    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");

    document.body.style.overflow = "hidden";
}

function closeChess() {

    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");

    document.body.style.overflow = "";
}

openButton.addEventListener("click", openChess);
closeButton.addEventListener("click", closeChess);

modal.addEventListener("click", event => {

    if (event.target === modal) {
        closeChess();
    }

});

document.addEventListener("keydown", event => {

    if (event.key === "Escape" && modal.classList.contains("open")) {
        closeChess();
    }

});

// =====================================
// START GAME
// =====================================

function startGame() {

    game = new Chess();

    humanColor = playerColor.value;
    aiColor = humanColor === "w" ? "b" : "w";

    selectedSquare = null;
    legalMoves = [];
    lastMove = null;

    thinking = false;
    gameActive = true;

    options.hidden = true;
    gameArea.hidden = false;

    renderBoard();
    updateStatus();

    gameMessage.textContent = "Boa partida. Escolha uma peça.";

    if (humanColor === "b") {
        gameMessage.textContent = "A máquina está jogando...";
        makeAIMove();
    }

}

startButton.addEventListener("click", startGame);

newGameButton.addEventListener("click", startGame);

backButton.addEventListener("click", () => {

    gameActive = false;
    thinking = false;

    options.hidden = false;
    gameArea.hidden = true;

});

// =====================================
// BOARD RENDER
// =====================================

function renderBoard() {

    boardElement.replaceChildren();

    const reversed = humanColor === "b";

    for (let row = 0; row < 8; row++) {

        for (let col = 0; col < 8; col++) {

            const actualRow = reversed ? 7 - row : row;
            const actualCol = reversed ? 7 - col : col;

            const squareName =
                files[actualCol] + ranks[actualRow];

            const square = document.createElement("button");

            square.type = "button";
            square.classList.add("square");

            const isLight = (actualRow + actualCol) % 2 === 1;

            square.classList.add(isLight ? "light" : "dark");

            const piece = game.get(squareName);

            if (piece) {

                const key = piece.color + piece.type;

              square.textContent = pieces[key];

square.classList.add(
    piece.color === "w" ? "white-piece" : "black-piece"
);

                square.setAttribute(
                    "aria-label",
                    squareName + " " +
                    (piece.color === "w" ? "peça branca" : "peça preta")
                );

            } else {

                square.setAttribute("aria-label", squareName);

            }

            if (selectedSquare === squareName) {
                square.classList.add("selected");
            }

            if (legalMoves.some(move => move.to === squareName)) {

                const targetPiece = game.get(squareName);

                square.classList.add(
                    targetPiece ? "capture" : "legal"
                );

            }

            if (
                lastMove &&
                (lastMove.from === squareName ||
                 lastMove.to === squareName)
            ) {

                square.classList.add("last-move");

            }

            square.addEventListener("click", () => {
                handleSquareClick(squareName);
            });

            boardElement.appendChild(square);

        }

    }

}

// =====================================
// PLAYER MOVEMENT
// =====================================

function handleSquareClick(squareName) {

    if (!gameActive || thinking || game.isGameOver()) {
        return;
    }

    if (game.turn() !== humanColor) {
        return;
    }

    const piece = game.get(squareName);

    if (selectedSquare) {

        const destination = legalMoves.find(
            move => move.to === squareName
        );

        if (destination) {

            try {

                const move = game.move({
                    from: selectedSquare,
                    to: squareName,
                    promotion: "q"
                });

                lastMove = {
                    from: move.from,
                    to: move.to
                };

                selectedSquare = null;
                legalMoves = [];

                renderBoard();
                updateStatus();

                if (!game.isGameOver()) {

                    gameMessage.textContent =
                        "A máquina está pensando...";

                    makeAIMove();

                }

                return;

            } catch (error) {

                gameMessage.textContent = "Movimento inválido.";

            }

        }

    }

    if (piece && piece.color === humanColor) {

        selectedSquare = squareName;

        legalMoves = game.moves({
            square: squareName,
            verbose: true
        });

        renderBoard();

        return;

    }

    selectedSquare = null;
    legalMoves = [];

    renderBoard();

}

// =====================================
// CHESS AI
// MINIMAX + ALPHA BETA
// =====================================

const pieceValues = {
    p: 100,
    n: 320,
    b: 330,
    r: 500,
    q: 900,
    k: 20000
};

function evaluatePosition(position) {

    let score = 0;

    const board = position.board();

    for (const row of board) {

        for (const piece of row) {

            if (!piece) continue;

            const value = pieceValues[piece.type];

            score += piece.color === "w"
                ? value
                : -value;

        }

    }

    return score;

}

function negamax(position, depth, alpha, beta, ply = 0) {

    if (position.isCheckmate()) {
        return -100000 + ply;
    }

    if (position.isDraw()) {
        return 0;
    }

    if (depth <= 0) {

        const score = evaluatePosition(position);

        return position.turn() === "w"
            ? score
            : -score;

    }

    const moves = position.moves({ verbose: true });

    let bestScore = -Infinity;

    for (const move of moves) {

        position.move(move);

        const score = -negamax(
            position,
            depth - 1,
            -beta,
            -alpha,
            ply + 1
        );

        position.undo();

        if (score > bestScore) {
            bestScore = score;
        }

        alpha = Math.max(alpha, score);

        if (alpha >= beta) {
            break;
        }

    }

    return bestScore;

}

// =====================================
// AI MOVE
// =====================================

function findBestMove(depth) {

    const moves = game.moves({ verbose: true });

    let bestScore = -Infinity;
    let bestMoves = [];

    for (const move of moves) {

        game.move(move);

        const score = -negamax(
            game,
            depth - 1,
            -Infinity,
            Infinity
        );

        game.undo();

        if (score > bestScore) {

            bestScore = score;
            bestMoves = [move];

        } else if (score === bestScore) {

            bestMoves.push(move);

        }

    }

    if (bestMoves.length === 0) {
        return null;
    }

    return bestMoves[
        Math.floor(Math.random() * bestMoves.length)
    ];

}

function makeAIMove() {

    if (!gameActive || game.isGameOver()) {
        updateStatus();
        return;
    }

    thinking = true;

    const depth = Number(difficulty.value);

    window.setTimeout(() => {

        if (!gameActive || game.isGameOver()) {
            thinking = false;
            updateStatus();
            return;
        }

        const bestMove = findBestMove(depth);

        if (bestMove) {

            const move = game.move(bestMove);

            lastMove = {
                from: move.from,
                to: move.to
            };

        }

        thinking = false;

        selectedSquare = null;
        legalMoves = [];

        renderBoard();
        updateStatus();

        if (!game.isGameOver()) {
            gameMessage.textContent = "Sua vez de jogar.";
        }

    }, 120);

}

// =====================================
// GAME STATUS
// =====================================

function updateStatus() {

    if (game.isCheckmate()) {

        gameActive = false;

        const winner = game.turn() === humanColor
            ? "A MÁQUINA VENCEU!"
            : "VOCÊ VENCEU!";

        turnInfo.textContent = "FIM DE JOGO";
        gameStatus.textContent = "XEQUE-MATE";

        gameMessage.textContent = winner;

        return;

    }

    if (game.isDraw()) {

        gameActive = false;

        turnInfo.textContent = "FIM DE JOGO";
        gameStatus.textContent = "EMPATE";

        gameMessage.textContent = "A partida terminou empatada.";

        return;

    }

    if (game.isCheck()) {

        gameStatus.textContent = "XEQUE!";

    } else {

        gameStatus.textContent = "PARTIDA EM ANDAMENTO";

    }

    if (game.turn() === humanColor) {

        turnInfo.textContent = "SUA VEZ";

    } else {

        turnInfo.textContent = "VEZ DA MÁQUINA";

    }

}

console.log("[GOTH MASK] Chess system initialized.");