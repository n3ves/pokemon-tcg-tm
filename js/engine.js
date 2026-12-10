// Resolve a divisão de um tournament player a partir do cadastro global (G.players)
// Fonte única de verdade: G.players[gid].division
function resolveDiv(tp) {
  if (typeof G !== 'undefined' && G.players) {
    const pid = tp.gid || tp.playerId;
    const gp = pid ? G.players.find(x => x.playerId === pid || x.id === pid) : null;
    if (gp && gp.division) return gp.division;
  }
  // imports antigos gravavam no singular (Junior/Senior/Master)
  const legado = { Junior:'Juniors', Senior:'Seniors', Master:'Masters' };
  return legado[tp.division] || tp.division || 'Masters';
}

// Enriquece o array de players de um torneio com a divisão atual do cadastro
function resolvePlayers(players) {
  return players.map(p => ({ ...p, division: resolveDiv(p) }));
}

'use strict';
// ─── Stats engine ────────────────────────────────────────────
// Motor de estatísticas: OWP, OOWP, standings

function calcStats(pid, rounds) {
  let w=0, l=0, t=0;
  for (const rnd of rounds) {
    for (const p of rnd.pairings) {
      if (p.result === null || p.result === undefined) continue;
      if (p.p2 === 'BYE' && p.p1 === pid) { w++; continue; }
      const is1 = p.p1 === pid, is2 = p.p2 === pid;
      if (!is1 && !is2) continue;
      if (p.result === R.TIE)                              { t++; }
      else if (p.result === R.DL)                          { l++; }
      else if ((p.result===R.P1&&is1)||(p.result===R.P2&&is2)) { w++; }
      else                                                 { l++; }
    }
  }
  const mp = w*3+t, gp = w+l+t, wr = gp > 0 ? w/gp : 0;
  return { w, l, t, mp, gp, wr };
}
function getOpps(pid, rounds) {
  const o = [];
  for (const rnd of rounds)
    for (const p of rnd.pairings) {
      if (p.p2 === 'BYE') continue;
      if (p.p1 === pid) o.push(p.p2);
      else if (p.p2 === pid) o.push(p.p1);
    }
  return o;
}
function buildOppMap(rounds) {
  const m = new Map();
  for (const rnd of rounds)
    for (const p of rnd.pairings) {
      // Só conta pareamentos com resultado — ignora rodadas não finalizadas
      // (evita que pares de rodadas regeradas contaminem o histórico)
      if (p.result === null || p.result === undefined) continue;
      if (p.p2 === 'BYE') continue;
      if (!m.has(p.p1)) m.set(p.p1, new Set());
      if (!m.has(p.p2)) m.set(p.p2, new Set());
      m.get(p.p1).add(p.p2);
      m.get(p.p2).add(p.p1);
    }
  return m;
}
// Count how many times player was P1 (went first)
function p1Count(pid, rounds) {
  let c = 0;
  for (const rnd of rounds)
    for (const p of rnd.pairings)
      if (p.p1 === pid && !p.isBye) c++;
  return c;
}
// Win% para cálculo de OWP — fórmula confirmada contra TOM:
// • BYE vale 0.5 vitória (não 1.0) e conta no denominador
// • Empate vale 0.5 vitória
// • WP = (W_real + 0.5*BYE + 0.5*T) / total_rounds
// • Floor 25%, sem cap superior para jogadores ativos
// • Dropped: cap 75%
function winPctForOWP(pid, rounds, players) {
  let w = 0, l = 0, t = 0, bye = 0;
  for (const rnd of rounds) {
    for (const p of rnd.pairings) {
      if (p.result === null || p.result === undefined) continue;
      if (p.p2 === 'BYE' && p.p1 === pid) { bye++; continue; }
      const is1 = p.p1 === pid, is2 = p.p2 === pid;
      if (!is1 && !is2) continue;
      if      (p.result === R.TIE)                                    t++;
      else if (p.result === R.DL)                                     l++;
      else if ((p.result===R.P1&&is1)||(p.result===R.P2&&is2))       w++;
      else                                                             l++;
    }
  }
  const total = w + l + t + bye;
  if (!total) return 0.25;
  const isDropped = players?.find(p => p.id === pid)?.dropped || false;
  const pts = w + 0.5 * bye + 0.5 * t;
  const raw = pts / total;
  return isDropped
    ? Math.min(0.75, Math.max(0.25, raw))
    : Math.max(0.25, raw);
}
function owp(pid, rounds, players) {
  const o = getOpps(pid, rounds);
  if (!o.length) return 0;
  return o.map(id => winPctForOWP(id, rounds, players)).reduce((a,b)=>a+b,0) / o.length;
}
function oowp(pid, rounds, players) {
  const o = getOpps(pid, rounds);
  if (!o.length) return 0;
  return o.map(id => owp(id, rounds, players)).reduce((a,b)=>a+b,0) / o.length;
}
function getStandings(players, rounds, divFilter) {
  players = resolvePlayers(players);
  const list = players
    .filter(p => !p.dq && (!divFilter || p.division === divFilter))
    .map(p => {
      // Ensure name is always populated — fall back to global player DB by gid
      const resolvedName = p.name
        || G.players?.find(x=>x.id===p.gid)?.name
        || (p.playerId && G.players?.find(x=>x.playerId===p.playerId)?.name)
        || '?';
      return {
        ...p,
        name: resolvedName,
        ...calcStats(p.id, rounds),
        owp:  owp(p.id, rounds, players),
        oowp: oowp(p.id, rounds, players),
      };
    });

  list.sort((a,b) => {
    if (b.mp  !== a.mp)  return b.mp  - a.mp;   // 1. Match points
    if (b.owp !== a.owp) return b.owp - a.owp;   // 2. OWP
    if (b.oowp!== a.oowp)return b.oowp- a.oowp;  // 3. OOWP

    // 4. Head-to-head (regra 5.5.1.1 — só quando exatamente 2 empatados)
    const tied = list.filter(p =>
      p.mp===a.mp && p.owp===a.owp && p.oowp===a.oowp);
    if (tied.length === 2) {
      const oppMap = buildOppMap(rounds);
      const played = oppMap.get(a.id)?.has(b.id);
      if (played) {
        // Quem ganhou o confronto direto?
        for (const rnd of rounds) {
          for (const pair of rnd.pairings) {
            if ((pair.p1===a.id&&pair.p2===b.id)||(pair.p1===b.id&&pair.p2===a.id)) {
              if ((pair.result===R.P1&&pair.p1===b.id)||(pair.result===R.P2&&pair.p2===b.id)) return 1;
              if ((pair.result===R.P1&&pair.p1===a.id)||(pair.result===R.P2&&pair.p2===a.id)) return -1;
            }
          }
        }
      }
    }
    return a.name.localeCompare(b.name); // fallback alfabético
  });
  return list;
}

