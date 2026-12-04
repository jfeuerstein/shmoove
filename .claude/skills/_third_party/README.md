# Third-party game-dev skills

Vendored copies, so they load in cloud and local Claude Code sessions alike.
Picked from a list of 20 AI game-dev repos for this project's stack (Three.js, Vite, TypeScript, portrait mobile web).

| Pack | Skills here | Source | Commit | License |
|---|---|---|---|---|
| Three.js Game Skills | threejs-* (10) | https://github.com/majidmanzarpour/threejs-game-skills | 8cbda8bbfeb9b47b4c683bc32edb9bf04e3e16e2 | MIT |
| pixelfx | pixelfx | https://github.com/patch-gg/pixelfx | 5294518ce7c72e48b6100a744596e0acf57f2826 | MIT |
| awesome-gamedev-agent-skills | disciplines (15) + genres (9) | https://github.com/gamedev-skills/awesome-gamedev-agent-skills | 523eb36dee00ab9c4c1d7a5eff1406e49ea5bc10 | Apache-2.0 |

Notes
- Start bigger Three.js work with `threejs-game-director`; it routes to the other threejs-* skills.
- threejs-3d-generator, threejs-image-generator and threejs-audio-generator call paid APIs and need TRIPO_API_KEY, GEMINI_API_KEY or ELEVENLABS_API_KEY. Without a key they won't run; the rest need none.
- pixelfx clones https://github.com/patch-gg/pixelfx next to the project the first time it's used.
- To update: re-copy the skill folders from the sources above.
