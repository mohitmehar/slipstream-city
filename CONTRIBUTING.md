# Contributing

Changes are checked early, before they reach the default branch.

1. Create a branch for your change.
2. Edit the files in `src/`, then rebuild: `cd src && python3 build.py`. Do not edit `index.html` by hand; the checks rebuild it and fail if it differs.
3. Push the branch and open a pull request.
4. The **Checks** workflow runs on every push and pull request:
   - `index.html` matches a fresh build from `src/`
   - the game script parses
   - no secrets or local file paths are in the source
   - a headless browser loads the game, starts a run and sends input with no page errors
5. Merge once the checks are green.

To run the same checks on your machine:

```
node tests/syntax.mjs
node tests/hygiene.mjs
npm install --no-save playwright@1.49.1 three@0.128.0 && npx playwright install chromium
node tests/smoke.mjs
```
