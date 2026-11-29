"""Rule-based and corpus-assisted ISL gloss-to-English grammar engine."""

from __future__ import annotations

from shared.vocab_loader import load_corpus_sentence_pairs, load_vocabulary
from .gloss_normalizer import normalize_gloss_sequence

SUBJECTS = {"I", "YOU", "WE", "HE", "SHE", "IT", "THEY", "THIS", "THAT"}
OBJECT_PRONOUN_MAP = {"I": "me", "HE": "him", "SHE": "her", "WE": "us", "THEY": "them"}
POSSESSIVE_MAP = {"I": "my", "YOU": "your", "HE": "his", "SHE": "her", "WE": "our", "THEY": "their"}

WH_WORDS = {"WHAT", "WHO", "WHERE", "WHEN", "WHY", "HOW", "WHICH"}

VERBS = {
    "WANT", "NEED", "LIKE", "LOVE", "GO", "COME", "HELP", "TELL", "TAKE",
    "DRINK", "EAT", "PREPARE", "SERVE", "WEAR", "BRING", "STOP", "UNDERSTAND",
    "AGREE", "TRUST", "MEET", "SPEAK", "TALK", "THINK", "SLEEP", "REPEAT",
    "COMB", "POUR", "DO", "SEE", "KNOW", "FEEL", "HAVE", "HAS", "HAD",
    "WORK", "STUDY", "PLAY", "READ", "WRITE", "WAIT", "CARE", "WORRY",
    "HURT", "CRY", "HIDE", "ENJOY", "BECOME", "APPRECIATE", "ABUSE",
}

MOTION_DESTINATIONS = {"COLLEGE", "SCHOOL", "HOME", "ROOM", "BED", "CLASS", "WORK", "HOSPITAL", "OFFICE"}

ADJECTIVES_OR_STATES = {
    "HUNGRY", "THIRSTY", "TIRED", "HAPPY", "ANGRY", "AFRAID", "BORED",
    "COLD", "FINE", "SORRY", "GRATEFUL", "DISAPPOINTED", "GOOD", "BAD",
    "NICE", "BEAUTIFUL", "STUBBORN", "FREE", "READY", "WELCOME", "SURE",
    "CRYING", "SITTING", "HIDING", "COMING", "SUFFERING",
}

COPULA_BY_SUBJECT = {
    "I": "am",
    "YOU": "are",
    "WE": "are",
    "THEY": "are",
    "HE": "is",
    "SHE": "is",
    "IT": "is",
    "THIS": "is",
    "THAT": "is",
}


def _known_vocabulary_tokens() -> set[str]:
    vocab = load_vocabulary()
    known: set[str] = set()
    for item in vocab.get("word_level_signs", []):
        for part in str(item.get("gloss", "")).upper().replace("_", " ").split():
            known.add(part)
    for sent in vocab.get("sentence_level_data", []):
        for tok in sent.get("gloss_sequence", []):
            known.add(str(tok).upper().strip(".,!?"))
    known.update(SUBJECTS | VERBS | WH_WORDS | ADJECTIVES_OR_STATES | MOTION_DESTINATIONS)
    return known


def _build_corpus_lookup() -> dict[tuple[str, ...], str]:
    lookup: dict[tuple[str, ...], str] = {}
    for pair in load_corpus_sentence_pairs():
        norm = tuple(normalize_gloss_sequence(pair["gloss_sequence"]))
        if not norm:
            continue
        sentence = pair["sentence"].strip()
        sent_words = [w.strip(".,!?").upper() for w in sentence.split() if w.strip()]
        is_q = _looks_like_question(norm) or _looks_like_question(sent_words)
        if norm not in lookup:
            lookup[norm] = _finalize_sentence(sentence, is_question=is_q)
    return lookup


def _looks_like_question(tokens: list[str] | tuple[str, ...]) -> bool:
    if not tokens:
        return False
    if any(tok in WH_WORDS for tok in tokens):
        return True
    if tokens[0] in {"ARE", "IS", "AM", "CAN", "COULD", "DOES", "DID", "SHALL", "SHOULD", "WILL", "WOULD", "HAVE", "HAS", "HAD"}:
        return True
    if tokens[0] == "DO" and len(tokens) >= 2 and tokens[1] in {"YOU", "WE", "THEY", "I", "IT"}:
        return True
    return False


