import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { applyRoll, createGameState, finalizePendingSkip, getValidMoves, movePiece, rollDice } from '../game/engine';
import { getPieceCoord } from '../game/path';
import { GAME_STATUS } from '../game/constants';
import { getGameById, subscribeToGame, updateGameState } from '../services/gameService';
import { useAudioControls } from '../ui/AudioProvider';

function resolvePlayerKey(game, userId) {
  if (!game || !userId) {
    return null;
  }

  const columnMatch =
    ['player1', 'player2', 'player3', 'player4'].find((playerKey) => game[`${playerKey}_id`] === userId) || null;

  if (columnMatch) {
    return columnMatch;
  }

  return (
    Object.entries(game.game_state?.players || {}).find(([, player]) => player.userId === userId)?.[0] || null
  );
}

export function useGame(gameId, profile, options = {}) {
  const { playCoinMove, playDiceRoll } = useAudioControls();
  const localMode = gameId === 'local';
  const requestedMode = options.mode || 'classic';
  const requestedPlayerCount = Number(options.playerCount) || 4;
  const requestedPlayerSetup = Array.isArray(options.playerSetup) ? options.playerSetup : [];
  const requestedRematchKey = options.rematchKey || '';
  const localSetupKey = `${requestedMode}-${requestedPlayerCount}-${requestedPlayerSetup.join('|')}-${requestedRematchKey}`;
  const buildLocalState = useCallback(() => {
    const orderedGuests =
      requestedPlayerCount === 2
        ? [
            ['player1', { username: requestedPlayerSetup[0] === 'bot' ? 'Bot Red' : 'Guest Red' }],
            ['player2', { username: requestedPlayerSetup[1] === 'bot' ? 'Bot Green' : 'Guest Green' }],
          ]
        : requestedPlayerCount === 3
          ? [
              ['player1', { username: requestedPlayerSetup[0] === 'bot' ? 'Bot Red' : 'Guest Red' }],
              ['player2', { username: requestedPlayerSetup[1] === 'bot' ? 'Bot Green' : 'Guest Green' }],
              ['player3', { username: requestedPlayerSetup[2] === 'bot' ? 'Bot Blue' : 'Guest Blue' }],
            ]
          : [
              ['player1', { username: requestedPlayerSetup[0] === 'bot' ? 'Bot Red' : 'Guest Red' }],
              ['player3', { username: requestedPlayerSetup[1] === 'bot' ? 'Bot Blue' : 'Guest Blue' }],
              ['player2', { username: requestedPlayerSetup[2] === 'bot' ? 'Bot Green' : 'Guest Green' }],
              ['player4', { username: requestedPlayerSetup[3] === 'bot' ? 'Bot Yellow' : 'Guest Yellow' }],
          ];

    return {
      ...createGameState(Object.fromEntries(orderedGuests), {
        mode: requestedMode,
        playerCount: requestedPlayerCount,
      }),
      playerTypes: Object.fromEntries(
        orderedGuests.map(([playerKey], index) => [playerKey, requestedPlayerSetup[index] === 'bot' ? 'bot' : 'human']),
      ),
      status: GAME_STATUS.ACTIVE,
    };
  }, [requestedMode, requestedPlayerCount, requestedPlayerSetup]);
  const [gameRecord, setGameRecord] = useState(null);
  const [state, setState] = useState(() => {
    if (!localMode) {
      return createGameState();
    }
    return buildLocalState();
  });
  const [loading, setLoading] = useState(!localMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const appliedLocalSetupKey = useRef(localSetupKey);
  const botTimerRef = useRef(null);
  const stateRef = useRef(state);
  const incomingAnimationKeyRef = useRef(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    if (!localMode || appliedLocalSetupKey.current === localSetupKey) {
      return;
    }

    appliedLocalSetupKey.current = localSetupKey;
    setState(buildLocalState());
  }, [localMode, localSetupKey, buildLocalState]);

  const animateIncomingMove = useCallback(async (fromState, nextState, stepDelay = 210) => {
    const move = nextState?.lastMove;
    if (!move?.pieceId || !move.playerKey) {
      incomingAnimationKeyRef.current = null;
      setState(nextState);
      return;
    }

    const movingPlayerKey = move.playerKey;
    const movingPieceIndex =
      fromState.players?.[movingPlayerKey]?.pieces?.findIndex((piece) => piece.id === move.pieceId) ?? -1;
    const startPiece = fromState.players?.[movingPlayerKey]?.pieces?.[movingPieceIndex];
    const endPiece = nextState.players?.[movingPlayerKey]?.pieces?.[movingPieceIndex];

    if (movingPieceIndex < 0 || !startPiece || !endPiece) {
      incomingAnimationKeyRef.current = null;
      setState(nextState);
      return;
    }

    const firstVisibleIndex = Math.max(0, startPiece.index + 1);
    const lastVisibleIndex = endPiece.zone === 'home' ? endPiece.index - 1 : endPiece.index;

    if (lastVisibleIndex < firstVisibleIndex) {
      incomingAnimationKeyRef.current = null;
      setState(nextState);
      return;
    }

    for (let step = firstVisibleIndex; step <= lastVisibleIndex; step += 1) {
      const interimState =
        typeof structuredClone === 'function'
          ? structuredClone(fromState)
          : JSON.parse(JSON.stringify(fromState));
      interimState.players[movingPlayerKey].pieces[movingPieceIndex].zone = 'path';
      interimState.players[movingPlayerKey].pieces[movingPieceIndex].stage = 'path';
      interimState.players[movingPlayerKey].pieces[movingPieceIndex].state = 'path';
      interimState.players[movingPlayerKey].pieces[movingPieceIndex].index = step;
      interimState.lastMove = {
        ...(nextState.lastMove || {}),
        to: getPieceCoord(interimState.players[movingPlayerKey].pieces[movingPieceIndex], movingPlayerKey),
      };
      setState(interimState);
      playCoinMove();
      await new Promise((resolve) => setTimeout(resolve, stepDelay));
    }

    setState(nextState);
    incomingAnimationKeyRef.current = null;
  }, [playCoinMove]);

  useEffect(() => {
    if (!gameId || localMode) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;

    async function loadGame() {
      setLoading(true);
      setError('');

      try {
        const record = await getGameById(gameId);
        if (!mounted || !record) {
          if (mounted) {
            setLoading(false);
          }
          return;
        }

        setGameRecord(record);
        setState(record.game_state || createGameState());
      } catch (err) {
        if (mounted) {
          setError(err.message || 'Failed to load match.');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadGame();

    const unsubscribe = subscribeToGame(gameId, (record) => {
      if (!mounted || !record) {
        return;
      }

      setGameRecord(record);
      const nextState = record.game_state || createGameState();
      const previousState = stateRef.current;
      const nextMoveKey = nextState?.lastMove?.pieceId
        ? `${nextState.lastMove.pieceId}:${nextState.lastMove?.to?.x ?? 'x'},${nextState.lastMove?.to?.y ?? 'y'}:${nextState.lastMove?.rollValue ?? 'r'}`
        : null;

      if (nextMoveKey && incomingAnimationKeyRef.current === nextMoveKey) {
        return;
      }

      if (
        previousState?.players &&
        nextState?.lastMove?.pieceId &&
        previousState.lastMove?.pieceId !== nextState.lastMove.pieceId
      ) {
        incomingAnimationKeyRef.current = nextMoveKey;
        animateIncomingMove(previousState, nextState, nextState.mode === 'sprint' ? 190 : 230).catch(() => {
          incomingAnimationKeyRef.current = null;
          setState(nextState);
        });
        return;
      }

      setState(nextState);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [animateIncomingMove, gameId, localMode]);

  const playerKey = useMemo(
    () => (localMode ? state.currentTurn : resolvePlayerKey(gameRecord, profile?.id)),
    [gameRecord, localMode, profile?.id, state.currentTurn],
  );
  const playerIndex = useMemo(() => state.playerOrder?.indexOf(playerKey), [playerKey, state.playerOrder]);
  const currentPlayerType = useMemo(
    () => state.playerTypes?.[state.currentTurn] || 'human',
    [state.currentTurn, state.playerTypes],
  );
  const isMyTurn = currentPlayerType !== 'bot' && (localMode ? true : playerKey === state.currentTurn);
  const controlsBots = useMemo(
    () => localMode || (!localMode && Boolean(profile?.id) && gameRecord?.player1_id === profile.id),
    [gameRecord?.player1_id, localMode, profile?.id],
  );
  const validMoves = useMemo(() => {
    const currentPlayerIndex = state.playerOrder?.indexOf(state.currentTurn) ?? -1;

    if (currentPlayerIndex < 0 || !state.currentRoll) {
      return [];
    }

    const validPieceIndexes = getValidMoves(state, currentPlayerIndex, state.currentRoll);
    const currentPlayer = state.players[state.currentTurn];

    return validPieceIndexes
      .map((pieceIndex) => currentPlayer?.pieces?.[pieceIndex]?.id)
      .filter(Boolean);
  }, [state]);

  const persistState = useCallback(
    async (nextState) => {
      if (localMode) {
        setState(nextState);
        return;
      }

      if (!gameId || !profile?.id) {
        return;
      }

      const updatedRecord = await updateGameState(gameId, nextState, profile.id);
      setGameRecord(updatedRecord);
      setState(updatedRecord.game_state || nextState);
    },
    [gameId, localMode, profile?.id],
  );

  const animateLocalMove = useCallback(
    async (rolledState, playerIndexToMove, pieceIndex, stepDelay = 240) => {
      if (!localMode) {
        await persistState(movePiece(rolledState, playerIndexToMove, pieceIndex, rolledState.currentRoll));
        return;
      }

      const finalState = movePiece(rolledState, playerIndexToMove, pieceIndex, rolledState.currentRoll);
      const movingPlayerKey = rolledState.currentTurn;
      const startPiece = rolledState.players[movingPlayerKey]?.pieces?.[pieceIndex];
      const endPiece = finalState.players[movingPlayerKey]?.pieces?.[pieceIndex];

      if (!startPiece || !endPiece) {
        await persistState(finalState);
        return;
      }

      const firstVisibleIndex = Math.max(0, startPiece.index + 1);
      const lastVisibleIndex = endPiece.zone === 'home' ? endPiece.index - 1 : endPiece.index;

      for (let step = firstVisibleIndex; step <= lastVisibleIndex; step += 1) {
        const interimState = typeof structuredClone === 'function'
          ? structuredClone(rolledState)
          : JSON.parse(JSON.stringify(rolledState));
        interimState.players[movingPlayerKey].pieces[pieceIndex].zone = 'path';
        interimState.players[movingPlayerKey].pieces[pieceIndex].stage = 'path';
        interimState.players[movingPlayerKey].pieces[pieceIndex].state = 'path';
        interimState.players[movingPlayerKey].pieces[pieceIndex].index = step;
        interimState.lastMove = {
          ...(rolledState.lastMove || {}),
          playerKey: movingPlayerKey,
          pieceId: interimState.players[movingPlayerKey].pieces[pieceIndex].id,
          to: interimState.lastMove?.to,
        };
        interimState.lastMove.to = getPieceCoord(interimState.players[movingPlayerKey].pieces[pieceIndex], movingPlayerKey);
        setState(interimState);
        playCoinMove();
        await new Promise((resolve) => setTimeout(resolve, stepDelay));
      }

      await persistState(finalState);
    },
    [localMode, persistState, playCoinMove],
  );

  const roll = useCallback(async () => {
    if (!isMyTurn || busy || state.status === GAME_STATUS.FINISHED || state.currentRoll) {
      return;
    }

    setBusy(true);
    setError('');

    try {
      const value = rollDice();
      const nextState = applyRoll(state, value, playerIndex);
      await persistState(nextState);
      if (nextState.pendingSkip) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        await persistState(finalizePendingSkip(nextState));
        return;
      }

      if (nextState.mode === 'sprint' && nextState.currentRoll) {
        const currentPlayerIndex = nextState.playerOrder?.indexOf(nextState.currentTurn) ?? -1;
        const autoMoves = currentPlayerIndex >= 0 ? getValidMoves(nextState, currentPlayerIndex, nextState.currentRoll) : [];

        if (autoMoves.length === 1) {
          await new Promise((resolve) => setTimeout(resolve, 550));
          await animateLocalMove(nextState, currentPlayerIndex, autoMoves[0], 180);
        }
      }
    } catch (err) {
      setError(err.message || 'Unable to roll the rods.');
    } finally {
      setBusy(false);
    }
  }, [animateLocalMove, busy, isMyTurn, persistState, playerIndex, state]);

  const selectPiece = useCallback(async (pieceId) => {
    if (!isMyTurn || busy || !state.currentRoll) {
      return;
    }

    setBusy(true);
    setError('');

    try {
      const selectedPieceIndex = state.players[playerKey]?.pieces?.findIndex((piece) => piece.id === pieceId) ?? -1;
      await animateLocalMove(state, playerIndex, selectedPieceIndex, state.mode === 'sprint' ? 180 : 210);
    } catch (err) {
      setError(err.message || 'Unable to move the selected piece.');
    } finally {
      setBusy(false);
    }
  }, [animateLocalMove, busy, isMyTurn, playerIndex, playerKey, state]);

  useEffect(() => {
    const botTurnIndex = state.playerOrder?.indexOf(state.currentTurn) ?? -1;

    if (!controlsBots || currentPlayerType !== 'bot' || busy || state.status === GAME_STATUS.FINISHED || botTurnIndex < 0) {
      return undefined;
    }

    botTimerRef.current = window.setTimeout(async () => {
      setBusy(true);
      setError('');

      try {
        if (!state.currentRoll) {
          const value = rollDice();
          playDiceRoll();
          const rolledState = applyRoll(state, value, botTurnIndex);
          await persistState(rolledState);

          if (rolledState.pendingSkip) {
            await new Promise((resolve) => setTimeout(resolve, 1200));
            await persistState(finalizePendingSkip(rolledState));
            return;
          }

          await new Promise((resolve) => setTimeout(resolve, 1350));
          const botMoves = getValidMoves(
            rolledState,
            rolledState.playerOrder?.indexOf(rolledState.currentTurn) ?? -1,
            rolledState.currentRoll,
          );

          if (!botMoves.length) {
            return;
          }

          const randomMove = botMoves[Math.floor(Math.random() * botMoves.length)];
          const currentTurnIndex = rolledState.playerOrder?.indexOf(rolledState.currentTurn) ?? -1;

          await animateLocalMove(rolledState, currentTurnIndex, randomMove, rolledState.mode === 'sprint' ? 190 : 230);
          return;
        }

        const botMoves = getValidMoves(state, botTurnIndex, state.currentRoll);
        if (!botMoves.length) {
          return;
        }

        await new Promise((resolve) => setTimeout(resolve, 1250));
        const randomMove = botMoves[Math.floor(Math.random() * botMoves.length)];
        await animateLocalMove(state, botTurnIndex, randomMove, state.mode === 'sprint' ? 190 : 230);
      } catch (err) {
        setError(err.message || 'Bot was unable to move.');
      } finally {
        setBusy(false);
      }
    }, 700);

    return () => {
      if (botTimerRef.current) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [animateLocalMove, busy, controlsBots, currentPlayerType, persistState, state]);

  return {
    gameRecord,
    state,
    playerKey,
    isMyTurn,
    localMode,
    validMoves,
    loading,
    busy,
    error,
    roll,
    selectPiece,
  };
}
