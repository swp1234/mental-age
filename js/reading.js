// Chooses the result text from what happened in one round.
// Same records in, same text keys out: no random picks, nothing stored or sent.
;(function () {
    const GAMES = ['memory', 'reaction', 'pattern', 'word', 'stroop', 'emotion', 'number'];
    const KINDS = { choose: ['pattern', 'word', 'stroop', 'emotion'], hold: ['memory', 'number'], tap: ['reaction'] };
    const EVEN = 20; // one missed square: the smallest step between two games
    const WIDE = 60;
    const NEAR = 15; // averages closer than this read as "about the same"

    const mean = list => list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
    const count = (list, test) => list.filter(test).length;

    // What happened in one game, as the last part of a play.* key.
    const OUTCOME = {
        memory: r => r.hits === 5 ? 'all' : r.hits === 4 ? 'one' : r.hits >= 2 ? 'some' : 'few',
        reaction: r => r.ms === null ? 'out' : r.early > 0 ? 'early' : r.ms < 300 ? 'fast' : r.ms < 500 ? 'mid' : 'slow',
        pattern: r => {
            const missed = count(r.rounds, x => !x.ok);
            if (missed > 1) return 'many';
            if (missed === 1) return 'one';
            return r.rounds.every(x => x.ms < 3000) ? 'quick' : 'slow';
        },
        word: r => {
            if (r.rounds.some(x => x.timeout)) return 'timeout';
            if (r.rounds.some(x => !x.ok)) return 'wrong';
            return r.rounds.every(x => x.ms < 2000) ? 'quick' : 'slow';
        },
        stroop: r => {
            if (r.rounds.some(x => x.trap)) return 'trap';
            if (r.rounds.some(x => !x.ok)) return 'wrong';
            return r.rounds.every(x => x.ms < 2000) ? 'quick' : 'slow';
        },
        emotion: r => ['many', 'many', 'one', 'all'][count(r.rounds, x => x.ok)],
        number: r => r.best === 7 ? 'all' : r.best >= 5 ? 'long' : r.best >= 3 ? 'short' : 'none'
    };

    // One tip for the lowest game, chosen by what went wrong in it.
    const TIP = {
        memory: () => 'memory_miss',
        reaction: o => o === 'early' || o === 'out' ? 'reaction_early' : 'reaction_slow',
        pattern: o => o === 'one' || o === 'many' ? 'pattern_wrong' : 'pattern_slow',
        word: o => o === 'timeout' || o === 'wrong' ? `word_${o}` : 'word_slow',
        stroop: o => o === 'trap' || o === 'wrong' ? `stroop_${o}` : 'stroop_slow',
        emotion: () => 'emotion_miss',
        number: o => o === 'long' || o === 'all' ? 'number_long' : 'number_short'
    };

    function readPace(records) {
        const rounds = [records.pattern, records.word, records.stroop].flatMap(r => r.rounds);
        const right = rounds.filter(x => x.ok);
        const wrong = rounds.filter(x => !x.ok && !x.timeout);
        const rightAvg = mean(right.map(x => x.ms));
        const wrongAvg = mean(wrong.map(x => x.ms));
        const timeouts = count(rounds, x => x.timeout);
        let key;
        if (!right.length) key = 'none';
        else if (!wrong.length) key = timeouts ? 'timeout' : rightAvg < 2000 ? 'fast' : 'calm';
        else if (wrongAvg <= rightAvg * 0.8) key = 'rushed';
        else if (wrongAvg >= rightAvg * 1.25) key = 'hesitant';
        else key = 'level';
        return { key, right: right.length, total: rounds.length, rightAvg, wrongAvg, timeouts };
    }

    function readFlow(scores, records) {
        const first = mean(scores.slice(0, 3));
        const last = mean(scores.slice(4));
        // Different games cannot show a change of speed, but the five color questions are one task.
        const ms = records.stroop.rounds.map(x => x.ms);
        const focusFirst = mean(ms.slice(0, 2));
        const focusLast = mean(ms.slice(3));
        return {
            key: last - first >= NEAR ? 'up' : first - last >= NEAR ? 'down' : 'level',
            first, last,
            focusKey: focusLast <= focusFirst * 0.8 ? 'faster' : focusLast >= focusFirst * 1.25 ? 'slower' : 'steady',
            focusFirst, focusLast
        };
    }

    function describe(scores, records) {
        const high = Math.max(...scores);
        const low = Math.min(...scores);
        const spread = high - low;
        const tops = GAMES.filter((g, i) => scores[i] === high);
        const lows = GAMES.filter((g, i) => scores[i] === low);
        const even = spread <= EVEN;

        const outcome = {};
        GAMES.forEach(g => { outcome[g] = OUTCOME[g](records[g]); });

        const kinds = {};
        Object.keys(KINDS).forEach(k => { kinds[k] = mean(KINDS[k].map(g => scores[GAMES.indexOf(g)])); });
        const order = Object.keys(kinds).sort((a, b) => kinds[b] - kinds[a]);
        const kind = kinds[order[0]] - kinds[order[2]] < NEAR ? 'level' : `${order[0]}_${order[2]}`;

        let title;
        if (low === 100) title = 'perfect';
        else if (even) title = mean(scores) >= 75 ? 'evenHigh' : mean(scores) >= 45 ? 'evenMid' : 'evenLow';
        else if (tops.length === 1) title = `top_${tops[0]}`;
        else if (lows.length === 1) title = `low_${lows[0]}`;
        else title = 'groups';

        // A long tie is only named here; its games are described one by one with the others.
        const told = even ? [] : [tops, lows].filter(list => list.length <= 2).flat();
        return {
            title,
            spread: spread === 0 ? 'same' : even ? 'even' : spread < WIDE ? 'middle' : 'wide',
            kind: spread === 0 ? null : kind,
            high, low, even, tops, lows, outcome, kinds,
            others: GAMES.filter(g => !told.includes(g)),
            pace: readPace(records),
            flow: readFlow(scores, records),
            tip: low === 100 ? { key: 'perfect', game: null } : { key: TIP[lows[0]](outcome[lows[0]]), game: lows[0] }
        };
    }

    window.BrainReading = { GAMES, describe };
})();
