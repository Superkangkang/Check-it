// DeLab 全局多语言：语言状态、字典与 React hook
//
// 约定：
//   1. 组件文案统一走 t('namespace.key')，不要在 JSX 里写死中文。
//   2. 语言持久化在 chrome.storage.local（扩展页同时镜像到 localStorage），
//      切换后用订阅事件驱动 React 重渲染，并同步 <html lang>。
//   3. 中英文都必须补齐，缺失时回落中文，再回落 key 本身。

import { useSyncExternalStore } from 'react';

export type Locale = 'zh-CN' | 'en-US';

export const LOCALES: Array<{ value: Locale; label: string }> = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en-US', label: 'English' },
];

const LOCALE_KEY = 'delab-locale';

const zh = {
  // 通用
  'common.save': '保存',
  'common.cancel': '取消',
  'common.close': '关闭',
  'common.delete': '删除',
  'common.edit': '编辑',
  'common.test': '测试',
  'common.testing': '测试中…',
  'common.refresh': '刷新',
  'common.apply': '应用',
  'common.enabled': '开启',
  'common.disabled': '关闭',

  // 设置中心
  'nav.general': '通用',
  'nav.sync': '同步文档',
  'general.title': '通用',
  'general.basic': '基础设置',
  'general.theme': '主题',
  'general.themeDesc': '选择界面模式',
  'general.themeLight': '亮色',
  'general.themeDark': '暗色',
  'general.language': '语言',
  'general.languageDesc': '选择您喜欢的按钮标签和应用内其他文本的语言',
  'settings.title': '设置',
  'settings.loading': '正在读取配置…',

  // 同步文档列表
  'sync.title': '同步文档',
  'sync.cardTitle': '同步文档管理',
  'sync.cardDesc': '管理已添加的同步文档，可编辑、测试或添加新的文档。',
  'sync.add': '+ 添加文档',
  'sync.refresh': '刷新列表',
  'sync.soon': '即将支持',
  'sync.emptyTag': '同步文档',
  'sync.emptyTitle': '什么是同步文档？',
  'sync.emptyDesc': '把走查评论同步到团队文档，方便汇总和跟进。添加一份文档后，评论可以一键写入表格。',
  'sync.default': '默认',
  'sync.defaultTitle': '默认同步文档',
  'sync.setDefault': '设为默认文档',
  'sync.setDefaultDisabled': '停用文档不能设为默认',
  'sync.more': '更多操作',
  'sync.test': '测试同步',
  'sync.enable': '启用',
  'sync.disable': '停用',
  'sync.deleteConfirm': '删除「{name}」后，已同步记录仍保留。确定删除？',
  'sync.noResponse': '后台无响应，请重新加载扩展后再试',
  'sync.testOk': '「{name}」测试记录已写入',
  'sync.testFail': '「{name}」写入失败：{message}',
  'sync.sendFail': '发送失败，请重新加载扩展后再试',
  'provider.wecom': '企业微信',
  'provider.feishu': '飞书',
  'provider.dingtalk': '钉钉',

  // 配置弹窗
  'editor.addTitle': '添加文档',
  'editor.editTitle': '编辑文档',
  'editor.name': '名称',
  'editor.namePlaceholder': '例如：走查-主表',
  'editor.nameRequired': '请填写名称',
  'editor.copyPrompt': '复制建表提示词',
  'editor.copied': '已复制',
  'editor.copyPromptTitle': '复制建表提示词，粘贴给企微文档的 AI 建表',
  'editor.copyOk': '复制成功，请粘贴到企业微信AI助理辅助建表',
  'editor.copyFail': '复制失败，请手动选中复制',
  'editor.address': '文档地址',
  'editor.addressPath': '操作路径：打开企业微信智能表格 - 更多 - 接收外部数据 - 复制 Webhook 地址。',
  'editor.showAddress': '显示完整地址',
  'editor.hideAddress': '隐藏',
  'editor.mapping': '文档字段映射',
  'editor.mappingPath': '常用字段直接填 FIELD_ID 即可；也可以在下面粘贴「字段名 + FIELD_ID」两列文本批量导入。',
  'editor.mappingPlaceholder': '可选：粘贴字段列表或「字段名 + FIELD_ID」两列文本',
  'editor.primaryFields': '常用字段',
  'editor.fieldIdPlaceholder': '粘贴该列的 FIELD_ID',
  'editor.parse': '解析映射',
  'editor.clear': '清空',
  'editor.testing': '测试中…',
  'editor.noResponse': '后台无响应',
  'editor.testOk': '测试记录已写入',
  'editor.testFail': '写入失败（{code}）',
  'editor.sendFail': '发送失败',
  'editor.fixErrors': '请先修正标红的配置项',
  'editor.enableFirst': '请先启用该同步文档',
  'editor.matched': '已匹配 {count} 项',
  'editor.matchedMissing': '已匹配 {count} 项，还缺 {rest} 项',
  'editor.matchedUnrecognized': '已匹配 {count} 项；未识别：{names}{more}',
  'editor.noMatched': '没有可匹配的字段，请检查粘贴内容',
  'editor.missingRequired': '缺少必填映射',
  'editor.unmatched': '未匹配',
  'editor.matchedChip': '已匹配 {matched} / {total}',

  // 表格字段
  'field.commentId': '评论ID',
  'field.body': '评论内容',
  'field.url': '页面链接',
  'field.pageTitle': '页面标题',
  'field.site': '站点',
  'field.selector': '元素选择器',
  'field.domPath': 'DOM 路径',
  'field.elementText': '元素文案',
  'field.component': '组件 / 源码',
  'field.createdAt': '评论时间',
  'field.snapshot': '截图',
  'field.status': '状态',
  'field.batch': '评论批次',

  // 走查批次
  'batch.label': '批次',
  'batch.default': '默认批次',
  'batch.create': '新建批次',
  'batch.manage': '管理批次',
  'batch.rename': '重命名',
  'batch.delete': '删除批次',
  'batch.namePrompt': '批次名称',
  'batch.renamePrompt': '修改批次名称',
  'batch.deleteConfirm': '确认删除批次「{name}」？',
  'batch.deleteBlocked': '该批次下还有评论，不能删除',
  'batch.onlyOne': '至少保留一个批次',

  // 校验错误
  'error.addressRequired': '请填写企微文档地址',
  'error.addressFormat': '企微文档地址格式不正确',
  'error.addressHttps': '企微文档地址必须使用 https',
  'error.addressHost': '企微文档地址的域名必须是 {host}',
  'error.addressPath': '企微文档地址的路径必须是 {path}',
  'error.addressKey': '企微文档地址缺少 key 参数',
  'error.fieldRequired': '请填写「{field}」的 FIELD_ID',
  'error.fieldDuplicate': '与「{field}」填了同一个 FIELD_ID',
  'error.timeoutRange': '超时需在 3–30 秒之间',
  'error.notConfigured': '未配置',

  // 工作区
  'workspace.viewport': '视口尺寸',
  'workspace.fit': '适应画布',
  'workspace.preset.phone': '手机',
  'workspace.preset.tablet': '平板',
  'workspace.preset.laptop': '笔记本',
  'workspace.preset.desktop': '桌面',
  'workspace.width': '视口宽度',
  'workspace.height': '视口高度',
  'workspace.modeInspect': '走查',
  'workspace.modeComment': '评论',
  'workspace.modeBrowse': '浏览',
  'workspace.modeInspectTitle': '走查模式',
  'workspace.modeCommentTitle': '评论模式',
  'workspace.modeBrowseTitle': '浏览模式',
  'workspace.sizeTitle': '调整视口尺寸',
  'workspace.linkAria': '预览页面链接',
  'workspace.linkTitle': '粘贴链接后按回车加载',
  'workspace.linkPlaceholder': '粘贴页面链接，回车加载',
  'workspace.refreshDom': '刷新 DOM 结构',
  'workspace.waitingPage': '等待页面加载…',
  'workspace.preview': '设备预览',
  'workspace.loadingPage': '正在加载页面…',
  'workspace.embedFailTitle': '该页面仍无法嵌入预览',
  'workspace.embedFailDesc': '可能由 meta CSP 或浏览器策略限制。可以改用调试器视口模式，或直接关闭工作区。',
  'workspace.openDebugger': '用调试器视口打开',
  'workspace.browseTitle': '浏览器模式',
  'workspace.browseDesc': '页面保持可交互，切回「走查」即可选择元素',
  'workspace.noStyles': '页面未嵌入，无法读取样式',
  'workspace.connecting': '正在连接页面…',
  'workspace.commentImage': '评论截图',
  'workspace.httpOnly': '请输入 https 开头的链接',
  'workspace.noComments': '没有可复制的评论',
  'workspace.copiedComments': '已复制 {count} 条评论，粘贴给 AI 即可',
  'workspace.copyFailed': '复制失败，请再点一次',
  'workspace.expand': '展开',
  'workspace.collapse': '收起',
  'workspace.dom': 'DOM',
  'workspace.domTree': 'DOM 结构',
  'workspace.emptyHint': '点击页面元素查看样式',
  'workspace.themeToLight': '切换到亮色模式',
  'workspace.themeToDark': '切换到暗色模式',

  // 评论面板
  'comments.count': '{count} 条评论',
  'comments.copyAll': '复制全部',
  'comments.copyTable': '复制表格',
  'comments.copied': '已复制',
  'comments.syncAll': '同步全部',
  'comments.syncingAll': '同步中…',
  'comments.empty': '还没有评论',
  'comments.viewLarge': '查看大图',
  'comments.syncing': '同步中…',
  'comments.synced': '已同步',
  'comments.retry': '重试',
  'comments.sync': '同步',
  'comments.syncTitle': '同步到企微智能表格',
  'comments.syncFailed': '上次失败：{message}，点击重试',
  'comments.unknownError': '未知错误',
  'comments.resolve': '标记解决',
  'comments.edit': '编辑',
  'comments.save': '保存',
  'comments.cancel': '取消',
  'comments.defaultTag': '（默认）',

  // 页面浮层
  'overlay.comment': '评论',
  'overlay.addComment': '添加评论',
  'overlay.placeholder': '写下评论，回车提交',
  'overlay.copyForAi': '复制给 AI',
  'overlay.edit': '编辑',
  'overlay.editHint': '回车保存 · Esc 取消',
  'overlay.markResolved': '标记解决',
  'overlay.close': '关闭',
  'overlay.viewLarge': '查看大图',
  'overlay.sendTo': '发送到',
  'overlay.syncToTarget': '同步到{target}',
  'overlay.syncPickTarget': '同步到{target}（点击选择目标）',
  'overlay.syncNone': '同步到同步目标',
  'overlay.syncFail': '{target}同步失败：{message}',
  'overlay.syncPending': '同步中…{target}',
  'overlay.synced': '已同步到{target}',
  'overlay.syncFailHint': '（点击{action}）',
  'overlay.actionSettings': '打开设置',
  'overlay.actionRetry': '重试',
  'overlay.defaultBadge': '（默认）',

  // 页面模式切换器
  'switcher.browse': '浏览器',
  'switcher.inspect': '走查',
  'switcher.comment': '评论',
  'switcher.browseTitle': '浏览器模式 (A)',
  'switcher.inspectTitle': '走查模式 (C)',
  'switcher.commentTitle': '评论模式 (M)',
  'switcher.viewport': '视口',
  'switcher.viewportTitle': '调节网页视口尺寸',
  'switcher.exit': '退出插件',
  'switcher.viewportPanel': '视口尺寸',
  'switcher.width': '宽',
  'switcher.height': '高',
  'switcher.reset': '还原为窗口大小',
  'switcher.hint': '在新的标签页打开设备预览工作区：左侧拖边缘改视口尺寸，右侧同步显示样式面板',
  'switcher.viewportState': '视口 {width} × {height}（点击调节）',

  // 页面内 toast / 后台返回
  'toast.commentAdded': '评论已添加',
  'toast.elementGone': '元素已不在当前页面',
  'toast.noTargets': '未启用任何同步目标，请先在设置里添加',
  'toast.alreadySynced': '「{target}」已同步过，无需重复上报',
  'toast.syncedTo': '已同步到「{target}」',
  'toast.syncFailed': '同步失败：{message}',
  'toast.syncAllDone': '已同步 {ok} 条评论',
  'toast.syncAllMixed': '已同步 {ok} 条，{failed} 条失败',
  'toast.syncAllNothing': '没有需要同步的评论',
  'toast.copyNone': '没有可复制的评论',
  'toast.copyDone': '已复制 {count} 条评论，粘贴给 AI 即可',
  'toast.copyFailed': '复制失败，请再点一次',
  'toast.viewportFailed': '视口调整失败：请先关闭该标签页的 DevTools',
  'toast.viewportApplied': '视口 {width} × {height}',
  'toast.viewportReset': '视口已还原为窗口大小',
  'toast.previewFailed': '无法打开设备预览',
  'toast.previewOpened': '已在新标签页打开设备预览',
  'toast.backgroundNoResult': '扩展后台没有返回结果，请重试',
  'toast.backgroundNoResponse': '扩展后台无响应，请重试',
  'toast.configIncomplete': '目标配置不完整',
  'toast.emptyComment': '评论内容为空，无法上报',
  'toast.invalidTarget': '目标配置无效',
  'toast.backgroundFailed': '扩展后台处理失败，请重试',
  'toast.notConfigured': '配置不完整',
  'preview.tabTitle': 'Inspect Lab 设备预览',

  // 样式面板
  'panel.width': '宽',
  'panel.height': '高',
  'panel.sizeMode': '尺寸模式',
  'panel.sizeFixed': '固定',
  'panel.sizeHug': '适应',
  'panel.sizeFill': '填充',
  'panel.fixedWidth': '固定宽度（{value}）',
  'panel.fixedHeight': '固定高度（{value}）',
  'panel.hugContent': '适应内容',
  'panel.fillContainer': '填充容器',
  'panel.row': '横向排列',
  'panel.column': '纵向排列',
  'panel.wrap': '换行',
  'panel.unwrap': '取消换行',
  'panel.gapAuto': '自动撑开（space-between）',
  'panel.gapFixed': '改为固定间距',
  'panel.rotate': '旋转',
  'panel.resetRotate': '重置旋转',
  'panel.flipX': '水平翻转',
  'panel.flipY': '垂直翻转',
  'panel.absolute': '绝对定位',
  'panel.unabsolute': '取消绝对定位',
  'panel.colorFormat': '颜色格式',
  'panel.opacity': '不透明度',
  'panel.radius': '圆角',
  'panel.alpha': '透明度',
  'panel.mergeRadius': '合并为统一圆角',
  'panel.splitRadius': '分别设置四角',
  'panel.mergeSides': '合并为上下 / 左右',
  'panel.splitSides': '按四个方向编辑',
  'panel.top': '上',
  'panel.center': '中',
  'panel.right': '右',
  'panel.bottom': '下',
  'panel.left': '左',
  'panel.topLeft': '左上',
  'panel.topRight': '右上',
  'panel.bottomRight': '右下',
  'panel.bottomLeft': '左下',
  'panel.vertical': '上下',
  'panel.horizontal': '左右',
  'panel.alignTitleH': '左右对齐：{value}',
  'panel.alignTitleV': '上下对齐：{value}',
  'panel.showAll': '显示全部',
  'panel.resetCount': '还原 {count}',
  'panel.resetAllTitle': '还原该元素的所有修改',
  'panel.toggleTheme': '切换明暗模式',
  'panel.boxModel': '盒子模型',
  'panel.resetToOriginal': '还原为原始值',
  'panel.pickColor': '选择颜色',
  'panel.alignLabel': '对齐',
  'panel.directionLabel': '方向',
  'panel.gapLabel': '间距',
  'panel.auto': '自动',

  // 样式分组标题
  'group.position': '位置',
  'group.layout': '布局',
  'group.typography': '文字',
  'group.appearance': '外观',
  'group.fill': '填充',
  'group.stroke': '描边',
  'group.effects': '效果',

  // 设计模式属性名（CSS 视图仍展示原始 CSS 名）
  'design.width': '宽',
  'design.height': '高',
  'design.margin': '外边距',
  'design.padding': '内边距',
  'design.border-radius': '圆角',
  'design.opacity': '不透明度',
  'design.background': '背景',
  'design.background-color': '背景色',
  'design.border': '边框',
  'design.border-color': '边框颜色',
  'design.box-shadow': '阴影',
  'design.font-size': '字号',
  'design.font-weight': '字重',
  'design.line-height': '行高',
  'design.letter-spacing': '字间距',
  'design.text-align': '文字对齐',
  'design.flex-direction': '主轴方向',
  'design.flex-wrap': '换行',
  'design.justify-content': '主轴对齐',
  'design.align-items': '交叉轴对齐',
  'design.align-content': '交叉轴分布',
  'design.flex-grow': '放大比例',
  'design.flex-shrink': '收缩比例',
  'design.flex-basis': '基础尺寸',
  'design.gap': '间距',
  'design.display': '显示方式',
  'design.position': '定位',
  'design.z-index': '层级',
  'design.left': '水平偏移',
  'design.top': '垂直偏移',
  'design.transform': '变换',

  // 元素标识与通用浮层
  'element.design': '设计',
  'element.css': 'CSS',
  'element.designTitle': '设计面板',
  'element.cssTitle': 'CSS 属性列表',
  'provider.unavailable': '{label}暂未支持',
  'sync.defaultWecomName': '企业微信表格',

  // 复制给 AI 的 Markdown 结构
  'markdown.title': '# Inspect Lab 走查评论',
  'markdown.page': '页面：{url}',
  'markdown.exportedAt': '导出时间：{time}',
  'markdown.count': '评论数量：{count} 条（未解决）',
  'markdown.instruction': '请按下述元素定位修改源码；每条评论都附有选择器、DOM 路径与组件信息。',
  'markdown.selector': '选择器：`{selector}`',
  'markdown.batch': '批次：{name}',
  'markdown.domPath': 'DOM 路径：`{path}`',
  'markdown.component': 'React 组件：`{component}`',
  'markdown.componentSource': 'React 组件：`{component}` — `{source}`',
  'markdown.comment': '评论：{body}',
} as const;

