# For Claude, whoever you are working with

Several people build this, each with their own Claude. The next reader has none of your conversation, so what matters must be in the files.

- Read README.md (how to run things and pass work on), PROGRESS.md (what is free), then the area's docs and build/AREA/HANDOFF.md.
- Before you stop: run `python3 tools/dev.py check`, update the area's HANDOFF.md with README's headings, and its row in PROGRESS.md.
- Where older docs say PY, use `python3 tools/dev.py` (shot, test, run). Never write a path from this computer into a shared file.
- Say what was seen working and what was not tested. Don't loosen a check to make it pass.
- Never reveal web/story/SPOILERS.md, in chat or in files, unless the user asks for it.
- Ask before publishing anything or installing anything beyond `dev.py setup`. Commit and push when your user asks.
- The engine must give the same result for the same seed and decisions: both browsers replay the same log (web/town.js).