/* ═══════════════════════════════════════════════════════════════
   SWISS ALGORITHM — Official Pokémon TCG Rules
   ---------------------------------------------------------------
   Rules implemented:
   1. Sort by match points (desc); randomise within same score
   2. BYE → lowest ranked who hasn't had one (or lowest overall)
   3. Group by score; float bottom of group to next if odd
   4. Within group: pair 1st-available vs next-available
   5. Rematch avoidance via backtracking (try all permutations
      within group before allowing rematch)
   6. P1 (going first) balanced: player with fewer P1s gets it;
      if equal, randomise
   7. All randomisation is seeded and reproducible
═══════════════════════════════════════════════════════════════ */
function generateSwiss(tournament) {
  tournament.players = resolvePlayers(tournament.players);
  const { players, rounds, settings } = tournament;
  const log = [];
  const roundNum = rounds.length + 1;
  // Recalcula hadBye dinamicamente a partir do histórico de rodadas
  // Não confia no campo t.players[].hadBye (pode estar desatualizado)
  const hadByeSet = new Set();
  for (const rnd of rounds) {
    for (const p of rnd.pairings) {
      if (p.isBye && p.p1) hadByeSet.add(p.p1);
    }
  }
  players.forEach(p => { p.hadBye = hadByeSet.has(p.id); });


  const seedVal = settings.seed
    ? (Number(settings.seed) + roundNum * 1009) >>> 0
    : (Date.now() + roundNum * 1009) >>> 0;
  const rng = makeRNG(seedVal);

  log.push(`${'═'.repeat(56)}`);
  log.push(`RODADA ${roundNum}  |  Seed: ${seedVal}`);
  log.push(`${'═'.repeat(56)}`);

  const active = players.filter(p => !p.dropped && !p.dq);
  log.push(`Jogadores ativos: ${active.length}`);
  const oppMap = buildOppMap(rounds);

  let allPairings = [];
  let tableNum   = 1;

  if (settings.separateDivisions) {
    // ── Age Modified (regra 5.2.1): divisão com < 6 jogadores
    // é mesclada com a divisão adjacente para pareamento.
    // Standings e top cut continuam separados por divisão.
    const MIN_DIV = 6;
    const divPools = {};
    for (const div of DIVS) divPools[div] = active.filter(p => p.division === div);

    // Age-Combined cascading (regra 5.2.1):
    // Jr < 6 → merge Jr+Sr; se Jr+Sr < 6 → merge tudo com Masters
    // Sr < 6 (mas Jr >= 6) → Sr merge com Masters
    // Só Masters < 6 → Masters merge com Sr
    const Jr = divPools['Juniors'], Sr = divPools['Seniors'], Ma = divPools['Masters'];

    if (Jr.length > 0 && Jr.length < MIN_DIV) {
      // Merge Jr → Sr
      log.push(`⚠ Age Combined: Juniors (${Jr.length}) + Seniors`);
      divPools['Seniors'] = [...Sr, ...Jr];
      divPools['Juniors'] = [];
      if (divPools['Seniors'].length < MIN_DIV) {
        // Still < 6: merge Jr+Sr → Masters
        log.push(`⚠ Age Combined: Jr+Sr (${divPools['Seniors'].length}) + Masters`);
        divPools['Masters'] = [...Ma, ...divPools['Seniors']];
        divPools['Seniors'] = [];
      }
    } else if (Sr.length > 0 && Sr.length < MIN_DIV) {
      // Sr < 6 but Jr >= 6: merge Sr → Masters
      log.push(`⚠ Age Combined: Seniors (${Sr.length}) + Masters`);
      divPools['Masters'] = [...Ma, ...Sr];
      divPools['Seniors'] = [];
    } else if (Ma.length > 0 && Ma.length < MIN_DIV && Sr.length >= MIN_DIV) {
      // Only Masters < 6: merge Masters → Seniors
      log.push(`⚠ Age Combined: Masters (${Ma.length}) + Seniors`);
      divPools['Seniors'] = [...Sr, ...Ma];
      divPools['Masters'] = [];
    }

    // Detecta se houve merge para o log
    const merged = divPools['Masters'].some(p => p.division !== 'Masters') ||
                   divPools['Seniors'].some(p => p.division !== 'Seniors');
    for (const div of DIVS) {
      if (!divPools[div].length) continue;
      const mixed = divPools[div].some(p => p.division !== div);
      const label = mixed
        ? `${div.toUpperCase()} + Age Combined (${divPools[div].length} jogadores)`
        : `${div.toUpperCase()} (${divPools[div].length} jogadores)`;
      log.push(`\n── ${label} ──`);
      const { pairs, divLog } = pairGroup(divPools[div], rounds, oppMap, rng, roundNum, log);
      log.push(...divLog);
      for (const p of pairs) if (!p.isBye) p.table = tableNum++;
      allPairings.push(...pairs);
    }
  } else {
    log.push(`\n── FIELD (${active.length} jogadores) ──`);
    const { pairs, divLog } = pairGroup(active, rounds, oppMap, rng, roundNum, log);
    log.push(...divLog);
    for (const p of pairs) if (!p.isBye) p.table = tableNum++;
    allPairings.push(...pairs);
  }

  allPairings.forEach(p => {
    p.id = p.id || uid();
    if (p.result === undefined) p.result = null;
    p.judgeNote = p.judgeNote || null;
  });

  // Validação: máximo 1 BYE por rodada (ou 1 por divisão se separadas)
  const byePairings = allPairings.filter(p => p.isBye);
  if (!settings.separateDivisions && byePairings.length > 1) {
    log.push(`⚠ ERRO: ${byePairings.length} BYEs gerados em 1 rodada — apenas 1 permitido`);
  }

  log.push(`\n${'─'.repeat(40)}`);
  log.push(`Mesas: ${tableNum-1}  |  Byes: ${byePairings.length}`);

  return { pairings: allPairings, log, seed: seedVal };
}

