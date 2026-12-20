/**
 * A few lines of what each project prints when it runs, for the cards on
 * /projects (owner 2026-12-20: show the result before the build, as
 * freeCodeCamp does). Each was captured by running the lesson's "The whole
 * program" block on CPython 3, with typed answers echoed after their prompt
 * and the random module seeded, so the lines are real output, cut to at most
 * 8 lines ("..." marks where lines were left out). If a project program
 * changes, run it again and replace its lines here.
 */
export const PROJECT_PREVIEWS: Readonly<Record<string, string>> = {
  "project-guessing-game": "Your guess (1-20): 10\nLower\nYour guess (1-20): 5\nHigher\nYour guess (1-20): 8\nCorrect! You took 3 attempts.",
  "project-tip-calculator": "Bill: 48.60\nTip %: 15\nPeople: 3\n...\nTotal        55.89\nPerson 1     18.63\nPerson 2     18.63\nPerson 3     18.63",
  "project-todo-list": "(a)dd, (d)one, (r)emove, (s)how, (q)uit: a\nTitle: Buy milk\n...\n(a)dd, (d)one, (r)emove, (s)how, (q)uit: s\n\n1. [x] Buy milk\n2. [ ] Finish homework\n1 left",
  "project-word-stats": "Words: 17\nDifferent words: 11\nAverage length: 3.06\nLongest word: mind\nSentences: 4\nMost common:\n  the: 5\n...",
  "project-expense-tracker": "Rejected: bad date '2026-02-30'\nRejected: unknown category 'pets'\nRejected: amount must be positive, got -2.0\nLoaded 4 expenses from the file\nTotal: 65.75\nBy category:\n  food         20.75\n...",
  "project-bank-account": "Refused: only 3 withdrawals a month\nRefused: Ana can withdraw at most 30.00\nAna (Current)\n  deposit       50.00     50.00\n  withdraw     120.00    -70.00\nBen (Savings)\n  deposit      200.00    200.00\n...",
  "project-log-analyzer": "Requests: 5\nUnreadable lines: 1\n  200: 3\n  401: 1\n  500: 1\nServer error rate: 20%\nBusiest clients: 10.0.0.1, 10.0.0.2, 10.0.0.3\nSlowest paths: /api/items (1.25s), /login (0.12s), /about (0.031s)",
  "project-caesar-cipher": "Encrypted: Tlla tl ha aol whyr, huk iypun aol thw!\nDecrypted: Meet me at the park, and bring the map!\nBest shift found: 7\nCracked:   Meet me at the park, and bring the map!",
  "project-password-generator": "Password:   ?Su-QVHdyi62$? (85.2 bits)\nPassphrase: orbit-harbor-maple-harbor (12.0 bits with this 8-word list, 51.7 with 7,776 words)\n'Password1!': use at least 12 characters, it is a very common password\n'tiny': use at least 12 characters, add a digit, add a capital letter\n'Kettle-Sunset-42': looks fine",
};
