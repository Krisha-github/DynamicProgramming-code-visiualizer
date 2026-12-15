# DP Lens

Find the input that breaks your dynamic programming solution, then watch why.

![DP Lens showing an input that breaks a House Robber solution](docs/screenshot.png)

## Features
- **Check my solution:** paste a problem link and your Python. DP Lens runs it on edge cases, random
  inputs and large inputs, shrinks any failure, names common wrong ideas, and lets you watch your run.
  Hints (state, choices, base cases) and the correct solution stay hidden until you ask.
- **17 built-in problems:** 11 from LeetCode, 4 from the AtCoder Educational DP contest, 2 from Codeforces.
  Any other problem works if you paste a correct solution. LeetCode, AtCoder, Codeforces and CodeChef
  links are recognised.
- Light and dark themes.
- **Visualise code:** run your own recursive Python on your own input, in the browser.
- Recursion tree that replays call by call, with repeated work highlighted.
- How many calls a memo would save, and a warning when caching would be wrong.
- Tabulation and space-optimised code stepped line by line, with tables filling.
- The states shown as a DP table when the arguments are small integers.
- Predict mode: guess return values before they appear.
- **Guided tables:** six classic DP problems, filled cell by cell.
- Optional sign-in to record predictions.

## Stack
React, TypeScript, Vite, Pyodide. AWS Amplify for hosting, sign-in and Postgres with row-level security.

## Run
```bash
npm install
npm test
npm run dev                    # no accounts
aws amplifygen3 local run      # with the backend (needs Docker)
```
See [how it works](docs/HOW_IT_WORKS.md) and [setup](docs/SETUP.md).

## Limits
Python only. The visualiser records up to 1,500 recursive calls (depth 150) or 2,000 loop steps.
The tests are DP Lens's own, not a judge's hidden tests, so passing here is not a guarantee.
Problem statements are not copied; only titles and links are used.

## Links
- Live app: TODO
- Demo video: TODO
- Article: TODO

## License
MIT
