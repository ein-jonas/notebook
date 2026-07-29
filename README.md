# Pinboard

Ein lokales Post-it-Board mit Vue 3, TypeScript, Vue Router, Pinia, Vue Flow und Tiptap.

## Entwicklung

```sh
npm install
npm run dev
```

## Architektur

- `views`: routenbezogene Seiten; dürfen Router und globale Stores verwenden
- `components`: fachlich gekapselte Komponenten ohne Wissen über Router oder globale Stores
- `atomics`: kleine, systemunabhängige UI-Bausteine
- `css`: globale Basisgestaltung
- `stores`: globaler Pinia-Zustand
- `services`: austauschbare Persistenz; aktuell Local Storage, später Firebase

Boards werden unter `pinboard.boards.v1` im Browser gespeichert. Die
`BoardRepository`-Schnittstelle trennt die Speicherung vom restlichen System,
damit später ein Firebase-Repository ergänzt werden kann.
