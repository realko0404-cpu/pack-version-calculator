# Pack version calculator

English | [한국어](README.ko.md)

**Use it here: https://realko0404-cpu.github.io/pack-version-calculator/**

Pick the Minecraft: Java Edition versions you want to support and get a valid `pack.mcmeta` for your data pack or resource pack. It works out `pack_format`, `supported_formats`, `min_format` and `max_format` for you, and warns you about version-specific pitfalls.

Already have a `pack.mcmeta`? Paste it in to see what is wrong and how to fix it. The `overlays` section is checked too. If the numbers in the file make the range clear, you also get a fixed file to copy.

It works on phones and computers, in English and Korean. It is a single `index.html` with no build step, so you can also download it and open it in a browser.

## Development

- `python3 fetch_formats.py` updates the version list from Mojang's official server files.
- `node test.mjs` checks the rules.

## What has been checked (2026-12-23)

- All 2,550 version combinations from 1.14 to 26.4.1 were run through the validation code in Minecraft 26.4.1. Every combination that includes 1.21.9 or newer passed.
- Eight sample data packs were loaded in 1.21.8, 1.21.11 and 26.4.1, and each one loaded in every version it claims to support.
- The file checker was compared with the validation code in Minecraft 26.4.1 on 40,000 random files (2026-12-26). The verdicts matched except for 108 files that only support older versions, which the checker accepts on purpose. The `overlays` check matched on all of another 40,000 random samples (2026-12-28).
- The repair feature fixed 41,327 randomly broken files, and the results were run through the Minecraft 26.4.1 code (2027-01-02). All passed except 2,367 files that only support older versions.
- Resource packs have not been tried in the game client yet.

Found a mistake or a missing version? Please open an issue.

This project is built with help from [Claude Code](https://claude.com/claude-code).

## License

[MIT](LICENSE). Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.
