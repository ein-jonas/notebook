# Pinboard

Ein lokales Post-it-Board mit Vue 3, TypeScript, Vue Router, Pinia, PixiJS und Tiptap.

## Entwicklung

```sh
npm install
npm run dev
```

## Architektur

- `views`: routenbezogene Seiten; dürfen Router und globale Stores verwenden
- `components`: fachlich gekapselte Komponenten ohne Wissen über Router oder globale Stores
- `components/pixi-board/renderer`: eigenständiger, klassenbasierter WebGL-Renderer ohne Vue-Abhängigkeit
- `atomics`: kleine, systemunabhängige UI-Bausteine
- `css`: globale Basisgestaltung
- `stores`: globaler Pinia-Zustand
- `services`: austauschbare Persistenz; aktuell Local Storage, später Firebase

Boards werden unter `pinboard.boards.v1` im Browser gespeichert. Die
`BoardRepository`-Schnittstelle trennt die Speicherung vom restlichen System,
damit später ein Firebase-Repository ergänzt werden kann.

Der PixiJS-Renderer wird ausschließlich durch `PixiBoardCanvas.vue` mit Vue
verbunden. Seine öffentliche API unterstützt Zoom, Viewport-Reset und
Rastersteuerung; fachliche Änderungen werden als Ereignisse an Vue gemeldet.
