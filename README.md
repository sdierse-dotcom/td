# Tower Defense (Phaser 4)

```
npm install
npm run dev     # Entwicklungsserver
npm run build   # Typecheck + Build nach dist/
```

Code: `src/data.ts` (Karte, Türme, Gegner, Wellen), `src/GameScene.ts` (Spiellogik + Rendering), `src/ui.ts` (Seitenleiste).

# Zeitenfront (Entwurf)

Strategiespiel im Ordner `strategie/`: Runden auf einer Hex-Karte, Schlachten in Echtzeit, USA / Russland / China, Antike bis Gegenwart. Reines HTML/JS ohne Build.

```
cd strategie && python3 -m http.server 8000   # dann http://localhost:8000
```

Code: `js/data.js` (Zeitalter, Forschung, Gebäude, Einheiten), `js/state.js` (Regeln), `js/ai.js` (KI), `js/battle.js` (Echtzeitschlacht), `js/render.js` (Karte), `js/ui.js` + `js/main.js` (Oberfläche).
