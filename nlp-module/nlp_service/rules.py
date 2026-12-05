"""Rule-based and corpus-assisted ISL gloss-to-English grammar engine."""

from __future__ import annotations

from shared.vocab_loader import (
    load_corpus_sentence_pairs,
    load_vocabulary,
    load_vocabulary_v2,
)
from .gloss_normalizer import normalize_gloss_sequence

SUBJECTS = {"I", "YOU", "WE", "HE", "SHE", "IT", "THEY", "THIS", "THAT"}
OBJECT_PRONOUN_MAP = {"I": "me", "HE": "him", "SHE": "her", "WE": "us", "THEY": "them"}
POSSESSIVE_MAP = {"I": "my", "YOU": "your", "HE": "his", "SHE": "her", "WE": "our", "THEY": "their"}
POSSESSIVE_NOUNS = {
    "SCREEN", "SLIDE", "SLIDES", "NAME", "PROJECT", "REPORT",
    "QUESTION", "ANSWER", "AUDIO", "VIDEO", "TEAM", "DEADLINE",
    "WORK", "PHONE", "NUMBER", "BOOK", "BAG", "HOME", "ROOM",
}
NON_NEGATABLE_ACTION_NOUNS = {
    "AUDIO", "VIDEO", "SCREEN", "SLIDE", "SLIDES", "QUESTION",
    "ANSWER", "PROJECT", "REPORT", "TEAM", "DEADLINE", "WORK",
    "MEETING", "PROBLEM", "WATER", "FOOD", "TIME", "PHONE", "NUMBER",
}
PAST_PARTICIPLES = {
    "START": "started",
    "STOP": "stopped",
    "JOIN": "joined",
    "SHARE": "shared",
    "UPDATE": "updated",
    "FINISH": "finished",
    "END": "ended",
    "PREPARE": "prepared",
}
DEFINITE_ARTICLE_NOUNS = {"MEETING", "DEADLINE", "REPORT", "SCREEN", "SLIDE", "AUDIO", "VIDEO"}

WH_WORDS = {"WHAT", "WHO", "WHERE", "WHEN", "WHY", "HOW", "WHICH"}
TIME_WORDS = {"TODAY", "TOMORROW", "YESTERDAY", "NOW"}

VERBS = {
    "WANT", "NEED", "LIKE", "LOVE", "GO", "COME", "HELP", "TELL", "TAKE",
    "DRINK", "EAT", "PREPARE", "SERVE", "WEAR", "BRING", "STOP", "UNDERSTAND",
    "AGREE", "DISAGREE", "TRUST", "MEET", "SPEAK", "TALK", "THINK", "SLEEP", "REPEAT",
    "COMB", "POUR", "DO", "SEE", "KNOW", "FEEL", "HAVE", "HAS", "HAD",
    "WORK", "STUDY", "PLAY", "READ", "WRITE", "WAIT", "CARE", "WORRY",
    "HURT", "CRY", "HIDE", "ENJOY", "BECOME", "APPRECIATE", "ABUSE",
    "START", "JOIN", "SHARE", "MUTE", "UNMUTE", "HEAR", "UPDATE", "PRESENT",
}

MOTION_DESTINATIONS = {
    "COLLEGE", "SCHOOL", "HOME", "ROOM", "BED", "CLASS", "WORK", "HOSPITAL", "OFFICE", "MEETING",
}