def _third_person_verb(verb: str) -> str:
    v = verb.lower()
    if v == "have":
        return "has"
    if v == "do":
        return "does"
    if v == "go":
        return "goes"
    if v.endswith(("s", "sh", "ch", "x", "z", "o")):
        return v + "es"
    if v.endswith("y") and len(v) > 1 and v[-2] not in "aeiou":
        return v[:-1] + "ies"
    return v + "s"


def _conjugate_verb(verb: str, subject: str | None) -> str:
    v = verb.lower()
    if v == "crying":
        return "crying"
    if subject in {"HE", "SHE", "IT", "THIS", "THAT"}:
        return _third_person_verb(v)
    return v


def _format_token(tok: str) -> str:
    if tok == "I":
        return "I"
    return tok.lower()


def _finalize_sentence(text: str, is_question: bool = False, is_exclamation: bool = False) -> str:
    cleaned = " ".join(text.strip().split())
    if not cleaned:
        return ""
    # Capitalize first character and standalone pronoun "i"
    words = cleaned.split(" ")
    fixed_words = []
    for i, w in enumerate(words):
        if w.lower() == "i":
            fixed_words.append("I")
        elif i == 0:
            fixed_words.append(w[0].upper() + w[1:])
        else:
            fixed_words.append(w)
    out = " ".join(fixed_words)
    if out[-1] not in ".!?":
        if is_question:
            out += "?"
        elif is_exclamation:
            out += "!"
        else:
            out += "."
    return out


