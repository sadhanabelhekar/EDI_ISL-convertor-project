# Data collection protocol

More varied data is the single biggest lever on accuracy. Current state: 128 takes, 41 words, **one signer**.

## Target

| Item | Minimum | Better |
|---|---|---|
| Signers | 5 | 10+, different ages, hand sizes, skin tones |
| Takes per word per signer | 5 | 10 |
| Sentences (16 listed in `vocabulary.json`) | 5 takes per signer | 10 |
| Backgrounds and lighting | 2 | 4 (window light, lamp, dim, bright) |
| Camera | laptop webcam | add a phone camera |

## Rules for every session

1. Ask each person for consent. Explain that only hand landmark numbers are stored (no images) and that they can
   ask for their takes to be deleted.
2. Use the dashboard page **Collect Data**. Give every person a unique signer name (`signer_2`, `signer_3`...),
   never a real name.
3. Ideally a fluent ISL signer demonstrates each sign first, so you record the correct sign, not a guess.
4. Record the whole sign from rest to rest, 10 frames minimum. Vary speed and distance a little between takes.
5. Record a **"no sign"** class: hands resting, hands moving without signing, adjusting hair, drinking, typing.
   This is what stops noise turning into words.
6. Sit 50-80 cm from the camera in both seated and standing positions.

## After each session

```bash
python cv-module/evaluate_signer_independent.py --min-takes 3 --out docs/results/eval.json
```

With 2+ signers this reports leave-one-signer-out accuracy and the most confused word pairs. Re-train from the
dashboard (**Retrain**) or `python cv-module/train_v2_models.py` only after checking it.