ADJECTIVES_OR_STATES = {
    "HUNGRY", "THIRSTY", "TIRED", "HAPPY", "ANGRY", "AFRAID", "BORED",
    "COLD", "FINE", "SORRY", "GRATEFUL", "DISAPPOINTED", "GOOD", "BAD",
    "NICE", "BEAUTIFUL", "STUBBORN", "FREE", "READY", "WELCOME", "SURE",
    "DONE", "CLEAR", "LATE",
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

    try:
        vocab_v2 = load_vocabulary_v2()
        for w in vocab_v2.get("baseline_words", []) + vocab_v2.get("meeting_words", []):
            for part in str(w).upper().replace("_", " ").split():
                known.add(part)
    except FileNotFoundError:
        pass

    known.update(SUBJECTS | VERBS | WH_WORDS | ADJECTIVES_OR_STATES | MOTION_DESTINATIONS | TIME_WORDS)
    known.update({"HELLO", "YES", "NO", "PLEASE", "SCREEN", "SLIDE", "AUDIO", "VIDEO", "QUESTION", "ANSWER", "PROJECT", "TEAM", "DEADLINE", "REPORT", "MORNING", "SLOWER", "AND", "BUT", "BECAUSE"})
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


def _format_phrase_tokens(tokens: list[str], use_final_object_pronoun: bool = False) -> str:
    formatted: list[str] = []
    for idx, tok in enumerate(tokens):
        if tok in POSSESSIVE_MAP and idx + 1 < len(tokens) and tokens[idx + 1] in POSSESSIVE_NOUNS:
            formatted.append(POSSESSIVE_MAP[tok])
        elif use_final_object_pronoun and idx == len(tokens) - 1 and tok in OBJECT_PRONOUN_MAP:
            formatted.append(OBJECT_PRONOUN_MAP[tok])
        else:
            formatted.append(_format_token(tok))
    return " ".join(formatted)


def _format_definite_noun(tokens: list[str]) -> str:
    phrase = _format_phrase_tokens(tokens)
    if (
        len(tokens) == 1
        and tokens[0] in DEFINITE_ARTICLE_NOUNS
    ) or (
        len(tokens) >= 2
        and tokens[0] not in SUBJECTS
        and tokens[0] not in POSSESSIVE_MAP
        and tokens[-1] in DEFINITE_ARTICLE_NOUNS
    ):
        return f"the {phrase}"
    return phrase


def _finalize_sentence(text: str, is_question: bool = False, is_exclamation: bool = False) -> str:
    cleaned = " ".join(text.strip().split())
    if not cleaned:
        return ""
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

        # Multi-clause support for AND / BUT / BECAUSE
        for conj in ("AND", "BUT", "BECAUSE"):
            if conj in tokens and 0 < tokens.index(conj) < len(tokens) - 1:
                idx = tokens.index(conj)
                left_text, _, _ = self.translate_tokens(tokens[:idx])
                right_text, _, _ = self.translate_tokens(tokens[idx + 1 :])
                if left_text and right_text:
                    left_clean = left_text.rstrip(".!?")
                    right_clean = right_text[0].lower() + right_text[1:] if len(right_text) > 1 else right_text.lower()
                    if right_clean.startswith("i "):
                        right_clean = "I " + right_clean[2:]
                    return f"{left_clean}, {conj.lower()} {right_clean}", "rule_based", unknown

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
                "WAIT": "Please wait.",
                "REPEAT": "Please repeat that.",
                "MUTE": "Please mute your microphone.",
                "UNMUTE": "Please unmute your microphone.",
                "QUESTION": "I have a question.",
                "AGREE": "I agree.",
                "DISAGREE": "I disagree.",
                "DONE": "It is done.",
                "YES": "Yes.",
                "NO": "No.",
                "HUNGRY": "I am hungry.",
                "THIRSTY": "I am thirsty.",
                "TIRED": "I am tired.",
                "FINE": "I am fine.",
            }
            if tok in single_map:
                return single_map[tok], "rule_based", unknown
            return _finalize_sentence(_format_token(tok)), "rule_based", unknown

        # 3. Professional meeting phrase shortcuts & patterns
        meeting_res = self._translate_meeting_patterns(tokens)
        if meeting_res:
            return meeting_res, "rule_based", unknown

        # 4. Wh-question patterns (e.g., YOU + NAME + WHAT -> What is your name?)
        wh_positions = [idx for idx, t in enumerate(tokens) if t in WH_WORDS]
        if wh_positions:
            sentence = self._translate_wh_question(tokens, wh_positions[0])
            if sentence:
                return sentence, "rule_based", unknown

        # 5. Negation patterns (e.g., I + NOT + AGREE / MEETING + NOT + START / NO + AUDIO)
        if "NOT" in tokens or "NO" in tokens:
            sentence = self._translate_negation(tokens)
            if sentence:
                return sentence, "rule_based", unknown

        # 6. Greeting / polite patterns
        if tokens[:2] == ["THANK", "YOU"]:
            rest = " ".join(_format_token(t) for t in tokens[2:])
            base = f"Thank you {rest}".strip()
            return _finalize_sentence(base), "rule_based", unknown

        if tokens == ["TAKE", "CARE"]:
            return "Take care.", "rule_based", unknown

        # 7. Subject-first SOV / Copula / Motion patterns
        if tokens[0] in SUBJECTS:
            sentence = self._translate_subject_initial(tokens)
            if sentence:
                return sentence, "rule_based", unknown

        # 8. Verb-initial imperative/request (e.g., BRING WATER ME -> Bring water for me.)
        if tokens[0] in VERBS:
            sentence = self._translate_verb_initial(tokens)
            if sentence:
                return sentence, "rule_based", unknown

        # 9. Graceful fallback: preserve order, fix standalone 'I' & punctuation
        fallback = " ".join(_format_token(t) for t in tokens)
        return _finalize_sentence(fallback, is_question=_looks_like_question(tokens)), "fallback", unknown

    def _translate_meeting_patterns(self, tokens: list[str]) -> str | None:
        tset = tuple(tokens)

        if tset in {("GOOD", "MORNING"), ("HELLO", "GOOD", "MORNING")}:
            return "Good morning!"
        if tset == ("MEETING", "START") or tset == ("START", "MEETING") or tset == ("WE", "MEETING", "START"):
            return "Let us start the meeting."
        if tset == ("MEETING", "STOP") or tset == ("MEETING", "DONE"):
            return "The meeting is finished."
        if tset in {("YOU", "MUTE"), ("AUDIO", "MUTE")}:
            return "You are on mute."
        if tset in {("YOU", "HEAR", "ME"), ("HEAR", "ME"), ("CAN", "YOU", "HEAR", "ME")}:
            return "Can you hear me?"
        if tset in {("I", "QUESTION"), ("I", "QUESTION", "HAVE")}:
            return "I have a question."
        if tset in {("DEADLINE", "TODAY"), ("PROJECT", "DEADLINE", "TODAY")}:
            return "The deadline is today."
        if tset in {("DEADLINE", "TOMORROW"), ("PROJECT", "DEADLINE", "TOMORROW")}:
            return "The deadline is tomorrow."
        if tset in {("PROJECT", "UPDATE"), ("I", "PROJECT", "UPDATE")}:
            return "Here is the project update."
        if tset in {("THANK", "JOIN"), ("THANK", "YOU", "JOIN")}:
            return "Thank you for joining."

        # PLEASE + <verb / action> or <verb / action> + PLEASE
        if tokens[0] == "PLEASE" and len(tokens) >= 2:
            return self._format_polite_command(tokens[1:], is_trailing_please=False)
        if tokens[-1] == "PLEASE" and len(tokens) >= 2 and all(t != "PLEASE" for t in tokens[:-1]):
            return self._format_polite_command(tokens[:-1], is_trailing_please=True)

        return None

    def _format_polite_command(self, core: list[str], is_trailing_please: bool = False) -> str:
        if core == ["SHARE", "SCREEN"] or core == ["SCREEN", "SHARE"]:
            return "Please share the screen." if is_trailing_please else "Please share your screen."
        if core == ["SHARE", "SLIDE"] or core == ["SLIDE", "SHARE"]:
            return "Please share your slides."
        if core == ["UNMUTE"]:
            return "Please unmute your microphone."
        if core == ["MUTE"]:
            return "Please mute your microphone."
        if core == ["WAIT"]:
            return "Please wait a moment."
        if core == ["REPEAT"]:
            return "Please repeat that."
        if core == ["TALK", "SLOWER"] or core == ["SLOWER"]:
            return "Please speak slower."
        if core == ["STOP"]:
            return "Please stop."
        if core in (["HELP"], ["HELP", "ME"], ["HELP", "I"]):
            return "Please help me."

        if core[0] in VERBS:
            verb_res = self._translate_verb_initial(core)
            if verb_res:
                body = verb_res.rstrip(".!?")
                if body.lower().startswith("please "):
                    return _finalize_sentence(body)
                if not body.startswith("I "):
                    body = body[0].lower() + body[1:]
                return _finalize_sentence(f"Please {body}")

        if is_trailing_please:
            rest_str = _format_phrase_tokens(core)
            return _finalize_sentence(f"Please {rest_str}" if core[0] in VERBS else f"{rest_str}, please")

        rest_str = _format_phrase_tokens(core)
        return _finalize_sentence(f"Please {rest_str}")

    def _translate_wh_question(self, tokens: list[str], wh_idx: int) -> str | None:
        wh = tokens[wh_idx]
        raw_rest = [t for i, t in enumerate(tokens) if i != wh_idx]
        rest: list[str] = []
        for tok in raw_rest:
            if not rest or rest[-1] != tok:
                rest.append(tok)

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
        if wh == "WHEN" and set(rest) == {"MEETING", "START"}:
            return "When does the meeting start?"
        if wh == "WHEN" and set(rest) == {"DEADLINE"}:
            return "When is the deadline?"

        trailing_time = None
        if len(rest) >= 2 and rest[-1] in TIME_WORDS:
            trailing_time = rest[-1].lower()
            rest = rest[:-1]

        has_not = "NOT" in rest
        core_rest = [t for t in rest if t != "NOT"]

        def with_time(phrase: str) -> str:
            return f"{phrase} {trailing_time}" if trailing_time else phrase

        # Subject + ... + Verb (SOV) or Subject + Verb + ... (SVO)
        is_project_update_noun = len(core_rest) >= 2 and core_rest[-2:] == ["PROJECT", "UPDATE"]
        if len(core_rest) >= 2 and core_rest[0] in SUBJECTS and not is_project_update_noun:
            subj = core_rest[0]
            aux = "does" if subj in {"HE", "SHE", "IT", "THIS", "THAT"} else "do"
            if core_rest[-1] in VERBS:
                verb = core_rest[-1].lower()
                middle = core_rest[1:-1]
                mid_str = _format_definite_noun(middle) if middle else ""
                parts = [wh.lower(), aux, _format_token(subj)]
                if has_not:
                    parts.append("not")
                parts.append(verb)
                if mid_str:
                    parts.append(mid_str)
                return _finalize_sentence(with_time(" ".join(parts)), is_question=True)
            if len(core_rest) >= 2 and core_rest[1] in VERBS:
                verb = core_rest[1].lower()
                obj = core_rest[2:]
                obj_str = _format_definite_noun(obj) if obj else ""
                parts = [wh.lower(), aux, _format_token(subj)]
                if has_not:
                    parts.append("not")
                parts.append(verb)
                if obj_str:
                    parts.append(obj_str)
                return _finalize_sentence(with_time(" ".join(parts)), is_question=True)

        if len(core_rest) >= 2 and core_rest[0] in SUBJECTS and core_rest[1] in ADJECTIVES_OR_STATES:
            subj = core_rest[0]
            cop = COPULA_BY_SUBJECT.get(subj, "is")
            tail = _format_phrase_tokens(core_rest[1:])
            neg = " not" if has_not else ""
            return _finalize_sentence(with_time(f"{wh.lower()} {cop} {_format_token(subj)}{neg} {tail}"), is_question=True)

        if len(core_rest) >= 2 and core_rest[0] in SUBJECTS and (is_project_update_noun or not any(t in VERBS for t in core_rest[1:])):
            poss = POSSESSIVE_MAP.get(core_rest[0], _format_token(core_rest[0]))
            noun_tail = _format_phrase_tokens(core_rest[1:])
            neg = " not" if has_not else ""
            return _finalize_sentence(with_time(f"{wh.lower()} is{neg} {poss} {noun_tail}"), is_question=True)

        # Non-subject noun phrase + Verb (e.g., MEETING START TODAY WHEN -> When does the meeting start today?)
        if len(core_rest) >= 2 and core_rest[-1] in VERBS and core_rest[0] not in SUBJECTS:
            verb = core_rest[-1].lower()
            subj_phrase = _format_definite_noun(core_rest[:-1])
            parts = [wh.lower(), "does", subj_phrase]
            if has_not:
                parts.append("not")
            parts.append(verb)
            return _finalize_sentence(with_time(" ".join(parts)), is_question=True)

        # Non-subject noun + NOT without explicit verb (e.g., SOMEONE WHAT SOMEONE NOT -> What does someone not do?)
        if has_not and core_rest:
            subj_phrase = _format_definite_noun(core_rest)
            return _finalize_sentence(with_time(f"{wh.lower()} does {subj_phrase} not do"), is_question=True)

        # Non-subject multi-token noun phrase (e.g., PROJECT DEADLINE WHEN -> When is the project deadline?)
        if len(core_rest) >= 2 and not any(t in VERBS for t in core_rest):
            subj_phrase = _format_definite_noun(core_rest)
            return _finalize_sentence(with_time(f"{wh.lower()} is {subj_phrase}"), is_question=True)

        ordered = [wh] + rest
        return _finalize_sentence(" ".join(_format_token(t) for t in ordered), is_question=True)

    def _translate_negation(self, tokens: list[str]) -> str | None:
        if "NO" in tokens and "NOT" not in tokens:
            no_res = self._translate_no_negation(tokens)
            if no_res:
                return no_res

        if tokens[:2] == ["DO", "NOT"] and len(tokens) > 2:
            tail = _format_phrase_tokens(tokens[2:])
            return _finalize_sentence(f"Do not {tail}")

        if tokens[0] in SUBJECTS:
            subj = tokens[0]
            without_not = [t for t in tokens[1:] if t not in {"NOT", "NO"}]
            if not without_not:
                return None

            if without_not[0] in ADJECTIVES_OR_STATES:
                cop = COPULA_BY_SUBJECT.get(subj, "is")
                tail = _format_phrase_tokens(without_not)
                return _finalize_sentence(f"{_format_token(subj)} {cop} not {tail}")

            aux = "does not" if subj in {"HE", "SHE", "IT"} else "do not"
            if len(without_not) >= 2 and without_not[-1] in VERBS and without_not[0] not in VERBS:
                verb = without_not[-1].lower()
                obj = _format_phrase_tokens(without_not[:-1], use_final_object_pronoun=True)
                return _finalize_sentence(f"{_format_token(subj)} {aux} {verb} {obj}")

            tail = _format_phrase_tokens(without_not, use_final_object_pronoun=True)
            return _finalize_sentence(f"{_format_token(subj)} {aux} {tail}")

        if "NOT" not in tokens:
            return None

        if tokens[0] == "NOT" and len(tokens) >= 2:
            rest = [t for t in tokens[1:] if t != "NOT"]
            if not rest:
                return None
            if rest[0] in ADJECTIVES_OR_STATES:
                return _finalize_sentence(f"It is not {_format_phrase_tokens(rest)}")
            if rest[0] in {"AGREE", "DISAGREE", "UNDERSTAND", "KNOW", "THINK", "LIKE", "WANT", "NEED"}:
                return _finalize_sentence(f"I do not {_format_phrase_tokens(rest, use_final_object_pronoun=True)}")
            return _finalize_sentence(f"Do not {_format_phrase_tokens(rest, use_final_object_pronoun=True)}")

        not_idx = tokens.index("NOT")
        if not_idx >= 1:
            subj_tokens = tokens[:not_idx]
            rest = [t for t in tokens[not_idx + 1 :] if t != "NOT"]
            if not rest:
                return None
            subj_phrase = _format_definite_noun(subj_tokens)
            if subj_tokens[0] not in SUBJECTS and not subj_phrase.startswith("the "):
                subj_phrase = f"the {subj_phrase}"

            if rest[0] in ADJECTIVES_OR_STATES:
                return _finalize_sentence(f"{subj_phrase} is not {_format_phrase_tokens(rest)}")
            if len(rest) == 1 and rest[0] in PAST_PARTICIPLES:
                return _finalize_sentence(f"{subj_phrase} has not {PAST_PARTICIPLES[rest[0]]}")
            if len(rest) >= 2 and rest[-1] in VERBS and rest[0] not in VERBS:
                verb = rest[-1].lower()
                obj = _format_phrase_tokens(rest[:-1], use_final_object_pronoun=True)
                return _finalize_sentence(f"{subj_phrase} does not {verb} {obj}")
            if rest[0] in VERBS:
                return _finalize_sentence(f"{subj_phrase} does not {_format_phrase_tokens(rest, use_final_object_pronoun=True)}")
            return _finalize_sentence(f"{subj_phrase} is not {_format_phrase_tokens(rest)}")

        return None

    def _translate_no_negation(self, tokens: list[str]) -> str | None:
        if len(tokens) >= 2 and tokens[0] in SUBJECTS and tokens[1] == "NO":
            return None  # handled by subject negation path

        if len(tokens) == 2 and (tokens[0] == "NO" or tokens[1] == "NO"):
            target = tokens[1] if tokens[0] == "NO" else tokens[0]
            if target == "NO":
                return "No."
            if target in VERBS and target not in NON_NEGATABLE_ACTION_NOUNS:
                return _finalize_sentence(f"Do not {_format_token(target)}")
            return _finalize_sentence(f"There is no {_format_token(target)}")

        if len(tokens) >= 3 and tokens[0] == "NO":
            return _finalize_sentence(f"There is no {_format_phrase_tokens(tokens[1:])}")

        if len(tokens) >= 3 and tokens[-1] == "NO" and tokens[0] not in SUBJECTS:
            return _finalize_sentence(f"There is no {_format_phrase_tokens(tokens[:-1])}")

        return None

    def _translate_subject_initial(self, tokens: list[str]) -> str | None:
        subj = tokens[0]
        rest = tokens[1:]
        if not rest:
            return None

        # Extract optional trailing time marker (e.g. I + MEETING + JOIN + TODAY)
        trailing_time = None
        if len(rest) >= 2 and rest[-1] in TIME_WORDS:
            trailing_time = rest[-1].lower()
            rest = rest[:-1]

        def with_time(phrase: str) -> str:
            return f"{phrase} {trailing_time}" if trailing_time else phrase

        if rest[0] in ADJECTIVES_OR_STATES or (len(rest) >= 2 and rest[0] == "REALLY" and rest[1] in ADJECTIVES_OR_STATES):
            cop = COPULA_BY_SUBJECT.get(subj, "is")
            tail = " ".join(_format_token(t) for t in rest)
            return _finalize_sentence(with_time(f"{_format_token(subj)} {cop} {tail}"))

        if rest == ["ON", "WAY"]:
            cop = COPULA_BY_SUBJECT.get(subj, "is")
            return _finalize_sentence(with_time(f"{_format_token(subj)} {cop} on the way"))
        if rest[0] in {"IN", "ON", "FROM", "WITH"}:
            cop = COPULA_BY_SUBJECT.get(subj, "is")
            tail = " ".join(_format_token(t) for t in rest)
            return _finalize_sentence(with_time(f"{_format_token(subj)} {cop} {tail}"))

        # SOV -> SVO
        if len(rest) >= 2 and rest[-1] in VERBS and rest[0] not in VERBS:
            verb_tok = rest[-1]
            obj_tokens = rest[:-1]
            conj_verb = _conjugate_verb(verb_tok, subj)

            if verb_tok in {"GO", "COME", "JOIN"} and any(t in MOTION_DESTINATIONS for t in obj_tokens):
                dest = " ".join(_format_token(t) for t in obj_tokens)
                prep = "the " if verb_tok == "JOIN" else "to "
                return _finalize_sentence(with_time(f"{_format_token(subj)} {conj_verb} {prep}{dest}"))

            obj_str = " ".join(OBJECT_PRONOUN_MAP.get(t, _format_token(t)) for t in obj_tokens)
            return _finalize_sentence(with_time(f"{_format_token(subj)} {conj_verb} {obj_str}"))

        if rest[0] in VERBS:
            verb_tok = rest[0]
            conj_verb = _conjugate_verb(verb_tok, subj)
            obj_tokens = rest[1:]
            if verb_tok in {"GO", "COME"} and any(t in MOTION_DESTINATIONS for t in obj_tokens):
                dest = " ".join(_format_token(t) for t in obj_tokens)
                return _finalize_sentence(with_time(f"{_format_token(subj)} {conj_verb} to {dest}"))
            obj_str = " ".join(
                OBJECT_PRONOUN_MAP.get(t, _format_token(t)) if idx == len(obj_tokens) - 1 else _format_token(t)
                for idx, t in enumerate(obj_tokens)
            )
            phrase = f"{_format_token(subj)} {conj_verb}"
            if obj_str:
                phrase += f" {obj_str}"
            return _finalize_sentence(with_time(phrase))

        return None

    def _translate_verb_initial(self, tokens: list[str]) -> str | None:
        verb = tokens[0].lower()
        rest = tokens[1:]
        if not rest:
            return _finalize_sentence(verb)

        if verb == "bring" and len(rest) >= 2 and rest[-1] in {"ME", "HIM", "HER", "US", "THEM"}:
            item = " ".join(_format_token(t) for t in rest[:-1])
            recip = rest[-1].lower()
            return _finalize_sentence(f"Bring {item} for {recip}")

        if verb == "share" and rest == ["SCREEN"]:
            return "Share your screen."

        if verb == "share" and len(rest) >= 2 and rest[0] in POSSESSIVE_MAP and rest[1] in {"SCREEN", "SLIDE", "SLIDES", "REPORT"}:
            poss = POSSESSIVE_MAP[rest[0]]
            tail = " ".join(_format_token(t) for t in rest[1:])
            return _finalize_sentence(f"Please share {poss} {tail}")

        formatted_rest = _format_phrase_tokens(rest, use_final_object_pronoun=True)
        return _finalize_sentence(f"{verb} {formatted_rest}")
