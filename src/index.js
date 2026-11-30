'use strict';

const obsidian = require('obsidian');
const { Plugin } = obsidian;
const { registerSpiralBlock } = require('./services/spiral-block');
const { VIEW_TYPE, LEGACY_VIEW_TYPE, PLUGIN_ID, DEFAULT_SETTINGS } = require('./constants');
const { normalizeSettings } = require('./utils/settings');
const { WellshomeView } = require('./view/wellshome-view');
const { WellshomeSettingTab } = require('./ui/settings-tab');

class WellshomePlugin extends Plugin {
  async onload() {
    await this.loadSettings();

    this.saveTimer = null;
    this.emptyCheckTimer = null;
    this.isOpeningHome = false;
    this.openingPromise = null;
    this.unloading = false;

    this.registerView(VIEW_TYPE, (leaf) => new WellshomeView(leaf, this));

    this.addRibbonIcon('home', '打开 Wellshome 工作台', () => {
      void this.activateView();
    });

    this.addCommand({
      id: 'open',
      name: '打开工作台主页',
      callback: () => {
        void this.activateView();
      },
    });

    this.addCommand({
      id: 'open-settings',
      name: '打开工作台设置',
      callback: () => {
        const activeLeaf = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
        if (activeLeaf && activeLeaf.view instanceof WellshomeView) {
          activeLeaf.view.openSettings();
        } else {
          this.app.setting?.open?.();
          this.app.setting?.openTabById?.(this.manifest?.id || PLUGIN_ID);
        }
      },
    });

    this.addSettingTab(new WellshomeSettingTab(this.app, this));

    registerSpiralBlock(this, obsidian);

    this.app.workspace.onLayoutReady(() => {
      if (this.unloading) return;
      this.registerHomepageLifecycleEvents();
      void this.initializeHomepageOnLayoutReady();
    });
  }

  async loadSettings() {
    const raw = await this.loadData();
    this.settings = normalizeSettings(DEFAULT_SETTINGS, raw || {});
  }