function pairGroup(players, rounds, oppMap, rng, roundNum, parentLog) {
  const divLog = [];

  // Enrich with stats + P1 count for balancing
  const pool = players.map(p => ({
    ...p,
    ...calcStats(p.id, rounds),
    p1c: p1Count(p.id, rounds),
  }));

  // ── BYE ASSIGNMENT ──────────────────────────────────────
  let byePlayer = null;
  if (pool.length % 2 === 1) {
    // BYE — regra 5.6.1:
    // 1. Candidatos: quem ainda não recebeu BYE
    // 2. Pior record (menor MP)
    // 3. Empate em MP → menor OWP%
    // 4. Empate em OWP → menor OOWP%
    // 5. Empate em tudo → aleatório (RNG seeded)
    // 6. Se todos já tiveram BYE → mesma lógica sem restrição de hadBye
    const noBye    = pool.filter(p => !p.hadBye);
    const pool4bye = noBye.length > 0 ? noBye : pool;
    const oppMap4bye = buildOppMap(rounds);
    // Enrich with OWP/OOWP for tiebreaking
    const enriched = pool4bye.map(p => ({
      ...p,
      _owp:  owp(p.id, rounds, pool),
      _oowp: oowp(p.id, rounds, pool),
    }));
    // Sort: worst first (ascending MP, then ascending OWP, then ascending OOWP)
    enriched.sort((a,b) =>
      a.mp    - b.mp    ||   // 1. menor MP
      a._owp  - b._owp  ||   // 2. menor OWP%
      a._oowp - b._oowp ||   // 3. menor OOWP%
      rng() - 0.5             // 4. aleatório
    );
    byePlayer = enriched[0];
    byePlayer.hadBye = true; // marca imediatamente para não receber 2º BYE
    const pi = pool.findIndex(p => p.id === byePlayer.id);
    pool.splice(pi, 1);
    const byeNote = noBye.length === 0 ? ' ⚠ todos já tiveram BYE' : '';
    divLog.push(`BYE → ${byePlayer.name}  (${byePlayer.mp}pts, OWP=${(byePlayer._owp*100).toFixed(1)}%, hadBye=true)${byeNote}`);
  }

  // ── GROUP BY MATCH POINTS ───────────────────────────────
  const scoreMap = new Map();
  for (const p of pool) {
    if (!scoreMap.has(p.mp)) scoreMap.set(p.mp, []);
    scoreMap.get(p.mp).push(p);
  }
  const scores = [...scoreMap.keys()].sort((a,b) => b-a);

  // Dentro de cada grupo de pontuação:
  // Masters shuffled primeiro → Jr/Sr ao final (low seed, pareiam com pior Masters)
  for (const sc of scores) {
    const g = scoreMap.get(sc);
    const masters = shuffle(g.filter(p => p.division === 'Masters'), rng);
    const others  = shuffle(g.filter(p => p.division !== 'Masters'), rng);
    scoreMap.set(sc, [...masters, ...others]);
    divLog.push(`Grupo ${sc}pts [${scoreMap.get(sc).map(p=>p.name).join(', ')}]`);
  }

  // ── PAIR GROUPS WITH GLOBAL BACKTRACKING ────────────────
  // Se os grupos inferiores ficarem sem par válido,
  // faz backtracking global com todos os jogadores.
  const allPairs = [];
  let floaters   = [];

  for (const sc of scores) {
    const group = [...floaters, ...scoreMap.get(sc)];
    floaters = [];
    const { pairs, leftover } = pairWithBacktrack(group, oppMap, rng, divLog);
    allPairs.push(...pairs);
    floaters = leftover;
  }

  // Tenta parear floaters residuais entre si
  if (floaters.length >= 2) {
    const { pairs: fp, leftover: fl2 } = pairWithBacktrack(floaters, oppMap, rng, divLog);
    allPairs.push(...fp);
    floaters = fl2;
  }

  // Ainda sobrou? Backtracking global — desconsidera grupos e repara tudo
  if (floaters.length >= 2) {
    divLog.push(`⚠ Backtracking global: ${floaters.map(p=>p.name).join(',')} sem par — recalculando...`);
    allPairs.length = 0;
    const activePlayers = pool.filter(p => !byePlayer || p.id !== byePlayer.id);
    const globalResult  = backtrack(activePlayers, oppMap, []);
    if (globalResult && globalResult.leftover.length === 0) {
      allPairs.push(...globalResult.pairs);
      divLog.push('  Solução global: ' + globalResult.pairs.map(p => {
        const n1 = activePlayers.find(x=>x.id===p.p1)?.name||'?';
        const n2 = activePlayers.find(x=>x.id===p.p2)?.name||'?';
        return n1+' × '+n2;
      }).join(' | '));
      floaters = [];
    } else {
      (globalResult?.leftover || floaters).forEach(p => {
        divLog.push(`⚠ Sem par válido: ${p.name} → BYE extra`);
        allPairs.push({ id: uid(), p1: p.id, p2: 'BYE', result: R.BYE, isBye: true, table: null });
      });
      if (globalResult) allPairs.push(...globalResult.pairs);
      floaters = [];
    }
  } else if (floaters.length === 1) {
    divLog.push(`⚠ Float sem par: ${floaters[0].name} → BYE extra`);
    allPairs.push({ id: uid(), p1: floaters[0].id, p2: 'BYE', result: R.BYE, isBye: true, table: null });
    floaters = [];
  }

  // ── P1/P2 BALANCE ───────────────────────────────────────
  for (const pair of allPairs) {
    if (pair.isBye) continue;
    const aP1c = pool.find(p=>p.id===pair.p1)?.p1c ?? 0;
    const bP1c = pool.find(p=>p.id===pair.p2)?.p1c ?? 0;
    // Player with fewer P1s goes first; if equal → random
    if (aP1c > bP1c || (aP1c === bP1c && rng() < 0.5)) {
      [pair.p1, pair.p2] = [pair.p2, pair.p1];
    }
  }

  // Add BYE pairing last
  if (byePlayer) {
    allPairs.push({ id: uid(), p1: byePlayer.id, p2: 'BYE', result: R.BYE, isBye: true, table: null });
  }

  return { pairs: allPairs, divLog };
}

/* Backtracking pairer:
   Tries all permutations within a group to find a pairing with
   zero rematches. Falls back to minimum-rematch if impossible.
   For large groups uses greedy with swap-retry (performance). */
function pairWithBacktrack(group, oppMap, rng, divLog) {
  if (group.length === 0) return { pairs: [], leftover: [] };
  if (group.length === 1) return { pairs: [], leftover: group };

  // Grupos ≤ 10: backtracking estrito (zero rematches garantido ou flutua)
  if (group.length <= 10) {
    const result = backtrack(group, oppMap, []);
    if (result) {
      result.pairs.forEach(p => {
        const nameA = group.find(x=>x.id===p.p1)?.name||'?';
        const nameB = group.find(x=>x.id===p.p2)?.name||'?';
        divLog.push(`  ${nameA} × ${nameB}`);
      });
      return { pairs: result.pairs, leftover: result.leftover };
    }
  }

  // Grupos grandes: greedy estrito (sem rematch)
  return greedyPair(group, oppMap, rng, divLog);
}

// Backtracking estrito — tenta TODAS as combinações e retorna a que tem MENOS leftovers.
// Com 0 leftovers retorna imediatamente (solução ótima encontrada).
function backtrack(pool, oppMap, pairs) {
  if (pool.length === 0) return { pairs, leftover: [] };
  if (pool.length === 1) return { pairs, leftover: pool };

  const first     = pool[0];
  const rest      = pool.slice(1);
  const firstOpps = oppMap.get(first.id) || new Set();

  let best = null;

  for (let i = 0; i < rest.length; i++) {
    const partner = rest[i];
    if (firstOpps.has(partner.id)) continue;
    const newPool = rest.filter((_,j) => j !== i);
    const newPair = { id: uid(), p1: first.id, p2: partner.id, result: null, isBye: false, table: null };
    const result  = backtrack(newPool, oppMap, [...pairs, newPair]);
    if (!result) continue;
    if (result.leftover.length === 0) return result; // perfeito — para imediatamente
    if (!best || result.leftover.length < best.leftover.length) best = result;
  }

  // Tenta também flutuar first e ver se o resto emparelha melhor
  const floatResult = backtrack(rest, oppMap, pairs);
  if (floatResult) {
    const withFloat = { pairs: floatResult.pairs, leftover: [first, ...floatResult.leftover] };
    if (!best || withFloat.leftover.length < best.leftover.length) best = withFloat;
  }

  return best || { pairs, leftover: pool };
}

function greedyPair(group, oppMap, rng, divLog) {
  const pairs = [], leftover = [];
  const used  = new Set();

  for (let i = 0; i < group.length; i++) {
    if (used.has(group[i].id)) continue;
    const p1    = group[i];
    const p1opp = oppMap.get(p1.id) || new Set();
    let partner = null;

    // Try clean match first
    for (let j = i+1; j < group.length; j++) {
      if (!used.has(group[j].id) && !p1opp.has(group[j].id)) { partner = group[j]; break; }
    }
    // Sem par válido → deixa flotar, nunca força rematch

    if (partner) {
      used.add(p1.id); used.add(partner.id);
      pairs.push({ id: uid(), p1: p1.id, p2: partner.id, result: null, isBye: false, table: null });
      divLog.push(`  ${p1.name} × ${partner.name}`);
    } else {
      leftover.push(p1);
      divLog.push(`  Float↓: ${p1.name}`);
    }
  }
  return { pairs, leftover };
}