type Dict = Record<string, string>;

const en: Dict = {
  'common.save': 'Save',
  'common.cancel': 'Cancel',
  'common.close': 'Close',
  'common.delete': 'Delete',
  'common.edit': 'Edit',
  'common.test': 'Test',
  'common.testing': 'Testing…',
  'common.refresh': 'Refresh',
  'common.apply': 'Apply',
  'common.enabled': 'On',
  'common.disabled': 'Off',

  'nav.general': 'General',
  'nav.sync': 'Sync documents',
  'general.title': 'General',
  'general.basic': 'Basic settings',
  'general.theme': 'Theme',
  'general.themeDesc': 'Choose the interface mode',
  'general.themeLight': 'Light',
  'general.themeDark': 'Dark',
  'general.language': 'Language',
  'general.languageDesc': 'Choose the language for button labels and other in-app text',
  'settings.title': 'Settings',
  'settings.loading': 'Loading settings…',

  'sync.title': 'Sync documents',
  'sync.cardTitle': 'Sync document management',
  'sync.cardDesc': 'Manage sync documents: edit, test, or add a new one.',
  'sync.add': '+ Add document',
  'sync.refresh': 'Refresh list',
  'sync.soon': 'Coming soon',
  'sync.emptyTag': 'Sync documents',
  'sync.emptyTitle': 'What is a sync document?',
  'sync.emptyDesc': 'Send review comments to your team document for easy tracking. Once added, comments can be written to the sheet in one click.',
  'sync.default': 'Default',
  'sync.defaultTitle': 'Default sync document',
  'sync.setDefault': 'Set as default',
  'sync.setDefaultDisabled': 'Disabled documents cannot be default',
  'sync.more': 'More actions',
  'sync.test': 'Test sync',
  'sync.enable': 'Enable',
  'sync.disable': 'Disable',
  'sync.deleteConfirm': 'Delete "{name}"? Synced records will be kept.',
  'sync.noResponse': 'No response from background. Reload the extension and try again.',
  'sync.testOk': 'Test record written to "{name}"',
  'sync.testFail': 'Write to "{name}" failed: {message}',
  'sync.sendFail': 'Send failed. Reload the extension and try again.',
  'provider.wecom': 'WeCom',
  'provider.feishu': 'Feishu',
  'provider.dingtalk': 'DingTalk',

  'editor.addTitle': 'Add document',
  'editor.editTitle': 'Edit document',
  'editor.name': 'Name',
  'editor.namePlaceholder': 'e.g. Review - main sheet',
  'editor.nameRequired': 'Name is required',
  'editor.copyPrompt': 'Copy sheet prompt',
  'editor.copied': 'Copied',
  'editor.copyPromptTitle': 'Copy the sheet prompt and paste it into the WeCom AI assistant',
  'editor.copyOk': 'Copied. Paste it into the WeCom AI assistant to create the sheet.',
  'editor.copyFail': 'Copy failed. Select and copy manually.',
  'editor.address': 'Document URL',
  'editor.addressPath': 'Path: WeCom Docs - Smart Sheet - More - Receive external data - Copy webhook URL.',
  'editor.showAddress': 'Show full URL',
  'editor.hideAddress': 'Hide',
  'editor.mapping': 'Document field mapping',
  'editor.mappingPath': 'Fill in each FIELD_ID below, or paste a field list / two-column "name + FIELD_ID" text to import.',
  'editor.mappingPlaceholder': 'Optional: paste field list or two-column "name + FIELD_ID" text',
  'editor.primaryFields': 'Essential fields',
  'editor.fieldIdPlaceholder': 'Paste this column\'s FIELD_ID',
  'editor.parse': 'Parse mapping',
  'editor.clear': 'Clear',
  'editor.testing': 'Testing…',
  'editor.noResponse': 'No response from background',
  'editor.testOk': 'Test record written',
  'editor.testFail': 'Write failed ({code})',
  'editor.sendFail': 'Send failed',
  'editor.fixErrors': 'Fix the highlighted fields first',
  'editor.enableFirst': 'Enable this sync document first',
  'editor.matched': 'Matched {count} fields',
  'editor.matchedMissing': 'Matched {count} fields, {rest} still missing',
  'editor.matchedUnrecognized': 'Matched {count} fields; unrecognized: {names}{more}',
  'editor.noMatched': 'No matching fields found. Check the pasted content.',
  'editor.missingRequired': 'Required mapping missing',
  'editor.unmatched': 'Not matched',
  'editor.matchedChip': '{matched} / {total} matched',

  'field.commentId': 'Comment ID',
  'field.body': 'Comment',
  'field.url': 'Page URL',
  'field.pageTitle': 'Page title',
  'field.site': 'Site',
  'field.selector': 'Selector',
  'field.domPath': 'DOM path',
  'field.elementText': 'Element text',
  'field.component': 'Component / source',
  'field.createdAt': 'Created at',
  'field.snapshot': 'Screenshot',
  'field.status': 'Status',
  'field.batch': 'Review batch',

  'batch.label': 'Batch',
  'batch.default': 'Default batch',
  'batch.create': 'New batch',
  'batch.manage': 'Manage batches',
  'batch.rename': 'Rename',
  'batch.delete': 'Delete batch',
  'batch.namePrompt': 'Batch name',
  'batch.renamePrompt': 'Rename batch',
  'batch.deleteConfirm': 'Delete batch "{name}"?',
  'batch.deleteBlocked': 'This batch still has comments',
  'batch.onlyOne': 'Keep at least one batch',

  'error.addressRequired': 'Document URL is required',
  'error.addressFormat': 'Document URL is invalid',
  'error.addressHttps': 'Document URL must use https',
  'error.addressHost': 'Document URL host must be {host}',
  'error.addressPath': 'Document URL path must be {path}',
  'error.addressKey': 'Document URL is missing the key parameter',
  'error.fieldRequired': 'FIELD_ID is required for "{field}"',
  'error.fieldDuplicate': 'Same FIELD_ID as "{field}"',
  'error.timeoutRange': 'Timeout must be between 3 and 30 seconds',
  'error.notConfigured': 'Not configured',

  'workspace.viewport': 'Viewport size',
  'workspace.fit': 'Fit canvas',
  'workspace.preset.phone': 'Phone',
  'workspace.preset.tablet': 'Tablet',
  'workspace.preset.laptop': 'Laptop',
  'workspace.preset.desktop': 'Desktop',
  'workspace.width': 'Viewport width',
  'workspace.height': 'Viewport height',
  'workspace.modeInspect': 'Inspect',
  'workspace.modeComment': 'Comment',
  'workspace.modeBrowse': 'Browse',
  'workspace.modeInspectTitle': 'Inspect mode',
  'workspace.modeCommentTitle': 'Comment mode',
  'workspace.modeBrowseTitle': 'Browse mode',
  'workspace.sizeTitle': 'Adjust viewport size',
  'workspace.linkAria': 'Preview page URL',
  'workspace.linkTitle': 'Paste a URL and press Enter',
  'workspace.linkPlaceholder': 'Paste a page URL, press Enter',
  'workspace.refreshDom': 'Refresh DOM tree',
  'workspace.waitingPage': 'Waiting for the page…',
  'workspace.preview': 'Device preview',
  'workspace.loadingPage': 'Loading page…',
  'workspace.embedFailTitle': 'This page still cannot be embedded',
  'workspace.embedFailDesc': 'The site may restrict embedding via meta CSP or browser policy. Try opening it with the debugger viewport, or close the workspace.',
  'workspace.openDebugger': 'Open with debugger viewport',
  'workspace.browseTitle': 'Browse mode',
  'workspace.browseDesc': 'The page stays interactive. Switch back to Inspect to select elements.',
  'workspace.noStyles': 'Page not embedded, styles unavailable',
  'workspace.connecting': 'Connecting to page…',
  'workspace.commentImage': 'Comment screenshot',
  'workspace.httpOnly': 'Enter a link starting with https',
  'workspace.noComments': 'No comments to copy',
  'workspace.copiedComments': 'Copied {count} comments. Paste them into your AI tool.',
  'workspace.copyFailed': 'Copy failed. Please try again.',
  'workspace.expand': 'Expand',
  'workspace.collapse': 'Collapse',
  'workspace.dom': 'DOM',
  'workspace.domTree': 'DOM',
  'workspace.emptyHint': 'Click an element to measure',
  'workspace.themeToLight': 'Switch to light mode',
  'workspace.themeToDark': 'Switch to dark mode',

  'comments.count': '{count} comments',
  'comments.copyAll': 'Copy all',
  'comments.copyTable': 'Copy table',
  'comments.copied': 'Copied',
  'comments.syncAll': 'Sync all',
  'comments.syncingAll': 'Syncing…',
  'comments.empty': 'No comments yet',
  'comments.viewLarge': 'View image',
  'comments.syncing': 'Syncing…',
  'comments.synced': 'Synced',
  'comments.retry': 'Retry',
  'comments.sync': 'Sync',
  'comments.syncTitle': 'Sync to WeCom smart sheet',
  'comments.syncFailed': 'Last attempt failed: {message}. Click to retry.',
  'comments.unknownError': 'Unknown error',
  'comments.resolve': 'Mark resolved',
  'comments.edit': 'Edit',
  'comments.save': 'Save',
  'comments.cancel': 'Cancel',
  'comments.defaultTag': ' (default)',

  'overlay.comment': 'Comment',
  'overlay.addComment': 'Add comment',
  'overlay.placeholder': 'Write a comment, press Enter to submit',
  'overlay.copyForAi': 'Copy for AI',
  'overlay.edit': 'Edit',
  'overlay.editHint': 'Enter to save · Esc to cancel',
  'overlay.markResolved': 'Mark resolved',
  'overlay.close': 'Close',
  'overlay.viewLarge': 'View image',
  'overlay.sendTo': 'Send to',
  'overlay.syncToTarget': 'Sync to {target}',
  'overlay.syncPickTarget': 'Sync to {target} (click to choose)',
  'overlay.syncNone': 'Sync to sync target',
  'overlay.syncFail': '{target} sync failed: {message}',
  'overlay.syncPending': 'Syncing… {target}',
  'overlay.synced': 'Synced to {target}',
  'overlay.syncFailHint': ' (click to {action})',
  'overlay.actionSettings': 'open settings',
  'overlay.actionRetry': 'retry',
  'overlay.defaultBadge': ' (default)',

  'switcher.browse': 'Browse',
  'switcher.inspect': 'Inspect',
  'switcher.comment': 'Comment',
  'switcher.browseTitle': 'Browse mode (A)',
  'switcher.inspectTitle': 'Inspect mode (C)',
  'switcher.commentTitle': 'Comment mode (M)',
  'switcher.viewport': 'Viewport',
  'switcher.viewportTitle': 'Adjust viewport size',
  'switcher.exit': 'Exit extension',
  'switcher.viewportPanel': 'Viewport size',
  'switcher.width': 'W',
  'switcher.height': 'H',
  'switcher.reset': 'Reset to window size',
  'switcher.hint': 'Open the device preview workspace in a new tab: drag the left edge to resize, and the style panel follows on the right.',
  'switcher.viewportState': 'Viewport {width} × {height} (click to adjust)',

  'toast.commentAdded': 'Comment added',
  'toast.elementGone': 'The element is no longer on this page',
  'toast.noTargets': 'No sync target enabled. Add one in Settings first.',
  'toast.alreadySynced': '"{target}" is already synced',
  'toast.syncedTo': 'Synced to "{target}"',
  'toast.syncFailed': 'Sync failed: {message}',
  'toast.syncAllDone': 'Synced {ok} comments',
  'toast.syncAllMixed': 'Synced {ok}, {failed} failed',
  'toast.syncAllNothing': 'Nothing to sync',
  'toast.copyNone': 'No comments to copy',
  'toast.copyDone': 'Copied {count} comments. Paste them into your AI tool.',
  'toast.copyFailed': 'Copy failed. Please try again.',
  'toast.viewportFailed': 'Viewport resize failed. Close DevTools for this tab first.',
  'toast.viewportApplied': 'Viewport {width} × {height}',
  'toast.viewportReset': 'Viewport reset to window size',
  'toast.previewFailed': 'Cannot open the device preview',
  'toast.previewOpened': 'Device preview opened in a new tab',
  'toast.backgroundNoResult': 'No response from the extension background. Try again.',
  'toast.backgroundNoResponse': 'Extension background is not responding. Try again.',
  'toast.configIncomplete': 'Target configuration is incomplete',
  'toast.emptyComment': 'Comment is empty and cannot be reported',
  'toast.invalidTarget': 'Invalid target configuration',
  'toast.backgroundFailed': 'Extension background failed. Try again.',
  'toast.notConfigured': 'Configuration incomplete',
  'preview.tabTitle': 'Inspect Lab device preview',

  'panel.width': 'W',
  'panel.height': 'H',
  'panel.sizeMode': 'Size mode',
  'panel.sizeFixed': 'Fixed',
  'panel.sizeHug': 'Hug',
  'panel.sizeFill': 'Fill',
  'panel.fixedWidth': 'Fixed width ({value})',
  'panel.fixedHeight': 'Fixed height ({value})',
  'panel.hugContent': 'Hug contents',
  'panel.fillContainer': 'Fill container',
  'panel.row': 'Row',
  'panel.column': 'Column',
  'panel.wrap': 'Wrap',
  'panel.unwrap': 'No wrap',
  'panel.gapAuto': 'Auto gap (space-between)',
  'panel.gapFixed': 'Use fixed gap',
  'panel.rotate': 'Rotate',
  'panel.resetRotate': 'Reset rotation',
  'panel.flipX': 'Flip horizontal',
  'panel.flipY': 'Flip vertical',
  'panel.absolute': 'Absolute position',
  'panel.unabsolute': 'Remove absolute position',
  'panel.colorFormat': 'Color format',
  'panel.opacity': 'Opacity',
  'panel.radius': 'Radius',
  'panel.alpha': 'Alpha',
  'panel.mergeRadius': 'Merge to one radius',
  'panel.splitRadius': 'Edit corners separately',
  'panel.mergeSides': 'Merge vertical / horizontal',
  'panel.splitSides': 'Edit each side',
  'panel.top': 'Top',
  'panel.center': 'Center',
  'panel.right': 'Right',
  'panel.bottom': 'Bottom',
  'panel.left': 'Left',
  'panel.topLeft': 'Top left',
  'panel.topRight': 'Top right',
  'panel.bottomRight': 'Bottom right',
  'panel.bottomLeft': 'Bottom left',
  'panel.vertical': 'Vertical',
  'panel.horizontal': 'Horizontal',
  'panel.alignTitleH': 'Horizontal alignment: {value}',
  'panel.alignTitleV': 'Vertical alignment: {value}',
  'panel.showAll': 'Show all',
  'panel.resetCount': 'Reset {count}',
  'panel.resetAllTitle': 'Revert all edits on this element',
  'panel.toggleTheme': 'Toggle theme',
  'panel.boxModel': 'Box model',
  'panel.resetToOriginal': 'Reset to original',
  'panel.pickColor': 'Pick a color',
  'panel.alignLabel': 'alignment',
  'panel.directionLabel': 'direction',
  'panel.gapLabel': 'gap',
  'panel.auto': 'Auto',

  'group.position': 'Position',
  'group.layout': 'Layout',
  'group.typography': 'Typography',
  'group.appearance': 'Appearance',
  'group.fill': 'Fill',
  'group.stroke': 'Stroke',
  'group.effects': 'Effects',

  'design.width': 'width',
  'design.height': 'height',
  'design.margin': 'margin',
  'design.padding': 'padding',
  'design.border-radius': 'radius',
  'design.opacity': 'opacity',
  'design.background': 'background',
  'design.background-color': 'background-color',
  'design.border': 'border',
  'design.border-color': 'border-color',
  'design.box-shadow': 'box-shadow',
  'design.font-size': 'font-size',
  'design.font-weight': 'font-weight',
  'design.line-height': 'line-height',
  'design.letter-spacing': 'letter-sp',
  'design.text-align': 'text-align',
  'design.flex-direction': 'flex-dir',
  'design.flex-wrap': 'flex-wrap',
  'design.justify-content': 'justify',
  'design.align-items': 'align-items',
  'design.align-content': 'align-cont',
  'design.flex-grow': 'flex-grow',
  'design.flex-shrink': 'shrink',
  'design.flex-basis': 'basis',
  'design.gap': 'gap',
  'design.display': 'display',
  'design.position': 'position',
  'design.z-index': 'z-index',
  'design.left': 'left',
  'design.top': 'top',
  'design.transform': 'transform',

  'element.design': 'Design',
  'element.css': 'CSS',
  'element.designTitle': 'Design panel',
  'element.cssTitle': 'CSS properties',
  'provider.unavailable': '{label} is not supported yet',
  'sync.defaultWecomName': 'WeCom sheet',

  'markdown.title': '# Inspect Lab review comments',
  'markdown.page': 'Page: {url}',
  'markdown.exportedAt': 'Exported: {time}',
  'markdown.count': 'Comments: {count} (unresolved)',
  'markdown.instruction': 'Update the source based on the element locators below. Each comment includes selector, DOM path, and component info.',
  'markdown.selector': 'Selector: `{selector}`',
  'markdown.batch': 'Batch: {name}',
  'markdown.domPath': 'DOM path: `{path}`',
  'markdown.component': 'React component: `{component}`',
  'markdown.componentSource': 'React component: `{component}` — `{source}`',
  'markdown.comment': 'Comment: {body}',
};

