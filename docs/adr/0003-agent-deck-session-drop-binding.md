# 3. 通过零侵入混合适配层实现 Agent Deck 会话拖拽挂为日注子块

Status: accepted

工作台「日注时间轴」需要支持从 Agent Deck 面板直接将会话卡片拖放到任意已有时间轴条目上，在对应日注文件中完成与 Agent Deck 一致的会话绑定与后续持续回写。我们决定仅在 `wellshome`（`carrot-home`）侧新增混合适配层 `src/services/agent-deck-adapter.js`，以「仅挂为子块」模式写回日注文件，并在文件已处于编辑模式时委派给 Agent Deck 原生 `bindSessionAt`、文件未打开或处于阅读模式时由适配层按同构规则直接写盘并同步 Agent Deck 运行时状态；同时以纯 JS 实现 UTF-8 SHA-256，保持移动端零 Node 内置依赖约束。

## Considered Options

- **仅改 `wellshome`（混合适配层 + 纯「挂为子块」，已采纳）**：
  - 始终不改写日注时间轴条目的母块原文（保护 `- [I]` 闪念、时间戳、复选框），仅将绑定会话作为缩进子块挂入条目末尾，并按同构规则迁移同一日注中已有的 `🤖` 自动记录块（保留原 `^blockId` 与轮次）。
  - 目标日注已在编辑模式打开时调用 Agent Deck 原生 `bindSessionAt(cm, line, data, { below: false, direct: false })`；未打开或处于阅读模式时由 `planChildSessionBind` 直接改写文件并同步 `taskBindings`、`markBound`、`journalSync.run({ force: true })` 与 `refreshUI()`，避免闪开多余标签页。
  - 在 `src/services/agent-deck-adapter.js` 中内置纯 JS SHA-256 计算 `shortSessionId`，与 Agent Deck `crypto.createHash('sha256')` 结果逐位一致且不引入 `crypto` 等 Node 内置模块。
- **未打开日注时强制打开新标签页再调用原生 `bindSessionAt`**：可复用 100% 原生逻辑，但拖放时会自动切走工作台或闪烁打开日注标签页，破坏工作台沉浸操作体验。
- **直接修补第三方 `agent-deck` 插件增加文件级公开 API**：零逻辑重复，但第三方插件随社区版本更新时会直接覆盖本地补丁，维护脆弱。

## Consequences

- `agent-deck` 插件升级不会破坏 `wellshome` 的文件写入与胶囊展示逻辑，仅需关注 `application/x-agent-deck-session` 拖拽载荷与 `bindSessionAt` / `openSession` 运行时签名。
- 当历史日注未在编辑器中打开时，Agent Deck 的后台 `journalSync` 默认仅同步当日日注，历史日注仍可完成静态挂入与 `🔗` 跳转，但不会在后台持续追加新轮次。
