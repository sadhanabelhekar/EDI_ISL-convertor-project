# 5-minute demo script

1. **Problem (30 s).** "A signer in a Meet call has no way to be understood live. Meet captions only cover speech."
2. **Live demo (2 min).** Start the API, open Meet, click **Start Translation**. Sign HELLO, then
   `PLEASE SHARE SCREEN`. Show glosses, then the English sentence, then press **Speak**.
3. **Two-way (30 s).** Press **Start Captions**; a classmate speaks; captions appear for the signer.
4. **How it works (1 min).** Show the diagram in ARCHITECTURE.md: landmarks, classifier, stability filter, grammar rules.
5. **Honest results (1 min).** Show the results table. Say what 57% means, that the data is one signer, and that
   `evaluate_signer_independent.py` exists so the next step is measurable.
6. **Next steps (30 s).** More signers, pose and face features, "no sign" class, testing with Deaf ISL users.

Tips: demo words the model recognises reliably (see `docs/results/eval_current.json`), good front light,
plain background, and keep a recorded video as backup.