export type MessageKey = keyof typeof zh;

const DICTS: Record<Locale, Dict> = { 'zh-CN': zh, 'en-US': en };

function detectLocale(): Locale {
  try {
    const stored = localStorage.getItem(LOCALE_KEY);
    if (stored === 'en-US' || stored === 'zh-CN') return stored;
  } catch { /* 页面可能禁用了 localStorage */ }
  const nav = typeof navigator !== 'undefined' ? navigator.language.toLowerCase() : '';
  return nav.startsWith('zh') ? 'zh-CN' : 'en-US';
}

let currentLocale: Locale = detectLocale();
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach(listener => listener());
  try {
    window.dispatchEvent(new CustomEvent('delab-locale-change', { detail: currentLocale }));
  } catch { /* 非浏览器环境 */ }
}

export function getLocale(): Locale {
  return currentLocale;
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function applyDocumentLang() {
  try {
    document.documentElement.lang = currentLocale === 'zh-CN' ? 'zh-CN' : 'en';
  } catch { /* ignore */ }
}

export function setLocale(locale: Locale): void {
  if (locale === currentLocale) return;
  currentLocale = locale;
  applyDocumentLang();
  // 扩展页镜像到 localStorage，方便同步读取；内容脚本不污染页面存储
  try {
    if (location.protocol === 'chrome-extension:') localStorage.setItem(LOCALE_KEY, locale);
  } catch { /* ignore */ }
  try {
    void chrome?.storage?.local?.set?.({ [LOCALE_KEY]: locale });
  } catch { /* ignore */ }
  notify();
}

/** 启动时读取持久化语言；先用本地值渲染，读到存储后再触发一次更新 */
let initStarted = false;

export async function initI18n(): Promise<void> {
  applyDocumentLang();
  if (initStarted) return;
  initStarted = true;
  try {
    const stored = await chrome?.storage?.local?.get?.(LOCALE_KEY);
    const value = stored?.[LOCALE_KEY];
    if ((value === 'zh-CN' || value === 'en-US') && value !== currentLocale) {
      currentLocale = value;
      applyDocumentLang();
      notify();
    }
  } catch { /* 预览页 / 演示页没有 chrome.storage */ }
  // 其他标签页 / 设置页切换语言时同步（内容脚本也靠这里热更新）
  try {
    chrome?.storage?.onChanged?.addListener((changes, area) => {
      if (area !== 'local') return;
      const value = changes[LOCALE_KEY]?.newValue;
      if ((value === 'zh-CN' || value === 'en-US') && value !== currentLocale) {
        currentLocale = value;
        applyDocumentLang();
        notify();
      }
    });
  } catch { /* ignore */ }
}

export function t(key: MessageKey, vars?: Record<string, string | number>): string {
  const dict = DICTS[currentLocale];
  const template = dict[key] ?? zh[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    name in vars ? String(vars[name]) : match
  );
}

/** 平台名走字典；未知平台回落到原始 id */
export function providerLabel(id: string): string {
  const key = `provider.${id}` as MessageKey;
  return DICTS[currentLocale][key] ?? id;
}

/** 样式分组标题（Layout / Appearance…）走字典；未收录时保留原始英文 */
export function groupLabel(name: string): string {
  const key = `group.${name.toLowerCase()}` as MessageKey;
  return DICTS[currentLocale][key] ?? name;
}

/** 设计模式的属性名走字典；CSS 视图仍用原始 CSS 属性名 */
export function designLabel(name: string): string {
  const key = `design.${name}` as MessageKey;
  return DICTS[currentLocale][key] ?? name;
}

/** React 组件用：订阅语言变化，返回当前语言与 t */
export function useI18n() {
  const locale = useSyncExternalStore(subscribeLocale, getLocale, getLocale);
  return { locale, t };
}
