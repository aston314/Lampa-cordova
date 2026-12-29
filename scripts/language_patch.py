"""Keep Lampa's original language-loader continuation across upstream versions."""

# Only replace the built-in language branch and leave its network fallback intact.
# Before 2026-12-23 the continuation was loadTask(); newer upstream passes developer.
LANGUAGE_LOAD_PATTERN = (
    r"if\s*\(\s*\['ru',\s*'en'\]\.indexOf\(code\)\s*>=\s*0\s*\)\s*"
    r"loadTask\(\s*(?P<developer>developer)?\s*\);(?=\s*else\s*\{)"
)


def embedded_language_replacement(embedded_langs_js):
    """Return a regex replacement preserving the exact upstream loadTask signature."""
    def replace(match):
        continuation = f"loadTask({match.group('developer') or ''});"
        return (
            "var embedded_langs = " + embedded_langs_js + ";\n"
            "    if (Object.prototype.hasOwnProperty.call(embedded_langs, code)) {\n"
            "      Lang.AddTranslation(code, embedded_langs[code]);\n"
            "      " + continuation + "\n"
            "    } else if (['ru', 'en'].indexOf(code) >= 0) " + continuation
        )
    return replace