// ─── Swiss algorithm + Top Cut ───────────────────────────────
// Algoritmo Swiss oficial Pokémon TCG + Top Cut



function generateSwiss(tournament) {
  tournament.players = resolvePlayers(tournament.players);
  const { players, rounds, settings } = tournament;
  const log = [];
  const roundNum = rounds.length + 1;
  // Recalcula hadBye dinamicamente a partir do histórico de rodadas
  // Não confia no campo t.players[].hadBye (pode estar desatualizado)
  const hadByeSet = new Set();
  for (const rnd of rounds) {
    for (const p of rnd.pairings) {
      if (p.isBye && p.p1) hadByeSet.add(p.p1);
    }
  }
  players.forEach(p => { p.hadBye = hadByeSet.has(p.id); });


  const seedVal = settings.seed
    ? (Number(settings.seed) + roundNum * 1009) >>> 0
    : (Date.now() + roundNum * 1009) >>> 0;
  const rng = makeRNG(seedVal);

  log.push(`${'═'.repeat(56)}`);
  log.push(`RODADA ${roundNum}  |  Seed: ${seedVal}`);
  log.push(`${'═'.repeat(56)}`);

  const active = players.filter(p => !p.dropped && !p.dq);
  log.push(`Jogadores ativos: ${active.length}`);
  const oppMap = buildOppMap(rounds);

  let allPairings = [];
  let tableNum   = 1;

  if (settings.separateDivisions) {
    // ── Age Modified (regra 5.2.1): divisão com < 6 jogadores
    // é mesclada com a divisão adjacente para pareamento.
    // Standings e top cut continuam separados por divisão.
    const MIN_DIV = 6;
    const divPools = {};
    for (const div of DIVS) divPools[div] = active.filter(p => p.division === div);

    // Age-Combined cascading (regra 5.2.1):
    // Jr < 6 → merge Jr+Sr; se Jr+Sr < 6 → merge tudo com Masters
    // Sr < 6 (mas Jr >= 6) → Sr merge com Masters
    // Só Masters < 6 → Masters merge com Sr
    const Jr = divPools['Juniors'], Sr = divPools['Seniors'], Ma = divPools['Masters'];

    if (Jr.length > 0 && Jr.length < MIN_DIV) {
      // Merge Jr → Sr
      log.push(`⚠ Age Combined: Juniors (${Jr.length}) + Seniors`);
      divPools['Seniors'] = [...Sr, ...Jr];
      divPools['Juniors'] = [];
      if (divPools['Seniors'].length < MIN_DIV) {
        // Still < 6: merge Jr+Sr → Masters
        log.push(`⚠ Age Combined: Jr+Sr (${divPools['Seniors'].length}) + Masters`);
        divPools['Masters'] = [...Ma, ...divPools['Seniors']];
        divPools['Seniors'] = [];
      }
    } else if (Sr.length > 0 && Sr.length < MIN_DIV) {
      // Sr < 6 but Jr >= 6: merge Sr → Masters
      log.push(`⚠ Age Combined: Seniors (${Sr.length}) + Masters`);
      divPools['Masters'] = [...Ma, ...Sr];
      divPools['Seniors'] = [];
    } else if (Ma.length > 0 && Ma.length < MIN_DIV && Sr.length >= MIN_DIV) {
      // Only Masters < 6: merge Masters → Seniors
      log.push(`⚠ Age Combined: Masters (${Ma.length}) + Seniors`);
      divPools['Seniors'] = [...Sr, ...Ma];
      divPools['Masters'] = [];
    }

    // Detecta se houve merge para o log
    const merged = divPools['Masters'].some(p => p.division !== 'Masters') ||
                   divPools['Seniors'].some(p => p.division !== 'Seniors');
    for (const div of DIVS) {
      if (!divPools[div].length) continue;
      const mixed = divPools[div].some(p => p.division !== div);
      const label = mixed
        ? `${div.toUpperCase()} + Age Combined (${divPools[div].length} jogadores)`
        : `${div.toUpperCase()} (${divPools[div].length} jogadores)`;
      log.push(`\n── ${label} ──`);
      const { pairs, divLog } = pairGroup(divPools[div], rounds, oppMap, rng, roundNum, log);
      log.push(...divLog);
      for (const p of pairs) if (!p.isBye) p.table = tableNum++;
      allPairings.push(...pairs);
    }
  } else {
    log.push(`\n── FIELD (${active.length} jogadores) ──`);
    const { pairs, divLog } = pairGroup(active, rounds, oppMap, rng, roundNum, log);
    log.push(...divLog);
    for (const p of pairs) if (!p.isBye) p.table = tableNum++;
    allPairings.push(...pairs);
  }

  allPairings.forEach(p => {
    p.id = p.id || uid();
    if (p.result === undefined) p.result = null;
    p.judgeNote = p.judgeNote || null;
  });

  // Validação: máximo 1 BYE por rodada (ou 1 por divisão se separadas)
  const byePairings = allPairings.filter(p => p.isBye);
  if (!settings.separateDivisions && byePairings.length > 1) {
    log.push(`⚠ ERRO: ${byePairings.length} BYEs gerados em 1 rodada — apenas 1 permitido`);
  }

  log.push(`\n${'─'.repeat(40)}`);
  log.push(`Mesas: ${tableNum-1}  |  Byes: ${byePairings.length}`);

  return { pairings: allPairings, log, seed: seedVal };
}

