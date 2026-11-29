'use strict';

/**
 * 获取已启用的社区插件实例；未安装或未启用时返回 null。
 */
function getEnabledCommunityPlugin(app, pluginId) {
  const plugins = app?.plugins;
  if (!plugins) return null;
  const enabled = plugins.enabledPlugins;
  if (enabled && typeof enabled.has === 'function' && enabled.size > 0 && !enabled.has(pluginId)) {
    return null;
  }
  return (typeof plugins.getPlugin === 'function' ? plugins.getPlugin(pluginId) : null) || plugins.plugins?.[pluginId] || null;
}

/**
 * 检测可能与 Wellshome「启动时打开工作台」冲突的外部或核心插件配置。
 */
function detectStartupConflicts(app) {
  const conflicts = [];

  const naut = getEnabledCommunityPlugin(app, 'nautilus-spiral');
  if (naut && naut.settings?.openTodayOnStartup !== false) {
    conflicts.push({
      id: 'nautilus-spiral',
      pluginName: 'Nautilus Spiral（螺旋日程）',
      settingLabel: '状态栏、音效与启动 → 启动时打开今天的日记',
      reason: '启动 600ms 后会用今日日注覆盖或抢占工作台焦点，建议关闭。',
    });
  }

  const dailyEntry =
    app?.internalPlugins?.getPluginById?.('daily-notes') ||
    app?.internalPlugins?.plugins?.['daily-notes'] ||
    null;
  let dailyAutorun = false;
  if (dailyEntry) {
    dailyAutorun =
      dailyEntry.enabled === true &&
      (dailyEntry.instance?.options?.autorun === true || dailyEntry.options?.autorun === true);
  } else {
    const dailyInst = app?.internalPlugins?.getEnabledPluginById?.('daily-notes');
    dailyAutorun = dailyInst?.options?.autorun === true;
  }
  if (dailyAutorun) {
    conflicts.push({
      id: 'daily-notes',
      pluginName: 'Obsidian 核心插件「日记」',
      settingLabel: '日记 → 启动时打开日记',
      reason: '启动时会自动打开今日日注并抢占工作台焦点，建议关闭。',
    });
  }

  const comp = getEnabledCommunityPlugin(app, 'components');
  const hp = comp?.settings?.homepage;
  const hasHomepagePath = Boolean(
    (typeof hp?.path === 'string' && hp.path.trim()) ||
      (typeof hp?.mobilePath === 'string' && hp.mobilePath.trim())
  );
  if (hp?.showOnStartup === true && hasHomepagePath) {
    conflicts.push({
      id: 'components',
      pluginName: 'Components',
      settingLabel: 'Homepage → 启动时打开主页',
      reason: '与 Wellshome 启动主页冲突，建议关闭。',
    });
  }

  return conflicts;
}

module.exports = {
  getEnabledCommunityPlugin,
  detectStartupConflicts,
};
