import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

const projectRoot = resolve(process.cwd(), '..');
const outputRoot = resolve(projectRoot, 'effect-previews');
const selectionHtml = resolve(projectRoot, 'effect-selection.html');
const scenesPath = resolve(projectRoot, 'scenes.json');
const effectSelectionPath = resolve(projectRoot, 'selections', 'effects.json');
const scale = process.env.EFFECT_SELECT_SCALE ?? '0.34';
const concurrency = process.env.EFFECT_SELECT_CONCURRENCY ?? '2';
const forceRender = process.env.FORCE_EFFECT_PREVIEWS === '1';

const effects = [
  {
    id: 'none',
    name: 'No effect',
    family: 'baseline',
    note: 'plain selected video frame with no overlay',
  },
  {
    id: 'ato-chill',
    name: 'ATO Chill Track',
    family: 'ato',
    note: 'calm planar metadata, safest default for consistency',
  },
  {
    id: 'ato-soft-panels',
    name: 'ATO Soft Panels',
    family: 'ato',
    note: 'soft editorial panels for quiet interior shots',
  },
  {
    id: 'ato-object-labels',
    name: 'ATO Object Labels',
    family: 'ato',
    note: 'small observational labels attached to details',
  },
  {
    id: 'ato-frame-notes',
    name: 'ATO Frame Notes',
    family: 'ato',
    note: 'viewfinder marks and still composition notes',
  },
  {
    id: 'ato-diary-card',
    name: 'ATO Diary Card',
    family: 'ato',
    note: 'personal memory-card feeling, soft and restrained',
  },
  {
    id: 'ato-window-track',
    name: 'ATO Window Track',
    family: 'ato',
    note: 'surface tracking for walls, windows, doors, and planes',
  },
  {
    id: 'glass-echo',
    name: 'Glass Echo',
    family: 'music',
    note: 'subtle music response with modern glass feel',
  },
  {
    id: 'film-contact-sheet',
    name: 'Film Contact Sheet',
    family: 'texture',
    note: 'analog texture for nostalgic or still sections',
  },
];

if (!existsSync(scenesPath)) {
  throw new Error(`Cannot find ${scenesPath}`);
}

const scenes = JSON.parse(readFileSync(scenesPath, 'utf8')).scenes ?? [];
const savedEffectSelection = existsSync(effectSelectionPath)
  ? JSON.parse(readFileSync(effectSelectionPath, 'utf8'))
  : null;
mkdirSync(outputRoot, {recursive: true});

const rows = [];

for (const scene of scenes) {
  const sceneDir = resolve(outputRoot, scene.scene_name);
  mkdirSync(sceneDir, {recursive: true});

  for (const effect of effects) {
    const outputPath = resolve(sceneDir, `${effect.id}.png`);
    const props = JSON.stringify({
      sceneId: scene.id,
      visualStyle: effect.id,
    });

    if (forceRender || !existsSync(outputPath)) {
      console.log(`Rendering ${scene.scene_name} / ${effect.id}`);
      const result = spawnSync(
        'npx',
        [
          'remotion',
          'still',
          'src/index.ts',
          'scene-effect-preview',
          outputPath,
          `--props=${props}`,
          `--scale=${scale}`,
          '--overwrite',
        ],
        {
          cwd: process.cwd(),
          stdio: 'inherit',
        }
      );

      if (result.status !== 0) {
        throw new Error(`Failed to render ${scene.scene_name} / ${effect.id}`);
      }
    } else {
      console.log(`Using existing ${scene.scene_name} / ${effect.id}`);
    }

    rows.push({
      scene,
      effect,
      image: `effect-previews/${scene.scene_name}/${effect.id}.png`,
    });
  }
}

