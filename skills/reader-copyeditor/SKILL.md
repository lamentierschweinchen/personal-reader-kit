---
name: reader-copyeditor
description: Edit and review authored interface text, introductions and companions in a personal reader. Use before shipping reader prose or proposing exploratory concepts. Protect literary source text, preserve each edition's voice, remove production commentary and generic filler, and verify the rendered result.
---

# Reader copyeditor

This is the editorial step of [the agent guide](../../docs/AGENT-GUIDE.md), not a replacement build workflow. Use it for a new reader, a prose revision or a review of several editions. Review first; edit when the user has authorized implementation. Existing authorization to improve the reader covers ordinary reversible copy edits.

## Establish the scope

Read the project's instructions and inspect the actual routes. Record privately under `.reader/editorial/`:

- The authored files and rendered surfaces being reviewed, including introductions, captions, menus, empty/error states and secondary source views.
- Protected source files: books, quotations, source headings, historical spelling, notes, translation and illustration credits. Hash them before editing. Never run a style rewrite over an edition file.
- Three to five voice signals worth preserving: for example an Austen reader's understatement, Alice's wordplay or a philosophical reader's theatrical framing. Do not make every edition sound alike.
- Deliberate exceptions and limits: functional warnings, attributed testimony, necessary historical qualifications, and any surfaces not inspected.

Read complete passages and inspect their rendered context. A search hit in a module is not proof that readers see it: follow the route, conditional branch and data. Separate active prose from dormant inherited code. Do not extract all JavaScript strings with a regex and call that the reader's copy; template expressions, accessibility names and unused branches need inspection. Do not copy private book text into public reports.

Exercise slow or failed content loading too. A fallback bypassed by the healthy edition can still be a live surface. Check trial-era statements against the current publication and audience; keep historical records in documentation without presenting them as today's product state.

Some edition JSON mixes protected literature with separately authored context. Declare the editable fields explicitly. Protect every source/identity field and inspect a structural before/after diff; do not treat the whole file as prose or assume a hash of its chapters covers credits, notes or metadata. Prefer whole-file protection whenever possible. Before changing metadata, test an existing full-book export: bundle equality may cover more than the text fingerprint. If a copy edit breaks restoration, keep immutable editions unchanged and revise narrowly scoped presentation copy, or perform a separately reviewed migration. Scope any presentation correction to the verified built-in snapshot and leave imported or customized contexts alone. Do not weaken edition collision checks or silently rewrite stored books. Volatile publication status belongs in the application’s release/source view, not immutable literary data.

## Edit in four passes

### 1. Useful words

Each sentence should contribute: help the reader act, notice something specific, understand something supported, consider a worthwhile question, or enjoy a deliberate voice, rhythm or joke. Remove generic claims about attention, memory, journeys, connections or discovery that could accompany almost any book. A short line can still be empty; a long paragraph can be necessary.

Edit toward a worthwhile experience, not minimum word count. Preserve wit, cadence, concrete detail and the context a newcomer needs. Write missing accompaniment when the brief calls for it. Removing empty prose must not remove the edition's substance or excuse leaving only a title, contents and source record. Judge what remains as carefully as what you cut.

For commentary, ask what the reader will know or see afterward that the book did not already make obvious. Require concrete details and show how they support the companion’s relationship to the work. Check a passage note against the particular lines it explains. Delete weak material rather than embellishing it to meet a length target.

Inspect the surrounding qualifications before elevating a number or phrase. State what a total includes, excludes and covers in time; preserve a nearby concession or counterexample. A comparison needs a specific difference the reader can inspect. An index needs honest matching and coverage; a gallery needs a reason to look closely, not an instruction to admire.

A question that merely asks the reader to repeat the preceding paragraph may add no value. A generic notebook is not a companion simply because its prompts mention the book. For teaching, inspect the actual worked example and a meaningful exception; distinguish the author's rules or motives from the editor's interpretation and exercises. Preserve the conditions under which advice is useful. A flag must explain what it matched and allow a reasoned decision to keep the words.

Do not fill a cast. Two well-supported voices are enough. Remove a third whose connection adds little.

### 2. The reader's surface

