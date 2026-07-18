# Sources, taxonomy, and licensing

This game depicts verbal and psychological abuse. The taxonomy it uses is not invented —
it comes from published clinical, statutory, and NLP research. This document records where
the framework came from, what is legally reusable, and why we made the choices we did.

**On the dialogue.** No line in this game is drawn from a research corpus, a survivor
disclosure, or any published dataset. The lines are written. What they are not is
*invented*: this piece began in the author's own relationship, and a few of the things said
here are close to things that were actually said to him. Nobody is named, nothing is
reproduced verbatim, and no identifying detail survives — but it would be dishonest to
present the writing as pure fiction when the reason it rings true is that it isn't.

## The rule we work under

> **Corpora provide grammar. They never provide dialogue.**

Every line spoken in this game is original. We use published taxonomies to decide *what
kinds of things* get said, and to check our coverage — never to source the words. Three
reasons, in order of importance:

1. **Consent.** The richest corpora are survivors' disclosures scraped from Reddit. Those
   people posted to get help, not to become a video game level. Public availability is not
   consent to this use.
2. **Licensing.** Most of the on-topic corpora are non-commercial or unlicensed. See below.
3. **Craft.** Mined text is flat. Written dialogue is better.

## Taxonomy — what the seven tactics are grounded in

| In-game tactic | Grounded in |
|---|---|
| Belittling | Gottman "Criticism"; Follingstad "treatment as an inferior"; MMEA *Denigration* |
| Global negation | Gottman "Contempt"; Duluth "Using Emotional Abuse" |
| Gaslighting | Sweet (2019), *American Sociological Review*; Duluth "Minimizing, Denying and Blaming" |
| Stonewalling | Gottman's fourth horseman; MMEA *Hostile Withdrawal*; Williams' ostracism research (belonging / self-esteem / control / meaningful existence) |
| DARVO | Freyd (1997) — Deny, Attack, Reverse Victim and Offender |
| Guilt-tripping | IPVS 情感勒索 dimension; NISVS coercive-control items on threats of self-harm |
| Isolation / control | Duluth "Using Isolation"; Stark's *coercive control* and "micro-regulation"; UK Home Office statutory guidance |

### Known gaps

Measured against Duluth's 8 spokes × Follingstad's 14 categories, this build does **not**
yet depict: economic abuse, reproductive coercion, using children, threats to pets,
or public humiliation. Contributions welcome — see the tactic → terrain contract in
`src/game/tactics.ts`.

### A deliberate choice

Several standard instruments (PMWI, WEB Scale) are constructed male-perpetrator /
female-victim, reflecting their 1980s–90s origins rather than the full space. We have not
inherited that as a default: the speaker in this game is unnamed and ungendered in the
mechanics, and the tactics are the subject, not the person.

## Legally reusable sources (verified)

| Source | Licence | Use |
|---|---|---|
| **CDC NISVS 2010, Appendix C** — psychological aggression + 13 coercive-control items | **US federal public domain** | Verbatim reuse permitted. The cleanest source of real instrument language. |
| **UK Home Office, controlling/coercive behaviour statutory guidance** (s.76 Serious Crime Act 2015) | **Open Government Licence v3.0** | Commercial reuse with attribution. Richest free taxonomy. |
| **womenshealth.gov** — emotional and verbal abuse | **US federal public domain** | Thin but clean. |
| **UCL "Expert-Annotated Reddit Posts on Six Classes of Psychological Abuse"** ([DOI](https://doi.org/10.5522/04/31587925.v1)) | **CC BY 4.0** | The only on-topic IPV corpus with a licence permitting commercial use. Used here only to validate the taxonomy. |
| **SWSR / SexHateLex** (Chinese) | **CC BY 4.0** | Not used in this build; noted for a future Chinese localisation. |

## Consulted but NOT used as content

| Source | Why not |
|---|---|
| **MentalManip** (ACL 2024) — 4,000 annotated manipulation dialogues | CC BY-**NC** 4.0, *and* derived from the Cornell Movie-Dialogs Corpus (unlicensed, copyrighted scripts). Its 135-technique label list was used as a writers'-room checklist only. |
| **Schrading et al.** Reddit domestic abuse corpus (EMNLP 2015) | CC BY-NC-SA — non-commercial and viral share-alike. |
| **Unhealthy Comments Corpus** | CC BY-NC-SA. Its *dismissive* / *condescending* axes informed our register. |
| **GasConv / gaslightingLLM** (ICLR 2025) | **No LICENSE file** — default copyright, no redistribution rights. Synthetic data, so a permission request is plausible. |
| **Duluth Power and Control Wheel** | Categories are facts and free to use; DAIP requires permission for the wheel image and its spoke wording. We use the categories, not the wording. |
| **CTS2** | Proprietary (Western Psychological Services). Not used. |
| **The Hotline**, **One Love**, **loveisrespect**, **Women's Aid**, **SafeLives** | The best register match anywhere, and all rights reserved. Note: federal *grant funding* does not place a nonprofit's text in the public domain (17 USC §105 covers government employees; 2 CFR 200.315 leaves copyright with the grantee). Read them; don't copy them. |
| Generic toxicity sets (Jigsaw/Civil Comments, HateXplain, Davidson, OLID, Founta) | Strangers insulting strangers in public forums. Contains essentially no gaslighting, coercive control, or relational dynamics. Wrong domain regardless of licence. |

## A note carried forward

Several of the datasets above exist because researchers went through ethics boards,
provided their annotators with therapist check-ins, and worked from real survivors'
words. If this game draws on that work even indirectly — and it does — that care is part
of what was inherited, not just the taxonomy.

If you are experiencing this: in the US, the National Domestic Violence Hotline is
1-800-799-7233. In the UK, Refuge's National Domestic Abuse Helpline is 0808 2000 247.
