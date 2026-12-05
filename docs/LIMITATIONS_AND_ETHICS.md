# Limitations and ethics

## What the system cannot do yet

- **Hands only.** ISL meaning also lives in facial expression, head movement and body position.
- **Small vocabulary.** 64 words and 16 sentences. It is not a general ISL translator.
- **Accuracy is limited.** 57% on its own held-out test for words, 41% for sentences. Expect wrong output.
- **One signer in the custom data.** Behaviour on other people is unmeasured.
- **Regional variation.** ISL has regional signs; the corpus does not cover all of them.
- **Not a replacement for an interpreter** in medical, legal, educational or safety-critical settings.

## Responsible use

- The panel tells users it is a prototype and to confirm important messages.
- Do not claim accuracy higher than the table in the README. Quote leave-one-signer-out numbers once available.
- Involve Deaf ISL users and interpreters as co-designers and testers, not only as end users. Their feedback
  on vocabulary, grammar and what is actually useful in meetings should shape the next version.
- Webcam frames are processed locally and not stored. The dataset collector stores landmark numbers only, with consent.
- The API only accepts requests from localhost and the extension.