function pairGroup(players, rounds, oppMap, rng, roundNum, parentLog) {
  const divLog = [];

  // Enrich with stats + P1 count for balancing
  const pool = players.map(p => ({
    ...p,
    ...calcStats(p.id, rounds),
    p1c: p1Count(p.id, rounds),
  }));

  // ── BYE ASSIGNMENT ──────────────────────────────────────
  let byePlayer = null;
  if (pool.length % 2 === 1) {
    // BYE — regra 5.6.1:
    // 1. Candidatos: quem ainda não recebeu BYE
    // 2. Pior record (menor MP)
    // 3. Empate em MP → menor OWP%
    // 4. Empate em OWP → menor OOWP%
    // 5. Empate em tudo → aleatório (RNG seeded)
    // 6. Se todos já tiveram BYE → mesma lógica sem restrição de hadBye
    const noBye    = pool.filter(p => !p.hadBye);
    const pool4bye = noBye.length > 0 ? noBye : pool;
    const oppMap4bye = buildOppMap(rounds);
    // Enrich with OWP/OOWP for tiebreaking
    const enriched = pool4bye.map(p => ({
      ...p,
      _owp:  owp(p.id, rounds, pool),
      _oowp: oowp(p.id, rounds, pool),
    }));
    // Sort: worst first (ascending MP, then ascending OWP, then ascending OOWP)
    enriched.sort((a,b) =>
      a.mp    - b.mp    ||   // 1. menor MP
      a._owp  - b._owp  ||   // 2. menor OWP%
      a._oowp - b._oowp ||   // 3. menor OOWP%
      rng() - 0.5             // 4. aleatório
    );
    byePlayer = enriched[0];
    byePlayer.hadBye = true; // marca imediatamente para não receber 2º BYE
    const pi = pool.findIndex(p => p.id === byePlayer.id);
    pool.splice(pi, 1);
    const byeNote = noBye.length === 0 ? ' ⚠ todos já tiveram BYE' : '';
    divLog.push(`BYE → ${byePlayer.name}  (${byePlayer.mp}pts, OWP=${(byePlayer._owp*100).toFixed(1)}%, hadBye=true)${byeNote}`);
  }

  // ── GROUP BY MATCH POINTS ───────────────────────────────
  const scoreMap = new Map();
  for (const p of pool) {
    if (!scoreMap.has(p.mp)) scoreMap.set(p.mp, []);
    scoreMap.get(p.mp).push(p);
  }
  const scores = [...scoreMap.keys()].sort((a,b) => b-a);

  // Dentro de cada grupo de pontuação:
  // Masters shuffled primeiro → Jr/Sr ao final (low seed, pareiam com pior Masters)
  for (const sc of scores) {
    const g = scoreMap.get(sc);
    const masters = shuffle(g.filter(p => p.division === 'Masters'), rng);
    const others  = shuffle(g.filter(p => p.division !== 'Masters'), rng);
    scoreMap.set(sc, [...masters, ...others]);
    divLog.push(`Grupo ${sc}pts [${scoreMap.get(sc).map(p=>p.name).join(', ')}]`);
  }

  // ── PAIR GROUPS WITH GLOBAL BACKTRACKING ────────────────
  // Se os grupos inferiores ficarem sem par válido,
  // faz backtracking global com todos os jogadores.
  const allPairs = [];
  let floaters   = [];

  for (const sc of scores) {
    const group = [...floaters, ...scoreMap.get(sc)];
    floaters = [];
    const { pairs, leftover } = pairWithBacktrack(group, oppMap, rng, divLog);
    allPairs.push(...pairs);
    floaters = leftover;
  }

  // Tenta parear floaters residuais entre si
  if (floaters.length >= 2) {
    const { pairs: fp, leftover: fl2 } = pairWithBacktrack(floaters, oppMap, rng, divLog);
    allPairs.push(...fp);
    floaters = fl2;
  }

  // Ainda sobrou? Backtracking global — desconsidera grupos e repara tudo
  if (floaters.length >= 2) {
    divLog.push(`⚠ Backtracking global: ${floaters.map(p=>p.name).join(',')} sem par — recalculando...`);
    allPairs.length = 0;
    const activePlayers = pool.filter(p => !byePlayer || p.id !== byePlayer.id);
    const globalResult  = backtrack(activePlayers, oppMap, []);
    if (globalResult && globalResult.leftover.length === 0) {
      allPairs.push(...globalResult.pairs);
      divLog.push('  Solução global: ' + globalResult.pairs.map(p => {
        const n1 = activePlayers.find(x=>x.id===p.p1)?.name||'?';
        const n2 = activePlayers.find(x=>x.id===p.p2)?.name||'?';
        return n1+' × '+n2;
      }).join(' | '));
      floaters = [];
    } else {
      (globalResult?.leftover || floaters).forEach(p => {
        divLog.push(`⚠ Sem par válido: ${p.name} → BYE extra`);
        allPairs.push({ id: uid(), p1: p.id, p2: 'BYE', result: R.BYE, isBye: true, table: null });
      });
      if (globalResult) allPairs.push(...globalResult.pairs);
      floaters = [];
    }
  } else if (floaters.length === 1) {
    divLog.push(`⚠ Float sem par: ${floaters[0].name} → BYE extra`);
    allPairs.push({ id: uid(), p1: floaters[0].id, p2: 'BYE', result: R.BYE, isBye: true, table: null });
    floaters = [];
  }

  // ── P1/P2 BALANCE ───────────────────────────────────────
  for (const pair of allPairs) {
    if (pair.isBye) continue;
    const aP1c = pool.find(p=>p.id===pair.p1)?.p1c ?? 0;
    const bP1c = pool.find(p=>p.id===pair.p2)?.p1c ?? 0;
    // Player with fewer P1s goes first; if equal → random
    if (aP1c > bP1c || (aP1c === bP1c && rng() < 0.5)) {
      [pair.p1, pair.p2] = [pair.p2, pair.p1];
    }
  }

  // Add BYE pairing last
  if (byePlayer) {
    allPairs.push({ id: uid(), p1: byePlayer.id, p2: 'BYE', result: R.BYE, isBye: true, table: null });
  }

  return { pairs: allPairs, divLog };
}

/* Backtracking pairer:
   Tries all permutations within a group to find a pairing with
   zero rematches. Falls back to minimum-rematch if impossible.
   For large groups uses greedy with swap-retry (performance). */
function pairWithBacktrack(group, oppMap, rng, divLog) {
  if (group.length === 0) return { pairs: [], leftover: [] };
  if (group.length === 1) return { pairs: [], leftover: group };

  // Grupos ≤ 10: backtracking estrito (zero rematches garantido ou flutua)
  if (group.length <= 10) {
    const result = backtrack(group, oppMap, []);
    if (result) {
      result.pairs.forEach(p => {
        const nameA = group.find(x=>x.id===p.p1)?.name||'?';
        const nameB = group.find(x=>x.id===p.p2)?.name||'?';
        divLog.push(`  ${nameA} × ${nameB}`);
      });
      return { pairs: result.pairs, leftover: result.leftover };
    }
  }

  // Grupos grandes: greedy estrito (sem rematch)
  return greedyPair(group, oppMap, rng, divLog);
}

// Backtracking estrito — tenta TODAS as combinações e retorna a que tem MENOS leftovers.
// Com 0 leftovers retorna imediatamente (solução ótima encontrada).
function backtrack(pool, oppMap, pairs) {
  if (pool.length === 0) return { pairs, leftover: [] };
  if (pool.length === 1) return { pairs, leftover: pool };

  const first     = pool[0];
  const rest      = pool.slice(1);
  const firstOpps = oppMap.get(first.id) || new Set();

  let best = null;

  for (let i = 0; i < rest.length; i++) {
    const partner = rest[i];
    if (firstOpps.has(partner.id)) continue;
    const newPool = rest.filter((_,j) => j !== i);
    const newPair = { id: uid(), p1: first.id, p2: partner.id, result: null, isBye: false, table: null };
    const result  = backtrack(newPool, oppMap, [...pairs, newPair]);
    if (!result) continue;
    if (result.leftover.length === 0) return result; // perfeito — para imediatamente
    if (!best || result.leftover.length < best.leftover.length) best = result;
  }

  // Tenta também flutuar first e ver se o resto emparelha melhor
  const floatResult = backtrack(rest, oppMap, pairs);
  if (floatResult) {
    const withFloat = { pairs: floatResult.pairs, leftover: [first, ...floatResult.leftover] };
    if (!best || withFloat.leftover.length < best.leftover.length) best = withFloat;
  }

  return best || { pairs, leftover: pool };
}

function greedyPair(group, oppMap, rng, divLog) {
  const pairs = [], leftover = [];
  const used  = new Set();

  for (let i = 0; i < group.length; i++) {
    if (used.has(group[i].id)) continue;
    const p1    = group[i];
    const p1opp = oppMap.get(p1.id) || new Set();
    let partner = null;

    // Try clean match first
    for (let j = i+1; j < group.length; j++) {
      if (!used.has(group[j].id) && !p1opp.has(group[j].id)) { partner = group[j]; break; }
    }
    // Sem par válido → deixa flotar, nunca força rematch

    if (partner) {
      used.add(p1.id); used.add(partner.id);
      pairs.push({ id: uid(), p1: p1.id, p2: partner.id, result: null, isBye: false, table: null });
      divLog.push(`  ${p1.name} × ${partner.name}`);
    } else {
      leftover.push(p1);
      divLog.push(`  Float↓: ${p1.name}`);
    }
  }
  return { pairs, leftover };
}

