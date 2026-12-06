# Final validation checklist before the EDI demonstration

Do not mark a check complete until a team member has run it on the actual target laptop.

## Backend
- [ ] Install Python dependencies in a clean virtual environment.
- [ ] Configure `SIGNBRIDGE_EXTENSION_ID` with the exact ID from `chrome://extensions`.
- [ ] Start Flask and verify `GET http://127.0.0.1:5000/api/health`.
- [ ] Confirm expected word/sentence model availability in the health response.
- [ ] Run `python -m pytest tests/test_nlp.py tests/test_security.py -v`.
- [ ] Run the full model/API tests only after installing CV dependencies and obtaining model files.

## Extension
- [ ] Load the unpacked `extension/` directory.
- [ ] Confirm the extension ID matches `SIGNBRIDGE_EXTENSION_ID`.
- [ ] Test camera permission denied, granted and revoked.
- [ ] Test start, stop, hide, show, clear and copy actions.
- [ ] Test at least two meeting tabs and confirm prediction sessions do not collide.
- [ ] Confirm unsupported sites show a clear message.
- [ ] Test on the exact Chrome version and meeting platform used in the demo.

## Recognition and translation
- [ ] Test every supported vocabulary item with a signer not used in training.
- [ ] Record false positives, false negatives and unknown-sign behavior.
- [ ] Report word and sentence metrics separately.
- [ ] Do not report one-signer results as cross-signer accuracy.
- [ ] Ask an ISL-fluent reviewer to check glosses and English translations.

## Privacy and ethics
- [ ] Obtain explicit consent before collecting custom recordings.
- [ ] Explain that the current prototype is constrained-vocabulary and may mistranslate.
- [ ] Do not use it as a substitute for a qualified interpreter in high-stakes situations.
- [ ] Delete test recordings that the participant did not agree to retain.