const currentSelection = Object.fromEntries(
  scenes.map((scene) => [scene.scene_name, 'none'])
);
for (const item of savedEffectSelection?.scenes ?? []) {
  currentSelection[item.scene_name] = item.effect_id ?? 'none';
}
const embeddedSelection = JSON.stringify(savedEffectSelection);

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Scene effect selection</title>
  <style>
    :root {
      color-scheme: dark;
      background: #0b0c0e;
      color: #f3f5ef;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    body { margin: 0; background: #0b0c0e; }
    .topbar {
      position: sticky;
      top: 0;
      z-index: 6;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 18px;
      padding: 18px 28px;
      background: rgba(11, 12, 14, 0.94);
      border-bottom: 1px solid rgba(255,255,255,0.12);
      backdrop-filter: blur(16px);
    }
    h1 { margin: 0; font-size: 22px; letter-spacing: 0; }
    .topbar p { margin: 5px 0 0; color: #aab0aa; font-size: 13px; }
    button {
      border: 1px solid rgba(255,255,255,0.18);
      border-radius: 6px;
      padding: 10px 14px;
      background: #e9eee7;
      color: #101214;
      font-weight: 700;
      cursor: pointer;
    }
    .scene-tabs {
      position: sticky;
      top: 77px;
      z-index: 5;
      display: flex;
      gap: 8px;
      overflow-x: auto;
      padding: 12px 28px;
      background: rgba(11, 12, 14, 0.92);
      border-bottom: 1px solid rgba(255,255,255,0.08);
      backdrop-filter: blur(16px);
    }
    .scene-tab {
      flex: 0 0 auto;
      border: 1px solid rgba(255,255,255,0.16);
      border-radius: 999px;
      padding: 8px 12px;
      background: #151719;
      color: #d9ddd5;
      font-size: 12px;
      font-weight: 750;
    }
    .scene-tab.is-active {
      border-color: rgba(183,238,203,0.95);
      background: #e9eee7;
      color: #101214;
    }
    .scene-tab.has-effect:not(.is-active) {
      border-color: rgba(154,211,178,0.7);
      color: #bff0cf;
    }
    main { max-width: 1760px; margin: 0 auto; padding: 28px 32px 52px; }
    .scene { display: none; padding: 24px 0 48px; }
    .scene.is-active { display: block; }
    .eyebrow { margin: 0 0 8px; color: #98a49b; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; }
    h2 { margin: 0 0 10px; font-size: 24px; }
    .lyrics { max-width: 1040px; margin: 0 0 10px; color: #d6dad1; line-height: 1.5; }
    .hint { margin: 0 0 22px; color: #a9b9ad; font-size: 13px; }
    .grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 22px;
      align-items: start;
    }
    .effect-card {
      position: relative;
      display: block;
      overflow: hidden;
      border: 1px solid rgba(255,255,255,0.12);
      border-radius: 8px;
      background: #151719;
      cursor: pointer;
    }
    .effect-card:has(input:checked), .effect-card.is-selected {
      border-color: rgba(183, 238, 203, 0.95);
      background: #18201d;
      box-shadow: 0 0 0 1px rgba(183,238,203,0.18) inset;
    }
    .effect-card input { position: absolute; opacity: 0; pointer-events: none; }
    .select-mark {
      position: absolute;
      left: 12px;
      top: 12px;
      z-index: 2;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 32px;
      padding: 6px 10px;
      border: 1px solid rgba(255,255,255,0.34);
      border-radius: 999px;
      background: rgba(9,10,12,0.72);
      color: #f4f6f1;
      font-size: 12px;
      font-weight: 700;
      backdrop-filter: blur(12px);
    }
    .select-mark span {
      width: 14px;
      height: 14px;
      border: 2px solid rgba(255,255,255,0.72);
      border-radius: 999px;
      box-sizing: border-box;
    }
    .select-mark strong { display: none; }
    .effect-card:has(input:checked) .select-mark,
    .effect-card.is-selected .select-mark {
      border-color: rgba(183,238,203,0.95);
      background: rgba(22,38,29,0.9);
      color: #c8f6d7;
    }
    .effect-card:has(input:checked) .select-mark span,
    .effect-card.is-selected .select-mark span {
      border-color: #c8f6d7;
      background: radial-gradient(circle, #c8f6d7 0 38%, transparent 42%);
    }
    .effect-card:has(input:checked) .select-mark strong,
    .effect-card.is-selected .select-mark strong { display: inline; }
    img { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; background: #050607; }
    .body { padding: 15px 16px 17px; }
    .title { font-size: 16px; font-weight: 750; }
    .meta { margin: 8px 0 0; color: #a7ada5; font-size: 13px; line-height: 1.35; }
    .status { color: #aab0aa; font-size: 13px; min-width: 220px; text-align: right; }
    @media (max-width: 1180px) {
      .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 760px) {
      .topbar { position: static; align-items: flex-start; flex-direction: column; }
      .scene-tabs { position: static; padding: 10px 16px; }
      main { padding: 22px 16px 36px; }
      .grid { grid-template-columns: 1fr; gap: 16px; }
    }
  </style>
</head>
<body>
  <div class="topbar">
    <div>
      <h1>Scene effect selection</h1>
      <p>Pick zero or one effect per scene. Click a selected effect again to return that scene to No effect.</p>
    </div>
    <div>
      <button id="save" type="button">Save selection</button>
      <button id="download" type="button">Download JSON</button>
      <span id="status" class="status"></span>
    </div>
  </div>
  <nav class="scene-tabs" aria-label="Scene selector">
    ${scenes
      .map(
        (scene, index) =>
          `<button class="scene-tab${index === 0 ? ' is-active' : ''}" type="button" data-target="${scene.scene_name}">${scene.scene_name}</button>`
      )
      .join('')}
  </nav>
  <main>
    ${scenes
      .map((scene, sceneIndex) => {
        const sceneRows = rows.filter((row) => row.scene.scene_name === scene.scene_name);
        const selected = currentSelection[scene.scene_name] ?? 'none';
        return `<section class="scene${sceneIndex === 0 ? ' is-active' : ''}" data-scene="${scene.scene_name}">
      <p class="eyebrow">${scene.scene_name} · ${scene.start.toFixed(2)}-${scene.end.toFixed(2)}</p>
      <h2>${scene.mood.join(', ')}</h2>
      <p class="lyrics">${scene.lyrics}</p>
      <p class="hint">Recommendation: leave quiet footage clean when it already works; use mostly ATO effects for coherence, with Glass Echo or Film Contact Sheet as occasional accents.</p>
      <div class="grid">
        ${sceneRows
          .map(
            ({effect, image}) => `<label class="effect-card" for="${scene.scene_name}-${effect.id}">
          <input id="${scene.scene_name}-${effect.id}" type="radio" name="${scene.scene_name}" value="${effect.id}" ${
            effect.id === selected ? 'checked' : ''
          } />
          <div class="select-mark"><span></span><strong>Selected</strong></div>
          <img data-src="${image}" alt="${scene.scene_name} ${effect.name}" loading="lazy" />
          <div class="body">
            <div class="title">${effect.name}</div>
            <div class="meta">${effect.family} · ${effect.note}</div>
          </div>
        </label>`
          )
          .join('')}
      </div>
    </section>`;
      })
      .join('')}
  </main>
  <script>
    const status = document.getElementById('status');
    const storageKey = 'music-video-effect-selection:' + location.pathname;
    const projectSelection = ${embeddedSelection};
    const sceneTabs = [...document.querySelectorAll('.scene-tab')];
    const scenes = [...document.querySelectorAll('.scene')];

    function loadSceneImages(sceneName) {
      const scene = document.querySelector('.scene[data-scene="' + sceneName + '"]');
      if (!scene) return;
      scene.querySelectorAll('img[data-src]').forEach((img) => {
        img.src = img.dataset.src;
        img.removeAttribute('data-src');
      });
    }

    function setActiveScene(sceneName) {
      scenes.forEach((scene) => {
        scene.classList.toggle('is-active', scene.dataset.scene === sceneName);
      });
      sceneTabs.forEach((tab) => {
        tab.classList.toggle('is-active', tab.dataset.target === sceneName);
      });
      loadSceneImages(sceneName);
      window.scrollTo({top: 0, behavior: 'smooth'});
    }

    function collectSelection() {
      return {
        schema_version: '1.0',
        generated_at: new Date().toISOString(),
        scenes: [...document.querySelectorAll('.scene')].map((scene) => {
          const sceneName = scene.dataset.scene;
          const checked = scene.querySelector(\`input[name="\${sceneName}"]:checked\`);
          const value = checked ? checked.value : 'none';
          return {
            scene_name: sceneName,
            effect_id: value === 'none' ? null : value,
            parameters: {}
          };
        }),
      };
    }

    function syncCards() {
      document.querySelectorAll('.effect-card').forEach((card) => {
        const input = card.querySelector('input[type="radio"]');
        card.classList.toggle('is-selected', Boolean(input && input.checked));
      });
      sceneTabs.forEach((tab) => {
        const checked = document.querySelector(
          '.scene[data-scene="' + tab.dataset.target + '"] input[type="radio"]:checked'
        );
        tab.classList.toggle('has-effect', Boolean(checked && checked.value !== 'none'));
      });
    }

    function applySelection(selection) {
      if (!selection || !Array.isArray(selection.scenes)) return 0;
      let restored = 0;
      selection.scenes.forEach((item) => {
        const value = item.effect_id || 'none';
        const input = document.querySelector(\`input[name="\${item.scene_name}"][value="\${value}"]\`);
        if (input) {
          input.checked = true;
          restored += 1;
        }
      });
      syncCards();
      return restored;
    }

    function selectionText() {
      return JSON.stringify(collectSelection(), null, 2);
    }

    function saveSelection() {
      const text = selectionText();
      localStorage.setItem(storageKey, text);
      const encoded = encodeURIComponent(text);
      history.replaceState(null, '', '#effects=' + encoded);
      return text;
    }

    function restoreSelection() {
      try {
        const hash = location.hash.startsWith('#effects=')
          ? decodeURIComponent(location.hash.slice('#effects='.length))
          : '';
        if (hash && applySelection(JSON.parse(hash)) > 0) {
          status.textContent = 'Restored URL selection.';
          return;
        }
      } catch {}
      try {
        if (projectSelection && applySelection(projectSelection) > 0) {
          status.textContent = 'Restored project selection.';
          return;
        }
      } catch {}
      try {
        const localText = localStorage.getItem(storageKey);
        if (localText && applySelection(JSON.parse(localText)) > 0) {
          status.textContent = 'Restored browser selection.';
        }
      } catch {}
    }

    sceneTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        setActiveScene(tab.dataset.target);
      });
    });

    document.querySelectorAll('.effect-card').forEach((card) => {
      card.addEventListener('pointerdown', () => {
        const input = card.querySelector('input[type="radio"]');
        card.dataset.wasSelected = input && input.checked ? '1' : '0';
      });

      card.addEventListener('click', (event) => {
        const input = card.querySelector('input[type="radio"]');
        if (!input) return;
        event.preventDefault();
        const scene = card.closest('.scene');
        const none = scene ? scene.querySelector('input[value="none"]') : null;

        if (input.value !== 'none' && card.dataset.wasSelected === '1' && none) {
          none.checked = true;
          status.textContent = 'Selection cleared for this scene.';
        } else {
          input.checked = true;
          status.textContent = 'Selection saved in this browser.';
        }

        syncCards();
        saveSelection();
      });
    });

    document.querySelectorAll('input[type="radio"]').forEach((input) => {
      input.addEventListener('change', () => {
        syncCards();
        saveSelection();
        status.textContent = 'Selection saved in this browser.';
      });
    });

    document.getElementById('save').addEventListener('click', () => {
      saveSelection();
      status.textContent = 'Selection saved.';
    });

    document.getElementById('download').addEventListener('click', () => {
      const blob = new Blob([saveSelection()], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'effect-selection.json';
      link.click();
      URL.revokeObjectURL(url);
      status.textContent = 'Effect selection JSON downloaded.';
    });

    restoreSelection();
    syncCards();
    const firstActive = document.querySelector('.scene.is-active');
    if (firstActive) {
      loadSceneImages(firstActive.dataset.scene);
    }
  </script>
</body>
</html>
`;

writeFileSync(selectionHtml, html);
console.log(`Effect selection written to ${selectionHtml}`);