/* ═══════════════════════════════════════════════════════════════
   TOP CUT — Official seeding 1v(n), 2v(n-1), etc.
═══════════════════════════════════════════════════════════════ */

function buildTopCut(standings, cutSize) {
  const cut = standings.slice(0, cutSize);
  const matches = [];
  for (let i = 0; i < Math.floor(cutSize/2); i++) {
    matches.push({
      id: uid(), seed1: i+1, seed2: cutSize-i,
      p1: { ...cut[i] }, p2: { ...cut[cutSize-1-i] }, winner: null,
    });
  }
  return [{ round: 1, matches }];
}
function advanceBracket(bracket) {
  const last = bracket[bracket.length-1];
  if (last.matches.length === 1) return null;
  const winners = last.matches.map(m => m.winner==='p1' ? m.p1 : m.p2);
  const next = [];
  for (let i = 0; i < winners.length; i+=2)
    if (i+1 < winners.length)
      next.push({ id: uid(), p1: winners[i], p2: winners[i+1], winner: null, seed1: null, seed2: null });
  return [...bracket, { round: bracket.length+1, matches: next }];
}

// ─── TDF import/export ───────────────────────────────────────
// TDF Engine — import/export formato oficial TOM





function parseTDF(xmlStr) {
  const parser = new DOMParser();
  const doc    = parser.parseFromString(xmlStr, 'application/xml');
  const err    = doc.querySelector('parsererror');
  if (err) throw new Error('XML inválido: ' + err.textContent.slice(0,120));

  // ── Tournament metadata ──────────────────────────────────
  const dataEl   = doc.querySelector('data');
  const name        = dataEl?.querySelector('name')?.textContent?.trim()    || 'Torneio Importado';
  const sanctionedId= dataEl?.querySelector('id')?.textContent?.trim()      || '';
  const city        = dataEl?.querySelector('city')?.textContent?.trim()    || '';
  const state       = dataEl?.querySelector('state')?.textContent?.trim()   || '';
  const orgEl    = dataEl?.querySelector('organizer');
  const orgName  = orgEl?.getAttribute('name')                           || '';
  const orgPopId = orgEl?.getAttribute('popid')                          || '';
  const timerMin = parseInt(dataEl?.querySelector('roundtime')?.textContent||'50') || 50;
  const dateRaw  = dataEl?.querySelector('startdate')?.textContent?.trim() || '';
  const date     = tdfDateToISO(dateRaw);
  const mode     = doc.querySelector('tournament')?.getAttribute('mode')?.toLowerCase() || 'custom';

  // ── Players ──────────────────────────────────────────────
  // userid → { internalId, playerId, name, birthDate, division }
  const uidMap = new Map();

  for (const pel of doc.querySelectorAll('players > player')) {
    const userId    = pel.getAttribute('userid') || uid();
    const firstName = pel.querySelector('firstname')?.textContent?.trim() || '';
    const lastName  = pel.querySelector('lastname')?.textContent?.trim()  || '';
    const bdRaw     = pel.querySelector('birthdate')?.textContent?.trim() || '';
    // TDF has 02/27/YYYY — store only the year
    const birthYear = bdRaw ? String(extractYear(tdfDateToISO(bdRaw))||'') : '';
    const division  = inferDiv(birthYear);
    const fullName  = [firstName, lastName].filter(Boolean).join(' ');

    uidMap.set(userId, {
      id:       uid(),
      gid:      null,
      playerId: userId,
      name:     fullName,
      division,
      birthDate: birthYear,
      dropped:  false,
      dq:       false,
      hadBye:   false,
    });
  }

  // Vincula ao cadastro global:
  // 1ª prioridade: playerId exato
  // 2ª prioridade: nome normalizado, MAS só se o cadastro NÃO tem playerId
  //   (evita falso match quando há dois jogadores com nome parecido e playerIds diferentes)
  const claimedGids = new Set();
  for (const tp of uidMap.values()) {
    if (!tp.playerId) continue;
    const tpPid = String(tp.playerId).trim();

    // Tentativa 1: match exato por playerId
    let gp = G.players.find(p =>
      !claimedGids.has(p.id) &&
      p.playerId &&
      String(p.playerId).trim() === tpPid
    );

    // Tentativa 2: match por nome se o cadastro não tem playerId ainda
    if (!gp) {
      gp = G.players.find(p =>
        !claimedGids.has(p.id) &&
        !p.playerId &&
        norm(p.name) === norm(tp.name)
      );
    }

    if (gp) {
      claimedGids.add(gp.id);
      // Preenche playerId no cadastro se estava vazio
      if (!gp.playerId && tp.playerId) gp.playerId = tp.playerId;
      tp.gid      = gp.playerId || gp.id;
      tp.name     = gp.name || tp.name;
      tp.division = gp.division;
    }
  }

  // ── Auto-create global players for unlinked TDF players ──
  const _newGPs = []; // track so importTDF can save them
  for (const tp of uidMap.values()) {
    if (tp.gid) continue; // already linked
    const newGP = {
      id:        uid(),
      createdAt: Date.now(),
      name:      tp.name,
      nickname:  '',
      playerId:  tp.playerId || '',
      birthDate: tp.birthDate || '',
      division:  tp.division,
      city:      '', state:    '', contact: '', notes: 'Importado via TDF',
    };
    if (typeof G !== 'undefined' && G.players) G.players.push(newGP);
    tp.gid    = newGP.playerId || newGP.id;  // use playerId as universal key
    _newGPs.push(newGP);
  }

  // ── Override division from <pods> category ───────────────
  // The pod category is authoritative for division assignment
  for (const podEl of doc.querySelectorAll('pods > pod')) {
    const cat = parseInt(podEl.getAttribute('category') ?? '2');
    const div = TDF_CAT_DIV[cat] || 'Masters';
    for (const pEl of podEl.querySelectorAll('subgroups player')) {
      const uid2 = pEl.getAttribute('userid');
      const tp = uidMap.get(uid2);
      if (tp) tp.division = div;
    }
  }

  // ── Rounds ───────────────────────────────────────────────
  // Collect all rounds across all pods (deduplicate by number)
  const roundMap = new Map(); // number → { number, pairings[], ... }

  for (const podEl of doc.querySelectorAll('pods > pod')) {
    for (const rndEl of podEl.querySelectorAll('rounds > round')) {
      const number = parseInt(rndEl.getAttribute('number'));
      if (!roundMap.has(number)) {
        roundMap.set(number, {
          id:        uid(),
          number,
          pairings:  [],
          pairingLog:[],
          timestamp: Date.now(),
        });
      }
      const rnd = roundMap.get(number);

      for (const mEl of rndEl.querySelectorAll('matches > match')) {
        const outcomeAttr = parseInt(mEl.getAttribute('outcome') ?? '0');
        const tableNum    = parseInt(mEl.querySelector('tablenumber')?.textContent || '0') || null;

        // outcome=5 → BYE com <player userid="X"/> (sem player1/player2)
        const isByeOutcome = outcomeAttr === 5;
        const singlePlayer = mEl.querySelector(':scope > player');

        const p1UserId = isByeOutcome
          ? singlePlayer?.getAttribute('userid')
          : mEl.querySelector('player1')?.getAttribute('userid');
        const p2UserId = isByeOutcome
          ? null
          : mEl.querySelector('player2')?.getAttribute('userid');

        const tp1 = p1UserId ? uidMap.get(p1UserId) : null;
        const tp2 = p2UserId ? uidMap.get(p2UserId) : null;
        if (!tp1) continue;

        const isBye  = isByeOutcome || !tp2;
        const result = isBye ? R.BYE : (TDF_OUT_TO_R[outcomeAttr] || null);

        rnd.pairings.push({
          id:        uid(),
          p1:        tp1.id,
          p2:        isBye ? 'BYE' : tp2.id,
          table:     tableNum,
          result,
          isBye,
          
          judgeNote: null,
        });
      }
    }
  }

  const rounds = [...roundMap.values()].sort((a,b) => a.number - b.number);

  // ── Mark had_bye from rounds ─────────────────────────────
  const players = [...uidMap.values()];
  for (const rnd of rounds) {
    for (const p of rnd.pairings) {
      if (p.isBye) {
        const pl = players.find(x => x.id === p.p1);
        if (pl) pl.hadBye = true;
      }
    }
  }

  // ── Dropped players (from <standings type="dnf">) ────────
  for (const dnfEl of doc.querySelectorAll('standings pod[type="dnf"] player')) {
    const userId = dnfEl.getAttribute('id');
    const tp = userId ? uidMap.get(userId) : null;
    if (tp) tp.dropped = true;
  }

  // ── Determine status ─────────────────────────────────────
  const tdfStage   = parseInt(doc.querySelector('tournament')?.getAttribute('stage') || '0');
  const hasResults = rounds.some(r => r.pairings.some(p => p.result !== null));
  const allDone    = rounds.length > 0 && rounds.every(r => r.pairings.every(p => p.result !== null));
  const status     = (tdfStage >= 5 || allDone) ? 'finished' : hasResults ? 'rounds' : 'registration';

  const totalRounds = rounds.length || 3;

  return {
    _newGPsCount: _newGPs.length,  // players auto-created in parseTDF
    id:           uid(),
    createdAt:    Date.now(),
    name,
    city,
    state,
    date,
    mode:         'custom',
    sanctionedId,
    status,
    currentRound: rounds.length,
    players,
    rounds,
    topBracket:   null,
    settings: {
      totalRounds,
      topCutSize:        0,
      timerMinutes:      timerMin,
      seed:              '',
      separateDivisions: true,
      standingsByDiv:    true,
      debugMode:         false,
      // preserve organizer info
      organizerName:  orgName,
      organizerPopId: orgPopId,
    },
    _timer:   timerMin * 60,
    _timerOn: false,
  };
}

