# Story handoff (no spoilers here; web/story/SPOILERS.md has the mystery, don't show it to the players)
Exists in web/story:
- people.js: 12 main characters, 28 regulars. card(id) hides secrets; INVESTORS maps the engine's h.invest words to people.
- facts.js: facts(S, names), fill(text, facts), number formats, repeatable dice. A missing fact drops the sentence.
- gazette-words.js, gazette-small.js: stories, news follow-ups, weather, adverts, letters, oddments, corrections.
- gazette.js: frontPage(S, mem, { names, extra }) -> { page, mem }; recap(S, pages, names).
- SPOILERS.md: answer, clues and who gets them, the plan for four seasons.
Testing so far: see the last line. The 12 front pages have not been printed or read critically.
Missing: chapters.js, story.js, lines.js, first.js, the 12-page test script.
Next, in order:
1. Test script (tests/run.py style) printing 12 pages from made-up months, including empty and odd data. Rewrite weak pieces.
2. Check no template types a digit and that repeats stay rare over 48 months.
3. first.js: night train, blank sign, two keys, naming, first law.
4. story.js: plain JSON state; due, choose (safe to run twice), clues per player, accuse, gazette extras.
5. chapters.js from SPOILERS.md. 6. lines.js: reactions, court, CR press releases, analyst questions, pitch objections.
Names fixed by the engine: Ottoline Sterne, Hettie Plumb, Ignatius Quill, Nurse Osei. Cats' markings are unknown: never describe them.
Load check (build/story/load.js, six real months plus an empty town): PASS build/story/load.js 1.5s
