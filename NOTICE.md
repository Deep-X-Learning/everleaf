# Source and third-party notices

Everleaf builds on [Tinyleaf](https://github.com/Oaklight/tinyleaf). Changes include account management, collaboration, editor and PDF workflows, optional integrations and deployment tooling. See [LICENSE](LICENSE) and [upstream license](licenses/LICENSE).

- The local [LaTeX completion catalog](payload/fast/tinyleaf/static/js/latex-data.js) includes command signatures, environment, class and package names adapted from [LaTeX Workshop](https://github.com/James-Yu/LaTeX-Workshop/tree/cdfd9bac71ee51d409746c21aacfd3d1fb6b9795/data). Its MIT notice is included in the catalog.
- [Editor dependencies](licenses/editor.txt) and [editor theme notices](payload/fast/tinyleaf/static/js/editor-licenses.txt). The latter records the source revision from Overleaf. Keyboard binding licenses accompany the files in `static/js/keymaps`.
- [CodeMirror LaTeX source](third_party/codemirror-lang-latex) from [TeXlyre](https://github.com/texlyre/codemirror-lang-latex/tree/23f70fefeae5f3c73c36ba43c7cbb5b810e7d7ea).
- PDF.js from [Mozilla](https://github.com/mozilla/pdf.js) uses the [Apache License 2.0](licenses/Apache-2.0.txt).
- Font, KaTeX and chat component notices are distributed with the [static assets](payload/fast/tinyleaf/static/assets).

Third-party code and assets retain their respective notices and licenses. External services and optional command-line agents are provided separately.