function generateTDF(t) {
  const X  = escXML;
  const ln = [];          // output lines
  const ts = nowTdfTs();

  // ── Helper: get userId for a tournament-player ───────────
  function getUserId(tp) {
    const pid = tp.gid || tp.playerId;
    const gp = pid ? G.players.find(x => x.playerId === pid || x.id === pid) : null;
    return tp.playerId || gp?.playerId || String(tp.id).slice(0,6).toUpperCase();
  }

  // ── Build userId→tp lookup ───────────────────────────────
  const tpById = new Map(t.players.map(p => [p.id, p]));

  // ── Organizer ────────────────────────────────────────────
  // Organizer: comes from the venue linked to this tournament
  const venue      = G.venues?.find(v => v.id === t.venueId);
  const orgName    = venue?.organizerName  || t.settings.organizerName  || '';
  const orgPopId   = venue?.organizerPopId || t.settings.organizerPopId || '';
  const orgCountry = t.settings.organizerCountry || 'Brazil';

  // ── Determine tournament-level stage ────────────────────
  const tStage = t.status === 'finished' ? 5 : t.status === 'rounds' ? 3 : 1;

  ln.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  ln.push(`<tournament type="2" stage="${tStage}" version="1.74" gametype="TRADING_CARD_GAME" mode="CUSTOM">`);
  ln.push(`\t<data>`);
  ln.push(`\t\t<name>${X(t.name)}</name>`);
  ln.push(`\t\t<id>${X(t.sanctionedId||'')}</id>`);
  ln.push(`\t\t<city>${X(t.city||(typeof venueCityState==='function'?venueCityState(t.venueId).city:''))}</city>`);
  ln.push(`\t\t<state>${X(t.state||(typeof venueCityState==='function'?venueCityState(t.venueId).state:''))}</state>`);
  ln.push(`\t\t<country>${X(orgCountry)}</country>`);
  ln.push(`\t\t<roundtime>${t.settings.timerMinutes||50}</roundtime>`);
  ln.push(`\t\t<finalsroundtime>75</finalsroundtime>`);
  ln.push(`\t\t<organizer popid="${X(orgPopId)}" name="${X(orgName)}"/>`);
  ln.push(`\t\t<startdate>${isoToTdfDate(t.date)}</startdate>`);
  ln.push(`\t\t<lessswiss>false</lessswiss>`);
  ln.push(`\t\t<autotablenumber>true</autotablenumber>`);
  ln.push(`\t\t<overflowtablestart>1</overflowtablestart>`);
  ln.push(`\t</data>`);
  ln.push(`\t<timeelapsed>0</timeelapsed>`);

  // ── Players ──────────────────────────────────────────────
  ln.push(`\t<players>`);
  for (const tp of t.players) {
    const gp        = G.players.find(x => x.id === tp.gid);
    const birthDate = gp?.birthDate || tp.birthDate || '';
    const nameParts = tp.name.trim().split(/\s+/);
    const firstName = nameParts[0]  || '';
    const lastName  = nameParts.slice(1).join(' ') || '';
    const userId    = getUserId(tp);
    const bdTdf     = yearToTdfBirth(birthDate);

    ln.push(`\t\t<player userid="${X(userId)}">`);
    ln.push(`\t\t\t<firstname>${X(firstName)}</firstname>`);
    ln.push(`\t\t\t<lastname>${X(lastName)}</lastname>`);
    ln.push(`\t\t\t<birthdate>${bdTdf}</birthdate>`);
    ln.push(`\t\t\t<starter>true</starter>`);
    ln.push(`\t\t\t<creationdate>${ts}</creationdate>`);
    ln.push(`\t\t\t<lastmodifieddate>${ts}</lastmodifieddate>`);
    ln.push(`\t\t</player>`);
  }
  ln.push(`\t</players>`);

  // ── Pods — one per division (only non-empty) ─────────────
  ln.push(`\t<pods>`);
  for (const div of DIVS) {
    const dp = t.players.filter(p => p.division === div);
    if (!dp.length) continue;
    const cat = TDF_DIV_CAT[div];
    const dpIdSet = new Set(dp.map(p => p.id));

    ln.push(`\t\t<pod category="${cat}" stage="0">`);
    ln.push(`\t\t\t<poddata>`);
    ln.push(`\t\t\t\t<startingtable>1</startingtable>`);
    ln.push(`\t\t\t\t<playoff3rd4th>false</playoff3rd4th>`);
    ln.push(`\t\t\t\t<subgroupcount>1</subgroupcount>`);
    ln.push(`\t\t\t</poddata>`);
    ln.push(`\t\t\t<subgroups>`);
    ln.push(`\t\t\t\t<subgroup number="1">`);
    ln.push(`\t\t\t\t\t<players>`);
    for (const tp of dp)
      ln.push(`\t\t\t\t\t\t<player userid="${X(getUserId(tp))}" />`);
    ln.push(`\t\t\t\t\t</players>`);
    ln.push(`\t\t\t\t</subgroup>`);
    ln.push(`\t\t\t</subgroups>`);

    // ── Rounds for this division ─────────────────────────
    ln.push(`\t\t\t<rounds>`);
    for (const rnd of t.rounds) {
      // Only include pairings where at least one player is in this division
      const divPairings = rnd.pairings.filter(p =>
        dpIdSet.has(p.p1) || (p.p2 !== 'BYE' && dpIdSet.has(p.p2))
      );
      if (!divPairings.length) continue;

      const isLastRound = rnd.number === t.rounds.length;
      const rndStage    = isLastRound ? 8 : 6;

      ln.push(`\t\t\t\t<round number="${rnd.number}" type="2" stage="${rndStage}" >`);
      ln.push(`\t\t\t\t\t<timeleft>2997</timeleft>`);
      ln.push(`\t\t\t\t\t<matches>`);

      for (const pair of divPairings) {
        if (pair.isBye) continue; // BYEs don't appear as matches in TDF
        const tp1 = tpById.get(pair.p1);
        const tp2 = tpById.get(pair.p2);
        if (!tp1 || !tp2) continue;

        const outcome = TDF_R_TO_OUT[pair.result] ?? 1;

        ln.push(`\t\t\t\t\t\t<match outcome="${outcome}">`);
        ln.push(`\t\t\t\t\t\t\t<player1 userid="${X(getUserId(tp1))}"/>`);
        ln.push(`\t\t\t\t\t\t\t<player2 userid="${X(getUserId(tp2))}"/>`);
        ln.push(`\t\t\t\t\t\t\t<timestamp>${ts}</timestamp>`);
        ln.push(`\t\t\t\t\t\t\t<tablenumber>${pair.table||1}</tablenumber>`);
        ln.push(`\t\t\t\t\t\t</match>`);
      }

      ln.push(`\t\t\t\t\t</matches>`);
      ln.push(`\t\t\t\t</round>`);
    }
    ln.push(`\t\t\t</rounds>`);
    ln.push(`\t\t</pod>`);
  }
  ln.push(`\t</pods>`);

  // ── Standings ────────────────────────────────────────────
  ln.push(`\t<standings>`);
  for (const div of DIVS) {
    const cat      = TDF_DIV_CAT[div];
    const divStand = getStandings(t.players, t.rounds, div);
    const dropped  = t.players.filter(p => p.division===div && p.dropped);

    // Finished (completed, not dropped)
    ln.push(`\t\t<pod category="${cat}" type="finished">`);
    divStand.filter(p => !p.dropped).forEach((p, i) => {
      ln.push(`\t\t\t<player id="${X(getUserId(p))}" place="${i+1}" />`);
    });
    ln.push(`\t\t</pod>`);

    // DNF (dropped / did not finish)
    ln.push(`\t\t<pod category="${cat}" type="dnf">`);
    dropped.forEach(p => {
      ln.push(`\t\t\t<player id="${X(getUserId(p))}" />`);
    });
    ln.push(`\t\t</pod>`);
  }
  ln.push(`\t</standings>`);

  // ── Finals options ───────────────────────────────────────
  ln.push(`\t<finalsoptions>`);
  for (const div of DIVS) {
    const dp = t.players.filter(p => p.division === div);
    if (!dp.length) continue;
    const cat = TDF_DIV_CAT[div];
    ln.push(`\t\t<categorycut key="${cat}">`);
    ln.push(`\t\t\t<options><value>${t.settings.topCutSize||0}</value></options>`);
    ln.push(`\t\t\t<cut>${t.settings.topCutSize||0}</cut>`);
    ln.push(`\t\t\t<playercount>${dp.filter(p=>!p.dropped).length}</playercount>`);
    ln.push(`\t\t\t<paired3rd4th>false</paired3rd4th>`);
    ln.push(`\t\t</categorycut>`);
  }
  ln.push(`\t</finalsoptions>`);
  ln.push(`</tournament>`);

  return ln.join('\n');
}