Read the rendered page in order before opening the review notes. Cut sentences that announce the editor's method, explain the product's restraint, or praise its own care. For each such sentence, ask what the reader learns about the work or needs to do. Keep that fact or action. If the sentence only tells the reader how the edition was made or how carefully to interpret it, delete it. Start with the object, event, passage or action.

Read citations as part of the prose. An inline link should fit the sentence when read aloud and identify the destination when tabbed to on its own. Give page numbers, catalog IDs, and full bibliographic titles a short source line or note when they interrupt the sentence. Keep the route from the claim to its exact evidence. On a narrow screen, check for stranded punctuation and long citation labels that break the paragraph's rhythm. Recheck the edited sentence and its neighbors on the final rendered revision.

Check what the prose assumes about its reader. An invented problem is not useful merely because it is concrete: an entrance should identify the material without inventing the visitor’s frustration, fear, vanity or habits. In an exercise, direct address should specify the task or choice. Read once as someone who has not accepted the prose’s premise; cut diagnosis, pep talk and rhetorical questions that add no information. When an owner rejects an approach, inspect the full authored corpus for it and record what was retained and why. Do not turn this into a word ban or a required defect count.

Keep conversion decisions, verification dates and design rationale in project documentation. Use Sources for attribution, evidence and the edition's particulars. When a qualification changes what a reader would understand, name the evidence or its scope where it matters. For example, replace “The picture does not depict the meeting discussed here” with “The woodcut records the 1550 festival for Henry II. Montaigne places his conversation with the three visitors in the reign of Charles IX.” If the caption already makes that distinction, cut the repeat from the study.

Put consequential information at the action. Say what opens, saves or changes in words the reader can use. “Save a page number in this browser” gives the scope without listing everything the feature cannot save. Keep the failure message where saving fails. Read the action, nearby copy, caption and Sources together and cut repeated assurances unless a later action has its own consequence. Exercise the actual state before approving promises about visibility, storage or reading progress.

### 3. Claims and voice

Keep author, narrator, translator and editor distinct. Check facts against the relevant evidence; distinguish historical events, later testimony and current conditions. Do not turn a deletion into a stronger unsupported assertion or a later event into the cause of an earlier action. Preserve ambiguity and allow a proposed comparison to fail. Never invent a quotation, authorial intention or scholarly consensus. In a comparison, check who speaks, which narrative level they occupy, and which contributor or edition supplied the passage or image. Do not turn an ambiguous identity into a definite character record. Check spoilers in front matter, indexes and captions as well as chapter prose.

For historical context, ask who addresses whom, in what genre and through whose account. Separate the event, composition, selected edition and later reception. Does the source establish the claim’s truth, or only that its author made it? Read through the next reply, reversal or consequence before approving an excerpt. Keep the qualification that changes its meaning. A rival account is not neutral merely because it disagrees.

For bilingual copy, name the actual translator and witness, and limit any claim of correspondence to the inspected unit. Check a supposed error against that translation’s own source before calling it a mistake. Different wording, unequal lengths and awkward historical English are not instructions to rewrite protected literature.

Check captions and alt text against the full image, then the passage. A picture's title does not establish which moment or figure it depicts. Two views of one place do not establish a fixed viewpoint or a sequence in time.

Check an image’s identity separately from its relation to the writing. A museum record may establish who drew a later scene, while saying nothing about its influence on an earlier author. Label documented influence, later reception and the editor’s present comparison accurately; retain the concrete observation and cut a relationship the evidence cannot support. Illustrators, modern note writers and their reuse terms do not inherit the ancient text’s date or rights status.

Read any documentary or comparative companion as a continuous piece of editorial writing. In its first short paragraph, state what the evidence helps us understand about the work. For a study of its origins, introduce the circumstances that led to the book and the question the exchanges can answer. Introduce each source with the essential situation and its significance to that inquiry; connect the exchanges, disagreements and consequences across the sequence. Give the chronology a purpose by explaining the relationship between events and the book. Cut summaries that merely repeat the adjacent source; keep historical context, specific observations and meaningful qualifications. The opening and transitions should make the collection inviting to a reader unfamiliar with its subject.

Read aloud for cadence and check neighboring paragraphs for repeated openings, conclusions and rhetorical gestures. Keep particularity, humor and deliberate rhythm. Do not impose a universal sentence length, spelling convention, punctuation ban or "AI score". A phrase list can locate candidates; it cannot decide whether prose is good or generated.