  scheduleSaveSettings() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.saveData(this.settings);
    }, 200);
  }

  updateSettings(patch, opts = {}) {
    if (!patch || typeof patch !== 'object') return;
    const changedKeys = Object.keys(patch);
    this.settings = normalizeSettings(this.settings, patch);
    this.scheduleSaveSettings();

    const leaves = this.app.workspace.getLeavesOfType ? this.app.workspace.getLeavesOfType(VIEW_TYPE) : [];
    for (const leaf of leaves) {
      if (leaf?.view && typeof leaf.view.applySettingsChange === 'function') {
        leaf.view.applySettingsChange(changedKeys, opts);
      }
    }
  }

  isRootLeaf(leaf) {
    if (!leaf) return false;
    const root = this.app.workspace.rootSplit;
    if (root && typeof leaf.getRoot === 'function') {
      return leaf.getRoot() === root;
    }
    return true;
  }

  isRootEmptyLeaf(leaf) {
    if (!this.isRootLeaf(leaf)) return false;
    const viewType = leaf.view && typeof leaf.view.getViewType === 'function' ? leaf.view.getViewType() : '';
    return viewType === 'empty';
  }

  getRootLeaves() {
    const leaves = [];
    if (typeof this.app.workspace.iterateRootLeaves === 'function') {
      this.app.workspace.iterateRootLeaves((leaf) => leaves.push(leaf));
    } else if (typeof this.app.workspace.iterateAllLeaves === 'function') {
      this.app.workspace.iterateAllLeaves((leaf) => {
        if (this.isRootLeaf(leaf)) {
          leaves.push(leaf);
        }
      });
    }
    return leaves;
  }

  getRootHomeLeaves() {
    const matched = [];
    const seen = new Set();
    const pushIfRootHome = (leaf) => {
      if (!leaf || seen.has(leaf) || !this.isRootLeaf(leaf)) return;
      const stateType = typeof leaf.getViewState === 'function' ? leaf.getViewState()?.type : '';
      const viewType = leaf.view && typeof leaf.view.getViewType === 'function' ? leaf.view.getViewType() : '';
      if (stateType === VIEW_TYPE || viewType === VIEW_TYPE) {
        seen.add(leaf);
        matched.push(leaf);
      }
    };

    const byType = this.app.workspace.getLeavesOfType ? this.app.workspace.getLeavesOfType(VIEW_TYPE) : [];
    for (const leaf of byType || []) {
      if (this.isRootLeaf(leaf) && !seen.has(leaf)) {
        seen.add(leaf);
        matched.push(leaf);
      }
    }
    for (const leaf of this.getRootLeaves()) {
      pushIfRootHome(leaf);
    }
    return matched;
  }

  async focusLeaf(leaf) {
    if (!leaf) return null;
    if (typeof this.app.workspace.revealLeaf === 'function') {
      await this.app.workspace.revealLeaf(leaf);
    }
    if (typeof this.app.workspace.setActiveLeaf === 'function') {
      this.app.workspace.setActiveLeaf(leaf, { focus: true });
    }
    return leaf;
  }

  async activateView(targetLeaf) {
    if (this.unloading) return null;
    if (this.openingPromise) return this.openingPromise;
    this.isOpeningHome = true;
    this.openingPromise = (async () => {
      try {
        const existingRoot = this.getRootHomeLeaves();
        if (existingRoot.length > 0) {
          return await this.focusLeaf(existingRoot[0]);
        }

        const leaf = targetLeaf || this.app.workspace.getLeaf('tab');
        if (!leaf) return null;
        await leaf.setViewState({ type: VIEW_TYPE, active: true });
        return await this.focusLeaf(leaf);
      } finally {
        this.isOpeningHome = false;
        this.openingPromise = null;
      }
    })();
    return this.openingPromise;
  }

  async migrateLegacyViewLeaves() {
    if (this.unloading || !LEGACY_VIEW_TYPE || LEGACY_VIEW_TYPE === VIEW_TYPE) return;

    const legacyLeaves = [];
    const seen = new Set();
    const collect = (leaf) => {
      if (!leaf || seen.has(leaf)) return;
      const stateType = typeof leaf.getViewState === 'function' ? leaf.getViewState()?.type : '';
      const viewType = leaf.view && typeof leaf.view.getViewType === 'function' ? leaf.view.getViewType() : '';
      if (stateType === LEGACY_VIEW_TYPE || viewType === LEGACY_VIEW_TYPE) {
        seen.add(leaf);
        legacyLeaves.push(leaf);
      }
    };

    if (typeof this.app.workspace.iterateAllLeaves === 'function') {
      this.app.workspace.iterateAllLeaves(collect);
    } else if (typeof this.app.workspace.iterateRootLeaves === 'function') {
      this.app.workspace.iterateRootLeaves(collect);
    } else if (typeof this.app.workspace.getLeavesOfType === 'function') {
      for (const leaf of this.app.workspace.getLeavesOfType(LEGACY_VIEW_TYPE) || []) {
        collect(leaf);
      }
    }

    if (legacyLeaves.length === 0) return;

    const existingNew = this.app.workspace.getLeavesOfType ? this.app.workspace.getLeavesOfType(VIEW_TYPE) : [];
    let hasNewView = Boolean(existingNew && existingNew.length > 0);
    this.isOpeningHome = true;
    try {
      for (const leaf of legacyLeaves) {
        if (this.unloading) return;
        if (!hasNewView && typeof leaf.setViewState === 'function') {
          const currentState = typeof leaf.getViewState === 'function' ? leaf.getViewState() || {} : {};
          const nextState = {
            type: VIEW_TYPE,
            state: (currentState && typeof currentState.state === 'object' && currentState.state) || {},
          };
          if (typeof currentState?.pinned === 'boolean') nextState.pinned = currentState.pinned;
          if (typeof currentState?.active === 'boolean') nextState.active = currentState.active;
          try {
            await leaf.setViewState(nextState);
            hasNewView = true;
          } catch (_err) {
            // 单个旧视图迁移失败时跳过，避免影响后续启动流程
          }
        } else if (typeof leaf.detach === 'function') {
          leaf.detach();
        }
      }
    } finally {
      this.isOpeningHome = false;
    }
  }

  async initializeHomepageOnLayoutReady() {
    try {
      await this.migrateLegacyViewLeaves();
    } catch (_err) {
      // 迁移异常不应阻断启动主页打开
    }
    if (this.unloading) return;
    if (this.settings.openOnStartup) {
      await this.openStartupHomepage();
    }
  }

  async openStartupHomepage() {
    const existingRoot = this.getRootHomeLeaves();
    if (existingRoot.length > 0) {
      await this.activateView();
      return;
    }

    const rootLeaves = this.getRootLeaves();
    const emptyLeaf = rootLeaves.find((l) => this.isRootEmptyLeaf(l));
    await this.activateView(emptyLeaf || undefined);
  }

  registerHomepageLifecycleEvents() {
    this.registerEvent(
      this.app.workspace.on('layout-change', () => {
        if (this.unloading || !this.settings.openOnEmpty) return;
        if (this.emptyCheckTimer) clearTimeout(this.emptyCheckTimer);
        this.emptyCheckTimer = setTimeout(() => {
          this.emptyCheckTimer = null;
          if (this.unloading || this.isOpeningHome) return;
          const rootLeaves = this.getRootLeaves();
          if (rootLeaves.length === 1 && this.isRootEmptyLeaf(rootLeaves[0])) {
            void this.activateView(rootLeaves[0]);
          }
        }, 120);
      })
    );

    this.registerEvent(
      this.app.workspace.on('active-leaf-change', (leaf) => {
        if (this.unloading || this.isOpeningHome || !this.settings.openOnNewEmptyTab) return;
        if (this.isRootEmptyLeaf(leaf)) {
          void this.activateView(leaf);
        }
      })
    );
  }

  onunload() {
    this.unloading = true;
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
      void this.saveData(this.settings);
    }
    if (this.emptyCheckTimer) {
      clearTimeout(this.emptyCheckTimer);
      this.emptyCheckTimer = null;
    }
  }
}

module.exports = WellshomePlugin;