class RuleBasedISLTranslator:
    """Converts normalized ISL gloss sequences into grammatical English sentences."""

    def __init__(self) -> None:
        self._corpus_lookup = _build_corpus_lookup()
        self._known_tokens = _known_vocabulary_tokens()

    def translate_tokens(self, tokens: list[str]) -> tuple[str, str, list[str]]:
        """Return (english_sentence, method, unknown_tokens)."""
        if not tokens:
            return "", "empty", []

        unknown = [t for t in tokens if t not in self._known_tokens]

        # 1. Exact corpus gloss match
        key = tuple(tokens)
        if key in self._corpus_lookup:
            return self._corpus_lookup[key], "corpus_match", unknown

        # 2. Single-token shortcuts
        if len(tokens) == 1:
            tok = tokens[0]
            single_map = {
                "THANK": "Thank you.",
                "THANKS": "Thank you.",
                "SORRY": "I am sorry.",
                "HI": "Hi!",
                "HELLO": "Hello!",
                "CONGRATULATIONS": "Congratulations!",
                "WELCOME": "You are welcome.",
                "HELP": "Please help me.",
                "WATER": "I need water.",
                "FOOD": "I need food.",
                "PLEASE": "Please.",
                "STOP": "Please stop.",
                "HUNGRY": "I am hungry.",
                "THIRSTY": "I am thirsty.",
                "TIRED": "I am tired.",
                "FINE": "I am fine.",
            }
            if tok in single_map:
                return single_map[tok], "rule_based", unknown
            return _finalize_sentence(_format_token(tok)), "rule_based", unknown

        # 3. Wh-question patterns (e.g., YOU + NAME + WHAT -> What is your name?)
        wh_positions = [idx for idx, t in enumerate(tokens) if t in WH_WORDS]
        if wh_positions:
            sentence = self._translate_wh_question(tokens, wh_positions[0])
            if sentence:
                return sentence, "rule_based", unknown

        # 4. Negation patterns (e.g., I + NOT + AGREE / I + WATER + NOT + WANT)
        if "NOT" in tokens:
            sentence = self._translate_negation(tokens)
            if sentence:
                return sentence, "rule_based", unknown

        # 5. Greeting / polite patterns
        if tokens[:2] == ["THANK", "YOU"]:
            rest = " ".join(_format_token(t) for t in tokens[2:])
            base = f"Thank you {rest}".strip()
            return _finalize_sentence(base), "rule_based", unknown

        if tokens == ["TAKE", "CARE"]:
            return "Take care.", "rule_based", unknown

        # 6. Subject-first SOV / Copula / Motion patterns
        if tokens[0] in SUBJECTS:
            sentence = self._translate_subject_initial(tokens)
            if sentence:
                return sentence, "rule_based", unknown

        # 7. Verb-initial imperative/request (e.g., BRING WATER ME -> Bring water for me.)
        if tokens[0] in VERBS:
            sentence = self._translate_verb_initial(tokens)
            if sentence:
                return sentence, "rule_based", unknown

        # 8. Graceful fallback: preserve order, fix standalone 'I' & punctuation
        fallback = " ".join(_format_token(t) for t in tokens)
        return _finalize_sentence(fallback, is_question=_looks_like_question(tokens)), "fallback", unknown

    def _translate_wh_question(self, tokens: list[str], wh_idx: int) -> str | None:
        wh = tokens[wh_idx]
        rest = [t for i, t in enumerate(tokens) if i != wh_idx]

        # Special common patterns
        if wh == "WHAT" and set(rest) == {"YOU", "NAME"}:
            return "What is your name?"
        if wh == "WHAT" and rest == ["YOUR", "NAME"]:
            return "What is your name?"
        if wh == "WHAT" and rest == ["YOU", "PHONE", "NUMBER"]:
            return "What is your phone number?"
        if wh == "HOW" and set(rest) == {"YOU"}:
            return "How are you?"
        if wh == "HOW" and set(rest) == {"OLD", "YOU"}:
            return "How old are you?"
        if wh == "WHO" and rest == ["YOU"]:
            return "Who are you?"
        if wh == "WHERE" and set(rest) == {"YOU", "FROM"}:
            return "Where are you from?"

        # Generic WH reordering: move WH to front
        if wh == "WHAT" and len(rest) >= 2 and rest[0] in SUBJECTS and rest[-1] in VERBS:
            subj = rest[0]
            verb = rest[-1]
            middle = rest[1:-1]
            aux = "does" if subj in {"HE", "SHE", "IT"} else "do"
            mid_str = " ".join(_format_token(m) for m in middle)
            parts = [wh.lower(), aux, _format_token(subj)]
            if mid_str:
                parts.append(mid_str)
            parts.append(verb.lower())
            return _finalize_sentence(" ".join(parts), is_question=True)

        if len(rest) >= 2 and rest[0] in SUBJECTS and rest[1] in ADJECTIVES_OR_STATES:
            subj = rest[0]
            cop = COPULA_BY_SUBJECT.get(subj, "is")
            tail = " ".join(_format_token(t) for t in rest[1:])
            return _finalize_sentence(f"{wh.lower()} {cop} {_format_token(subj)} {tail}", is_question=True)

        # If first remaining token is subject + noun (e.g. YOU NAME WHAT)
        if len(rest) == 2 and rest[0] in SUBJECTS and rest[1] not in VERBS:
            poss = POSSESSIVE_MAP.get(rest[0], _format_token(rest[0]))
            return _finalize_sentence(f"{wh.lower()} is {poss} {_format_token(rest[1])}", is_question=True)

        ordered = [wh] + rest
        return _finalize_sentence(" ".join(_format_token(t) for t in ordered), is_question=True)

    def _translate_negation(self, tokens: list[str]) -> str | None:
        # Handle "DO NOT <rest>"
        if tokens[:2] == ["DO", "NOT"] and len(tokens) > 2:
            tail = " ".join(_format_token(t) for t in tokens[2:])
            return _finalize_sentence(f"Do not {tail}")

        # Handle "<SUBJ> NOT <...>" or "<SUBJ> <OBJ> NOT <VERB>"
        if tokens[0] in SUBJECTS:
            subj = tokens[0]
            without_not = [t for t in tokens[1:] if t != "NOT"]
            if not without_not:
                return None

            # Subject + NOT + Adj/State -> "I am not hungry."
            if without_not[0] in ADJECTIVES_OR_STATES:
                cop = COPULA_BY_SUBJECT.get(subj, "is")
                tail = " ".join(_format_token(t) for t in without_not)
                return _finalize_sentence(f"{_format_token(subj)} {cop} not {tail}")

            aux = "does not" if subj in {"HE", "SHE", "IT"} else "do not"
            # Subject + Object + Verb -> Subject + do not + Verb + Object
            if len(without_not) >= 2 and without_not[-1] in VERBS and without_not[0] not in VERBS:
                verb = without_not[-1].lower()
                obj = " ".join(_format_token(t) for t in without_not[:-1])
                return _finalize_sentence(f"{_format_token(subj)} {aux} {verb} {obj}")

            tail = " ".join(_format_token(t) for t in without_not)
            return _finalize_sentence(f"{_format_token(subj)} {aux} {tail}")

        return None

    def _translate_subject_initial(self, tokens: list[str]) -> str | None:
        subj = tokens[0]
        rest = tokens[1:]
        if not rest:
            return None

        # Pattern: SUBJ + ADJ/STATE (e.g., I + HUNGRY -> I am hungry.)
        if rest[0] in ADJECTIVES_OR_STATES or (len(rest) >= 2 and rest[0] == "REALLY" and rest[1] in ADJECTIVES_OR_STATES):
            cop = COPULA_BY_SUBJECT.get(subj, "is")
            tail = " ".join(_format_token(t) for t in rest)
            return _finalize_sentence(f"{_format_token(subj)} {cop} {tail}")

        # Pattern: SUBJ + IN/ON/FROM + PLACE (e.g., HE + ON + WAY -> He is on the way.)
        if rest == ["ON", "WAY"]:
            cop = COPULA_BY_SUBJECT.get(subj, "is")
            return _finalize_sentence(f"{_format_token(subj)} {cop} on the way")
        if rest[0] in {"IN", "ON", "FROM", "WITH"}:
            cop = COPULA_BY_SUBJECT.get(subj, "is")
            tail = " ".join(_format_token(t) for t in rest)
            return _finalize_sentence(f"{_format_token(subj)} {cop} {tail}")

        # Pattern: SUBJ + OBJ + VERB (SOV -> SVO)
        # Examples:
        #   I + WATER + WANT -> I want water.
        #   I + COLLEGE + GO -> I go to college.
        if len(rest) >= 2 and rest[-1] in VERBS and rest[0] not in VERBS:
            verb_tok = rest[-1]
            obj_tokens = rest[:-1]
            conj_verb = _conjugate_verb(verb_tok, subj)

            if verb_tok in {"GO", "COME"} and any(t in MOTION_DESTINATIONS for t in obj_tokens):
                dest = " ".join(_format_token(t) for t in obj_tokens)
                return _finalize_sentence(f"{_format_token(subj)} {conj_verb} to {dest}")

            obj_str = " ".join(OBJECT_PRONOUN_MAP.get(t, _format_token(t)) for t in obj_tokens)
            return _finalize_sentence(f"{_format_token(subj)} {conj_verb} {obj_str}")

        # Pattern: SUBJ + VERB + OBJ (already SVO, e.g. I + NEED + WATER)
        if rest[0] in VERBS:
            verb_tok = rest[0]
            conj_verb = _conjugate_verb(verb_tok, subj)
            obj_tokens = rest[1:]
            if verb_tok in {"GO", "COME"} and any(t in MOTION_DESTINATIONS for t in obj_tokens):
                dest = " ".join(_format_token(t) for t in obj_tokens)
                return _finalize_sentence(f"{_format_token(subj)} {conj_verb} to {dest}")
            obj_str = " ".join(
                OBJECT_PRONOUN_MAP.get(t, _format_token(t)) if idx == len(obj_tokens) - 1 else _format_token(t)
                for idx, t in enumerate(obj_tokens)
            )
            phrase = f"{_format_token(subj)} {conj_verb}"
            if obj_str:
                phrase += f" {obj_str}"
            return _finalize_sentence(phrase)

        return None

    def _translate_verb_initial(self, tokens: list[str]) -> str | None:
        verb = tokens[0].lower()
        rest = tokens[1:]
        if not rest:
            return _finalize_sentence(verb)

        # e.g., BRING WATER ME -> Bring water for me.
        if verb == "bring" and len(rest) >= 2 and rest[-1] in {"ME", "HIM", "HER", "US", "THEM"}:
            item = " ".join(_format_token(t) for t in rest[:-1])
            recip = rest[-1].lower()
            return _finalize_sentence(f"Bring {item} for {recip}")

        formatted_rest = []
        for idx, tok in enumerate(rest):
            if idx == len(rest) - 1 and tok in OBJECT_PRONOUN_MAP:
                formatted_rest.append(OBJECT_PRONOUN_MAP[tok])
            else:
                formatted_rest.append(_format_token(tok))
        return _finalize_sentence(f"{verb} {' '.join(formatted_rest)}")