### 4. The whole experience

Inspect the edited surfaces on phone and tablet, with the actual requested section loaded. Check labels, hierarchy, links and large type as well as paragraphs. Distinguish authored text from its styling: CSS capitalization can change `innerText()` without changing `textContent()`, and neither proves comfortable reading. Wait for fonts and finite transitions before screenshots. Review sibling editions for repeated stock prose, while preserving useful consistent control labels.

Follow the route to the material itself. Cut repeated titles and introductions that delay the actual example or action; keep method details secondary while retaining qualifications needed to understand a claim. A phone comparison must remain useful when its passages stack. Review the loaded application revision as well as the content, so a cached interface is not mistaken for the latest change.

Use a fresh editorial reader when one is available or requested. Give that reviewer the scope, protected material and intended voice before giving them your findings. They should be able to retain strong prose and find nothing wrong. Do not require a quota of defects or silently equate a second pass by the writer with an independent review.

## Finish with evidence

For a consequential behavior claim, record the starting state, action and observed result; reading the string is not enough. For each finding record its location, reader-facing problem and disposition: **cut, revise, relocate or retain**, with a reason. Identify dormant-code cleanup separately. Record reviewed surfaces, edition integrity checks, remaining uncertainty and who actually reviewed the result. Keep quotation-bearing working receipts private.

The optional `scripts/editorial-review.mjs` command checks receipt coverage, current file hashes and unchanged protected sources. It does **not** extract prose, establish route reachability, fact-check claims or certify quality. Use `--help` for its small snapshot/check workflow. An untouched receipt must not pass, and changing reviewed code requires another review.

For release, resolve material findings, inspect the resulting rendered experience, run the relevant application checks and the public file/history audit. A documented exception needs a reason; unsupported factual claims or altered source text are release blockers. Report manual editorial judgment separately from automated checks, and do not claim human reader acceptance without it.

The responsible agent must personally endorse the resulting experience within the reviewed scope, including its benefit and attention cost; a favorable delegated report alone is insufficient. If later review rejects an earlier endorsement, mark it superseded and state whether the feature is cut, simplified or retained. Preserve the valid technical evidence and the reader's records, but do not use either as a reason to retain a weak interaction. Existing receipt summaries and limits can record this decision; the receipt checker does not certify it. If the user delegated creative judgment, make and refine that decision before presenting a finished result rather than asking them to rescue unfinished options.

Keep editorial acceptance separate from source and technical acceptance. In the existing private review, name the visible entry, the finished prose or action you used, what it adds for this reader, and any part that still falls short of the brief. A list of features, unchanged source hashes or passing checks cannot fill that judgment. Review the opening without the maker's explanation and follow the companion from its actual navigation. For a documentary or comparative companion, write down the question the opening promises to answer before reading the rest. After the whole sequence, identify which sources changed your understanding and how. If the answer depends on the proposal or on facts absent from the published prose, return it for revision. Do not call a bibliography accompanying criticism or a context-free word search an exploration. If the reader does not make its value apparent, the report must not supply the missing experience.

## Before proposing a companion

Calibrate the judgment against a relevant [reader benchmark](../../docs/GOLD-STANDARD.md), using the actual experience and a finished sample of the proposal. Let an independent reviewer encounter the sample before receiving the maker’s case for it. Someone who authored the treatment can review its execution, but their endorsement is not an independent challenge to its premise. Keep this distinction in the existing private review; no extra receipt or approval ceremony is needed.

Use the three approaches in [the agent guide](../../docs/AGENT-GUIDE.md#3-try-three-things-then-build) to assess how the proposal enriches the whole work. Look for an exchange between texts, context that adds depth, or an experience grounded in what the work does. Each needs evidence and a representative piece of finished prose before its interaction is built.

Reject a concept if its sample could be transferred unchanged to another book, if its interest depends on an invented premise, or if it asks for more attention than its benefit warrants. A pairing should show the limits of the comparison. A paragraph explaining one passage belongs with that passage. Keep the proposal labels in the design discussion. A complete book can stand on its own. Honor a direction the reader already chose.