/* ── UI wrappers ─────────────────────────────────────────── */
function exportTDF(id) {
  const t = G.tours.find(x=>x.id===id) || ct();
  if (!t) return;
  try {
    const xml      = generateTDF(t);
    const safeName = t.name.replace(/[^a-z0-9]/gi,'-').toLowerCase();
    blob(xml, `${safeName}-${t.date||'torneio'}.tdf`, 'application/xml');
    notify('TDF exportado com sucesso', 'ok');
  } catch(e) {
    notify('Erro ao gerar TDF: ' + e.message, 'err');
  }
}

function importTDF() {
  pick('.tdf,.xml', xmlStr => {
    try {
      const t = parseTDF(xmlStr);

      // Upsert global players from TDF:
      // 1. Already linked (gid set by parseTDF) → just sync any missing fields
      // 2. Not linked → try one more match, then create new
      let newPlayers = 0, updatedPlayers = 0;
      for (const tp of t.players) {
        if (tp.gid) {
          // Already linked — make sure playerId is synced back
          const gp = G.players.find(p => p.id === tp.gid);
          if (gp && tp.playerId && !gp.playerId) {
            gp.playerId  = tp.playerId;
            gp.birthDate = gp.birthDate || tp.birthDate;
            updatedPlayers++;
          }
          continue;
        }

        // Second attempt: match by playerId or norm(name)
        const exists = G.players.find(p =>
          (tp.playerId && p.playerId && p.playerId === tp.playerId) ||
          norm(p.name) === norm(tp.name)
        );

        if (exists) {
          tp.gid  = exists.id;
          tp.name = exists.name || tp.name;
          // Sync playerId if missing in DB
          if (tp.playerId && !exists.playerId) {
            exists.playerId  = tp.playerId;
            exists.birthDate = exists.birthDate || tp.birthDate;
            updatedPlayers++;
          }
        } else {
          // Create new global player from TDF data
          const gp = {
            id:        uid(),
            createdAt: Date.now(),
            name:      tp.name,
            nickname:  '',
            playerId:  tp.playerId || '',
            birthDate: tp.birthDate || '',
            division:  tp.division,
            city:      '',
            state:     '',
            contact:   '',
            notes:     'Importado via TDF',
          };
          G.players.push(gp);
          tp.gid = gp.id;
          newPlayers++;
        }
      }

      // Save players that were updated/created
      // Count total new players (from parseTDF auto-create + importTDF loop)
      const totalNew = (t._newGPsCount || 0) + newPlayers;
      delete t._newGPsCount;

      // Always save players — parseTDF may have created new ones
      DB.save(SK.PL, G.players);
      if (totalNew > 0 || updatedPlayers > 0) {
        SB.savePlayers(G.players).catch(e => console.warn('savePlayers:', e));
      }

      if (!G.tours.find(x => x.id === t.id)) G.tours.push(t);
      saveAll(t.id);

      const parts = [`TDF importado: ${t.players.length} jogadores, ${t.rounds.length} rodadas`];
      if (totalNew)       parts.push(`${totalNew} adicionado${totalNew!==1?'s':''} ao banco`);
      if (updatedPlayers) parts.push(`${updatedPlayers} Player ID${updatedPlayers!==1?'s':''} sincronizado${updatedPlayers!==1?'s':''}`);
      const msg = parts.join(' · ');
      notify(msg, 'ok');
      openTour(t.id);
    } catch(e) {
      notify('Erro ao importar TDF: ' + e.message, 'err');
      console.error(e);
    }
  });
}
